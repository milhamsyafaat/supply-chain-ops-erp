"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { genRef } from "@/lib/utils";
import { sapPostGoodsIssue } from "@/lib/mock-integration";

type State = { error?: string; ok?: string } | undefined;

export async function createMr(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:mr");
  const site = String(formData.get("site") ?? "").trim();
  const wbsId = String(formData.get("wbsId") ?? "") || null;
  const sku = String(formData.get("sku") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const qty = Number(formData.get("qty") ?? 0);
  if (!site || !sku || qty <= 0) return { error: "Site, SKU and qty are required." };

  const mr = await prisma.materialRequest.create({
    data: {
      reference: genRef("MR"),
      site,
      wbsId,
      requestedById: user.id,
      items: { create: [{ sku, description, qty }] },
    },
  });
  await logAudit(user, { action: "MR_CREATE", entityType: "MaterialRequest", entityId: mr.id, details: { site, sku, qty } });
  redirect(`/lastmile/${mr.id}`);
}

export async function approveMr(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:approveMr");
  const mrId = String(formData.get("mrId"));
  await prisma.materialRequest.update({ where: { id: mrId }, data: { status: "APPROVED" } });
  await logAudit(user, { action: "MR_APPROVE", entityType: "MaterialRequest", entityId: mrId });
  revalidatePath(`/lastmile/${mrId}`);
  return { ok: "MR approved." };
}

// Create OBD + post goods issue (VL02N) and reserve/deduct stock at the warehouse.
export async function createObd(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:obd");
  const mrId = String(formData.get("mrId"));
  const warehouseId = String(formData.get("warehouseId"));
  if (!warehouseId) return { error: "Select a warehouse." };
  const mr = await prisma.materialRequest.findUnique({ where: { id: mrId }, include: { items: true, obd: true } });
  if (!mr) return { error: "MR not found." };
  if (mr.status !== "APPROVED") return { error: "MR must be approved first." };
  if (mr.obd) return { error: "OBD already created." };

  const pgi = sapPostGoodsIssue(mr.reference);
  const obd = await prisma.outboundDelivery.create({
    data: { reference: genRef("OBD"), requestId: mrId, warehouseId, status: "PGI_DONE", sapDocNumber: pgi.docNumber },
  });
  await prisma.materialRequest.update({ where: { id: mrId }, data: { status: "OBD_CREATED" } });

  // deduct stock for issued SKUs
  for (const item of mr.items) {
    const material = await prisma.material.findUnique({ where: { sku: item.sku } });
    if (!material) continue;
    await prisma.stockItem.updateMany({
      where: { materialId: material.id, warehouseId },
      data: { qtyOnHand: { decrement: item.qty } },
    });
  }
  await logAudit(user, { action: "OBD_CREATE", entityType: "OutboundDelivery", entityId: obd.id, details: { tcode: pgi.tcode, sap: pgi.docNumber } });
  revalidatePath(`/lastmile/${mrId}`);
  return { ok: `OBD ${obd.reference} created; PGI posted (${pgi.docNumber}).` };
}

export async function assignDriver(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:assignDriver");
  const obdId = String(formData.get("obdId"));
  const driverId = String(formData.get("driverId"));
  const siteLocation = String(formData.get("siteLocation") ?? "").trim();
  if (!driverId || !siteLocation) return { error: "Driver and site location are required." };
  const obd = await prisma.outboundDelivery.findUnique({ where: { id: obdId }, include: { delivery: true, request: true } });
  if (!obd) return { error: "OBD not found." };
  if (obd.delivery) return { error: "Driver already assigned." };

  await prisma.lastMileDelivery.create({
    data: {
      reference: genRef("DLV"),
      obdId,
      driverId,
      siteLocation,
      deliveryNoteNumber: genRef("DN"),
      status: "ASSIGNED",
    },
  });
  await prisma.outboundDelivery.update({ where: { id: obdId }, data: { status: "IN_TRANSIT" } });
  await logAudit(user, { action: "DELIVERY_ASSIGN", entityType: "OutboundDelivery", entityId: obdId, details: { driverId } });
  revalidatePath(`/lastmile/${obd.requestId}`);
  return { ok: "Driver assigned and delivery note generated." };
}

export async function updateDeliveryStatus(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:updateDelivery");
  const deliveryId = String(formData.get("deliveryId"));
  const status = String(formData.get("status")) as "IN_TRANSIT" | "DELIVERED";
  const delivery = await prisma.lastMileDelivery.update({
    where: { id: deliveryId },
    data: { status },
    include: { obd: true },
  });
  await logAudit(user, { action: "DELIVERY_UPDATE", entityType: "LastMileDelivery", entityId: deliveryId, details: { status } });
  revalidatePath(`/lastmile/${delivery.obd.requestId}`);
  return { ok: `Delivery marked ${status.replace("_", " ").toLowerCase()}.` };
}

// Upload POD -> completes the process (Process End).
export async function uploadPod(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("lastmile:pod");
  const deliveryId = String(formData.get("deliveryId"));
  const receivedBy = String(formData.get("receivedBy") ?? "").trim();
  const photoUrl = String(formData.get("photoUrl") ?? "").trim();
  const signature = String(formData.get("signature") ?? "").trim();
  if (!receivedBy) return { error: "Recipient name is required." };

  const delivery = await prisma.lastMileDelivery.findUnique({ where: { id: deliveryId }, include: { obd: true, pod: true } });
  if (!delivery) return { error: "Delivery not found." };
  if (delivery.pod) return { error: "POD already uploaded." };

  await prisma.pod.create({
    data: { deliveryId, receivedBy, photoUrl: photoUrl || "uploaded-pod.jpg", signature: signature || receivedBy },
  });
  await prisma.lastMileDelivery.update({ where: { id: deliveryId }, data: { status: "PROCESS_END" } });
  await prisma.outboundDelivery.update({ where: { id: delivery.obdId }, data: { status: "DELIVERED" } });
  await prisma.materialRequest.update({ where: { id: delivery.obd.requestId }, data: { status: "COMPLETED" } });
  await logAudit(user, { action: "POD_UPLOAD", entityType: "LastMileDelivery", entityId: deliveryId, details: { receivedBy } });
  revalidatePath(`/lastmile/${delivery.obd.requestId}`);
  return { ok: "POD captured — process complete (Process End)." };
}
