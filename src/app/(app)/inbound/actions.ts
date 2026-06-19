"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { genRef } from "@/lib/utils";
import { sapPostGoodsReceipt, wmsPostGoodsReceipt } from "@/lib/mock-integration";

type State = { error?: string; ok?: string } | undefined;

export async function createTallySheet(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:tally");
  const shipmentId = String(formData.get("shipmentId") ?? "") || null;
  const warehouseId = String(formData.get("warehouseId") ?? "");
  if (!warehouseId) return { error: "Warehouse is required." };

  const tally = await prisma.tallySheet.create({
    data: { reference: genRef("TLY"), shipmentId, warehouseId, status: "OPEN" },
  });
  await logAudit(user, { action: "TALLY_CREATE", entityType: "TallySheet", entityId: tally.id });
  redirect(`/inbound/${tally.id}`);
}

export async function addTallyItem(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:tally");
  const tallySheetId = String(formData.get("tallySheetId"));
  const sku = String(formData.get("sku") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const expectedQty = Number(formData.get("expectedQty") ?? 0);
  const receivedQty = Number(formData.get("receivedQty") ?? 0);
  const serialNumber = String(formData.get("serialNumber") ?? "");
  const cabinetCondition = String(formData.get("cabinetCondition") ?? "OK");
  if (!sku || expectedQty < 0) return { error: "SKU and expected qty required." };

  await prisma.tallyItem.create({
    data: { tallySheetId, sku, description, expectedQty, receivedQty, serialNumber, cabinetCondition },
  });
  await logAudit(user, { action: "TALLY_ITEM_ADD", entityType: "TallySheet", entityId: tallySheetId, details: { sku, expectedQty, receivedQty } });
  revalidatePath(`/inbound/${tallySheetId}`);
  return { ok: "Tally item recorded." };
}

export async function completeTally(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:tally");
  const tallySheetId = String(formData.get("tallySheetId"));
  await prisma.tallySheet.update({ where: { id: tallySheetId }, data: { status: "COMPLETED" } });
  await logAudit(user, { action: "TALLY_COMPLETE", entityType: "TallySheet", entityId: tallySheetId });
  revalidatePath(`/inbound/${tallySheetId}`);
  return { ok: "Tally sheet completed." };
}

export async function raiseGidr(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:gidr");
  const tallySheetId = String(formData.get("tallySheetId"));
  const description = String(formData.get("description") ?? "").trim();
  if (!description) return { error: "Describe the discrepancy." };
  const existing = await prisma.gidr.findUnique({ where: { tallySheetId } });
  if (existing) return { error: "A GIDR already exists for this tally sheet." };

  const gidr = await prisma.gidr.create({
    data: { reference: genRef("GIDR"), tallySheetId, description, status: "OPEN" },
  });
  await logAudit(user, { action: "GIDR_RAISE", entityType: "Gidr", entityId: gidr.id, details: { tallySheetId } });
  revalidatePath(`/inbound/${tallySheetId}`);
  return { ok: `GIDR ${gidr.reference} raised.` };
}

export async function resolveGidr(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:reviewGidr");
  const gidrId = String(formData.get("gidrId"));
  const resolution = String(formData.get("resolution") ?? "").trim();
  const gidr = await prisma.gidr.update({
    where: { id: gidrId },
    data: { status: "RESOLVED", resolution, reviewedById: user.id },
  });
  await logAudit(user, { action: "GIDR_RESOLVE", entityType: "Gidr", entityId: gidrId, details: { resolution } });
  revalidatePath(`/inbound/${gidr.tallySheetId}`);
  return { ok: "GIDR resolved." };
}

// Post GR: emulate simultaneous posting to SAP (MIGO) + WMS, and increment stock
// on hand by the received quantities.
export async function postGoodsReceipt(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inbound:postGr");
  const tallySheetId = String(formData.get("tallySheetId"));
  const tally = await prisma.tallySheet.findUnique({ where: { id: tallySheetId }, include: { items: true, goodsReceipt: true } });
  if (!tally) return { error: "Tally sheet not found." };
  if (tally.goodsReceipt) return { error: "GR already posted for this tally sheet." };

  const sap = sapPostGoodsReceipt(tally.reference);
  const wms = wmsPostGoodsReceipt(tally.reference);

  await prisma.goodsReceipt.create({
    data: {
      reference: genRef("GR"),
      tallySheetId,
      sapDocNumber: sap.docNumber,
      wmsDocNumber: wms.docNumber,
      sapSync: "SYNCED",
      wmsSync: "SYNCED",
      postedById: user.id,
    },
  });
  await prisma.tallySheet.update({ where: { id: tallySheetId }, data: { status: "GR_POSTED" } });

  // increment stock by received qty (match by SKU within the tally's warehouse)
  for (const item of tally.items) {
    const material = await prisma.material.findUnique({ where: { sku: item.sku } });
    if (!material || item.receivedQty <= 0) continue;
    await prisma.stockItem.upsert({
      where: { materialId_warehouseId: { materialId: material.id, warehouseId: tally.warehouseId } },
      update: { qtyOnHand: { increment: item.receivedQty } },
      create: { materialId: material.id, warehouseId: tally.warehouseId, qtyOnHand: item.receivedQty },
    });
  }

  await logAudit(user, {
    action: "GR_POST",
    entityType: "TallySheet",
    entityId: tallySheetId,
    details: { sap: sap.docNumber, wms: wms.docNumber, tcode: sap.tcode },
  });
  revalidatePath(`/inbound/${tallySheetId}`);
  return { ok: `GR posted — SAP ${sap.docNumber} / WMS ${wms.docNumber}. Stock updated.` };
}
