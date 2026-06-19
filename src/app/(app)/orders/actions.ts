"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { genRef } from "@/lib/utils";
import { sapCreatePo } from "@/lib/mock-integration";

export type ActionState = { error?: string; ok?: string } | undefined;

export async function createOrder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:create");
  const cpoEstaNumber = String(formData.get("cpoEstaNumber") ?? "").trim();
  const customer = String(formData.get("customer") ?? "").trim();
  const rdd = String(formData.get("rdd") ?? "");
  if (!cpoEstaNumber || !customer) return { error: "CPO/ESTA number and customer are required." };

  const existing = await prisma.order.findUnique({ where: { cpoEstaNumber } });
  if (existing) return { error: "An order with that CPO/ESTA number already exists." };

  const order = await prisma.order.create({
    data: {
      cpoEstaNumber,
      customer,
      requiredDeliveryDate: rdd ? new Date(rdd) : null,
      createdById: user.id,
    },
  });
  await logAudit(user, { action: "ORDER_CREATE", entityType: "Order", entityId: order.id, details: { cpoEstaNumber } });
  redirect(`/orders/${order.id}`);
}

// Phase 1 step: validate Value Contract + WBS. Blocks if contract expired / WBS inactive.
export async function validateContract(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:validateContract");
  const orderId = String(formData.get("orderId"));
  const contractId = String(formData.get("contractId") ?? "");
  const wbsId = String(formData.get("wbsId") ?? "");
  if (!contractId || !wbsId) return { error: "Select both a Value Contract and a WBS." };

  const [contract, wbs] = await Promise.all([
    prisma.valueContract.findUnique({ where: { id: contractId } }),
    prisma.wbs.findUnique({ where: { id: wbsId } }),
  ]);
  if (!contract || !wbs) return { error: "Invalid contract or WBS." };

  const now = new Date();
  const expired = contract.status === "EXPIRED" || contract.endDate < now || contract.startDate > now;
  if (expired) return { error: `Value Contract ${contract.code} is not active for today's date. Cannot proceed.` };
  if (!wbs.active) return { error: `WBS ${wbs.code} is inactive. Cannot proceed.` };
  if (wbs.contractId !== contract.id) return { error: "Selected WBS does not belong to the selected contract." };

  await prisma.order.update({
    where: { id: orderId },
    data: { contractId, wbsId, status: "CONTRACT_VALIDATED" },
  });
  await logAudit(user, { action: "ORDER_VALIDATE_CONTRACT", entityType: "Order", entityId: orderId, details: { contract: contract.code, wbs: wbs.code } });
  revalidatePath(`/orders/${orderId}`);
  return { ok: `Validated against ${contract.code} / ${wbs.code}.` };
}

export async function runStockCheck(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:stockCheck");
  const orderId = String(formData.get("orderId"));
  await prisma.order.update({ where: { id: orderId }, data: { status: "STOCK_CHECKED" } });
  await logAudit(user, { action: "ORDER_STOCK_CHECK", entityType: "Order", entityId: orderId });
  revalidatePath(`/orders/${orderId}`);
  return { ok: "Stock availability reviewed against unreserved local stock." };
}

export async function addBoqItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:boq");
  const orderId = String(formData.get("orderId"));
  const materialId = String(formData.get("materialId") ?? "");
  const qty = Number(formData.get("qty") ?? 0);
  const site = String(formData.get("site") ?? "").trim();
  if (!materialId || qty <= 0 || !site) return { error: "Material, positive qty and site are required." };

  await prisma.boqItem.create({ data: { orderId, materialId, qty, site } });
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (order && ["CONTRACT_VALIDATED", "STOCK_CHECKED"].includes(order.status)) {
    await prisma.order.update({ where: { id: orderId }, data: { status: "BOQ_CREATED" } });
  }
  await logAudit(user, { action: "ORDER_BOQ_ADD", entityType: "Order", entityId: orderId, details: { materialId, qty, site } });
  revalidatePath(`/orders/${orderId}`);
  return { ok: "BoQ item added." };
}

export async function createProposal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:proposal");
  const orderId = String(formData.get("orderId"));
  const importQty = Number(formData.get("importQty") ?? 0);
  const localStockQty = Number(formData.get("localStockQty") ?? 0);
  const notes = String(formData.get("notes") ?? "");

  await prisma.premiumProposal.upsert({
    where: { orderId },
    update: { importQty, localStockQty, notes, status: "CLARIFIED" },
    create: { orderId, importQty, localStockQty, notes, status: "CLARIFIED" },
  });
  await prisma.order.update({ where: { id: orderId }, data: { status: "PROPOSAL_CREATED" } });
  await logAudit(user, { action: "ORDER_PROPOSAL_CREATE", entityType: "Order", entityId: orderId, details: { importQty, localStockQty } });
  revalidatePath(`/orders/${orderId}`);
  return { ok: "Premium proposal created (100% clarified)." };
}

export async function releaseInquiry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:releaseInquiry");
  const orderId = String(formData.get("orderId"));
  await prisma.order.update({ where: { id: orderId }, data: { status: "INQUIRY_RELEASED" } });
  await logAudit(user, { action: "ORDER_RELEASE_INQUIRY", entityType: "Order", entityId: orderId });
  revalidatePath(`/orders/${orderId}`);
  return { ok: "Inquiry released from premium proposal." };
}

// Phase 1 final: trigger PO creation through SAP (mock). Failures create an
// escalation entry the user can act on (PO Creation Tracker).
export async function createPo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:createPo");
  const orderId = String(formData.get("orderId"));
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { error: "Order not found." };

  const result = sapCreatePo(order.cpoEstaNumber);
  const po = await prisma.purchaseOrder.create({
    data: {
      poNumber: genRef("PO"),
      orderId,
      status: result.ok ? "CREATED" : "FAILED",
      sapDocNumber: result.ok ? result.docNumber : null,
      rdd: order.requiredDeliveryDate,
      escalationNote: result.ok ? null : result.message,
    },
  });
  if (result.ok) {
    await prisma.order.update({ where: { id: orderId }, data: { status: "PO_CREATED" } });
  }
  await logAudit(user, {
    action: result.ok ? "ORDER_PO_CREATED" : "ORDER_PO_FAILED",
    entityType: "PurchaseOrder",
    entityId: po.id,
    details: { tcode: result.tcode, sap: result.docNumber, message: result.message },
  });
  revalidatePath(`/orders/${orderId}`);
  return result.ok ? { ok: `PO ${po.poNumber} created in SAP (${result.docNumber}).` } : { error: `SAP rejected PO creation: ${result.message}. Escalation logged.` };
}

export async function escalatePo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:escalate");
  const poId = String(formData.get("poId"));
  const note = String(formData.get("note") ?? "Escalated to PFM / Solution Architect");
  await prisma.purchaseOrder.update({ where: { id: poId }, data: { status: "ESCALATED", escalationNote: note } });
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId } });
  await logAudit(user, { action: "PO_ESCALATE", entityType: "PurchaseOrder", entityId: poId, details: { note } });
  if (po) revalidatePath(`/orders/${po.orderId}`);
  return { ok: "Escalation raised." };
}

export async function retryPo(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireAction("orders:createPo");
  const poId = String(formData.get("poId"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id: poId }, include: { order: true } });
  if (!po) return { error: "PO not found." };
  const result = sapCreatePo(po.order.cpoEstaNumber);
  await prisma.purchaseOrder.update({
    where: { id: poId },
    data: {
      status: result.ok ? "CREATED" : "FAILED",
      sapDocNumber: result.ok ? result.docNumber : null,
      escalationNote: result.ok ? null : result.message,
    },
  });
  if (result.ok) await prisma.order.update({ where: { id: po.orderId }, data: { status: "PO_CREATED" } });
  await logAudit(user, { action: result.ok ? "PO_RETRY_OK" : "PO_RETRY_FAIL", entityType: "PurchaseOrder", entityId: poId, details: { message: result.message } });
  revalidatePath(`/orders/${po.orderId}`);
  return result.ok ? { ok: `PO created (${result.docNumber}).` } : { error: `Retry failed: ${result.message}` };
}
