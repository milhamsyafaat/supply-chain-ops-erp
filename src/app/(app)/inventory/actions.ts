"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { genRef } from "@/lib/utils";
import { sapStockSnapshot } from "@/lib/mock-integration";

type State = { error?: string; ok?: string } | undefined;

// --- Weekly reconciliation ---------------------------------------------------

// Generate a weekly reconciliation comparing SAP (MB52 snapshot) vs WMS (stock on hand).
export async function generateReconciliation(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:recon");
  const warehouseId = String(formData.get("warehouseId"));
  if (!warehouseId) return { error: "Select a warehouse." };

  const stock = await prisma.stockItem.findMany({ where: { warehouseId }, include: { material: true } });
  const recon = await prisma.weeklyReconciliation.create({
    data: {
      reference: genRef("RECON"),
      warehouseId,
      weekOf: new Date(),
      items: {
        create: stock.map((s) => {
          const wmsQty = s.qtyOnHand;
          const sapQty = sapStockSnapshot(s.qtyOnHand);
          return { materialId: s.materialId, sapQty, wmsQty, variance: sapQty - wmsQty };
        }),
      },
    },
  });
  await logAudit(user, { action: "RECON_GENERATE", entityType: "WeeklyReconciliation", entityId: recon.id });
  redirect(`/inventory/recon/${recon.id}`);
}

export async function resolveReconciliation(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:recon");
  const reconId = String(formData.get("reconId"));
  await prisma.weeklyReconciliation.update({ where: { id: reconId }, data: { status: "RESOLVED" } });
  await logAudit(user, { action: "RECON_RESOLVE", entityType: "WeeklyReconciliation", entityId: reconId });
  revalidatePath(`/inventory/recon/${reconId}`);
  return { ok: "Reconciliation marked resolved." };
}

// --- Cycle count / stock take ------------------------------------------------

export async function createCount(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:count");
  const warehouseId = String(formData.get("warehouseId"));
  const type = String(formData.get("type") ?? "CYCLE_COUNT") as "CYCLE_COUNT" | "STOCK_TAKE";
  const period = String(formData.get("period") ?? "").trim();
  if (!warehouseId || !period) return { error: "Warehouse and period are required." };

  const stock = await prisma.stockItem.findMany({ where: { warehouseId } });
  const count = await prisma.cycleCount.create({
    data: {
      reference: genRef(type === "STOCK_TAKE" ? "ST" : "CC"),
      warehouseId,
      type,
      period,
      // Yearly stock take freezes transactions during counting.
      frozen: type === "STOCK_TAKE",
      status: type === "STOCK_TAKE" ? "FROZEN" : "PLANNED",
      items: { create: stock.map((s) => ({ materialId: s.materialId, systemQty: s.qtyOnHand })) },
    },
  });
  await logAudit(user, { action: "COUNT_CREATE", entityType: "CycleCount", entityId: count.id, details: { type, period } });
  redirect(`/inventory/count/${count.id}`);
}

// Save a count layer: FIRST_COUNT, RECOUNT or FINAL_COUNT.
export async function saveCountLayer(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:count");
  const countId = String(formData.get("countId"));
  const layer = String(formData.get("layer")) as "FIRST_COUNT" | "RECOUNT" | "FINAL_COUNT";
  const count = await prisma.cycleCount.findUnique({ where: { id: countId }, include: { items: true } });
  if (!count) return { error: "Count not found." };

  for (const item of count.items) {
    const raw = formData.get(`qty_${item.id}`);
    if (raw === null || raw === "") continue;
    const qty = Number(raw);
    const field = layer === "FIRST_COUNT" ? "firstCount" : layer === "RECOUNT" ? "recount" : "finalCount";
    await prisma.countSheetItem.update({ where: { id: item.id }, data: { [field]: qty } });
  }
  await prisma.cycleCount.update({ where: { id: countId }, data: { status: layer } });
  await logAudit(user, { action: "COUNT_LAYER_SAVE", entityType: "CycleCount", entityId: countId, details: { layer } });
  revalidatePath(`/inventory/count/${countId}`);
  return { ok: `${layer.replace("_", " ")} saved.` };
}

// Close the count: apply final counts to stock, generate adjustment doc, unfreeze.
export async function closeCount(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:approveCount");
  const countId = String(formData.get("countId"));
  const count = await prisma.cycleCount.findUnique({ where: { id: countId }, include: { items: true } });
  if (!count) return { error: "Count not found." };

  let adjustments = 0;
  for (const item of count.items) {
    const finalQty = item.finalCount ?? item.recount ?? item.firstCount;
    if (finalQty === null || finalQty === undefined) continue;
    if (finalQty !== item.systemQty) {
      adjustments++;
      await prisma.stockItem.updateMany({
        where: { materialId: item.materialId, warehouseId: count.warehouseId },
        data: { qtyOnHand: finalQty },
      });
    }
  }
  const adjustmentDoc = adjustments > 0 ? genRef("CN") : null; // Claim letter / Credit note
  await prisma.cycleCount.update({
    where: { id: countId },
    data: { status: "CLOSED", frozen: false, adjustmentDoc },
  });
  await logAudit(user, { action: "COUNT_CLOSE", entityType: "CycleCount", entityId: countId, details: { adjustments, adjustmentDoc } });
  revalidatePath(`/inventory/count/${countId}`);
  return { ok: adjustments > 0 ? `Closed. ${adjustments} adjustment(s) applied; doc ${adjustmentDoc}.` : "Closed. No adjustments needed." };
}

// --- Scrap (MMR) with multi-level approval -----------------------------------

export async function createScrap(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:scrapCreate");
  const description = String(formData.get("description") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const sku = String(formData.get("sku") ?? "").trim();
  const qty = Number(formData.get("qty") ?? 0);
  if (!description || !sku || qty <= 0) return { error: "Description, SKU and qty are required." };

  const scrap = await prisma.scrapRequest.create({
    data: {
      reference: genRef("MMR"),
      description,
      reason,
      status: "PENDING_PM",
      createdById: user.id,
      items: { create: [{ sku, description, qty }] },
    },
  });
  await logAudit(user, { action: "SCRAP_CREATE", entityType: "ScrapRequest", entityId: scrap.id, details: { sku, qty } });
  redirect(`/inventory/scrap/${scrap.id}`);
}

const NEXT_STATUS: Record<string, string> = {
  PM: "PENDING_HEAD_OPS",
  HEAD_OF_OPS: "PENDING_BUSINESS_CONTROLLER",
  BUSINESS_CONTROLLER: "APPROVED",
};

export async function approveScrap(_prev: State, formData: FormData): Promise<State> {
  const level = String(formData.get("level")) as "PM" | "HEAD_OF_OPS" | "BUSINESS_CONTROLLER";
  const decision = String(formData.get("decision") ?? "APPROVED") as "APPROVED" | "REJECTED";
  const requestId = String(formData.get("requestId"));
  const comment = String(formData.get("comment") ?? "");

  const actionKey =
    level === "PM" ? "inventory:scrapApprovePM" : level === "HEAD_OF_OPS" ? "inventory:scrapApproveHead" : "inventory:scrapApproveBC";
  const user = await requireAction(actionKey);

  const scrap = await prisma.scrapRequest.findUnique({ where: { id: requestId } });
  if (!scrap) return { error: "Scrap request not found." };

  const expected = level === "PM" ? "PENDING_PM" : level === "HEAD_OF_OPS" ? "PENDING_HEAD_OPS" : "PENDING_BUSINESS_CONTROLLER";
  if (scrap.status !== expected) return { error: `This request is not awaiting ${level} approval.` };

  await prisma.scrapApproval.create({
    data: { requestId, level, approverId: user.id, decision, comment },
  });
  const newStatus = decision === "REJECTED" ? "REJECTED" : NEXT_STATUS[level];
  await prisma.scrapRequest.update({ where: { id: requestId }, data: { status: newStatus as never } });
  await logAudit(user, { action: `SCRAP_${level}_${decision}`, entityType: "ScrapRequest", entityId: requestId, details: { comment } });
  revalidatePath(`/inventory/scrap/${requestId}`);
  return { ok: `${level.replace(/_/g, " ")} ${decision.toLowerCase()}.` };
}

export async function executeScrap(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("inventory:scrapApproveBC");
  const requestId = String(formData.get("requestId"));
  const scrap = await prisma.scrapRequest.findUnique({ where: { id: requestId } });
  if (!scrap || scrap.status !== "APPROVED") return { error: "Only fully approved requests can be executed." };
  await prisma.scrapRequest.update({ where: { id: requestId }, data: { status: "EXECUTED" } });
  await logAudit(user, { action: "SCRAP_EXECUTE", entityType: "ScrapRequest", entityId: requestId });
  revalidatePath(`/inventory/scrap/${requestId}`);
  return { ok: "Scrap executed and registered to Product Take-Back." };
}
