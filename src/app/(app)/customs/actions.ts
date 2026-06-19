"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";
import { genRef } from "@/lib/utils";
import { bankProcessPayment } from "@/lib/mock-integration";

type State = { error?: string; ok?: string } | undefined;

export async function createPreAlert(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:preAlert");
  const orderId = String(formData.get("orderId") ?? "") || null;
  const awbBl = String(formData.get("awbBl") ?? "").trim();
  const forwarder = String(formData.get("forwarder") ?? "").trim();
  const mode = String(formData.get("mode") ?? "AIR");
  const eta = String(formData.get("eta") ?? "");
  const invoiceRef = String(formData.get("invoiceRef") ?? "");
  const packingList = String(formData.get("packingList") ?? "");
  if (!awbBl) return { error: "AWB / BL is required." };

  const ship = await prisma.shipment.create({
    data: {
      reference: genRef("SHP"),
      orderId,
      awbBl,
      forwarder,
      mode: mode as "AIR" | "SEA",
      status: "PRE_ALERT",
      eta: eta ? new Date(eta) : null,
      invoiceRef,
      packingList,
    },
  });
  await logAudit(user, { action: "CUSTOMS_PRE_ALERT", entityType: "Shipment", entityId: ship.id, details: { awbBl, forwarder } });
  redirect(`/customs/${ship.id}`);
}

export async function draftDeclaration(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:declare");
  const shipmentId = String(formData.get("shipmentId"));
  const type = String(formData.get("type") ?? "IMPORT");
  const hsCode = String(formData.get("hsCode") ?? "").trim();
  const dutyAmount = Number(formData.get("dutyAmount") ?? 0);
  if (!hsCode) return { error: "HS code is required for the declaration draft." };

  await prisma.customsDeclaration.upsert({
    where: { shipmentId },
    update: { type: type as "IMPORT" | "EXPORT", hsCode, dutyAmount, status: "DRAFT" },
    create: { shipmentId, type: type as "IMPORT" | "EXPORT", hsCode, dutyAmount, status: "DRAFT" },
  });
  await prisma.shipment.update({ where: { id: shipmentId }, data: { status: "IN_TRANSIT" } });
  await logAudit(user, { action: "CUSTOMS_DRAFT_DECLARATION", entityType: "Shipment", entityId: shipmentId, details: { hsCode, dutyAmount } });
  revalidatePath(`/customs/${shipmentId}`);
  return { ok: "Customs declaration drafted." };
}

export async function requestTaxPayment(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:declare");
  const shipmentId = String(formData.get("shipmentId"));
  await prisma.customsDeclaration.update({ where: { shipmentId }, data: { taxPaymentStatus: "REQUESTED" } });
  await logAudit(user, { action: "CUSTOMS_TAX_REQUEST", entityType: "Shipment", entityId: shipmentId });
  revalidatePath(`/customs/${shipmentId}`);
  return { ok: "Duty/tax payment requested. Awaiting Supply LDM approval." };
}

export async function approveTaxPayment(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:approvePayment");
  const shipmentId = String(formData.get("shipmentId"));
  const decl = await prisma.customsDeclaration.findUnique({ where: { shipmentId } });
  if (!decl) return { error: "No declaration found." };
  const pay = bankProcessPayment(decl.dutyAmount);
  await prisma.customsDeclaration.update({
    where: { shipmentId },
    data: { taxPaymentStatus: "PAID", approvedById: user.id },
  });
  await logAudit(user, { action: "CUSTOMS_TAX_APPROVE", entityType: "Shipment", entityId: shipmentId, details: { paymentRef: pay.ref, amount: decl.dutyAmount } });
  revalidatePath(`/customs/${shipmentId}`);
  return { ok: `Payment approved & processed by bank (${pay.ref}).` };
}

export async function submitAndSetLane(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:setLane");
  const shipmentId = String(formData.get("shipmentId"));
  const lane = String(formData.get("lane") ?? "GREEN") as "GREEN" | "YELLOW" | "RED";
  const status = lane === "GREEN" ? "RELEASED" : "INSPECTION";
  await prisma.customsDeclaration.update({ where: { shipmentId }, data: { lane, status } });
  if (lane === "GREEN") await prisma.shipment.update({ where: { id: shipmentId }, data: { status: "CLEARED" } });
  await logAudit(user, { action: "CUSTOMS_SET_LANE", entityType: "Shipment", entityId: shipmentId, details: { lane } });
  revalidatePath(`/customs/${shipmentId}`);
  return { ok: lane === "GREEN" ? "Green lane — released from customs." : `${lane} lane — physical inspection required.` };
}

export async function releaseFromCustoms(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("customs:release");
  const shipmentId = String(formData.get("shipmentId"));
  await prisma.customsDeclaration.update({ where: { shipmentId }, data: { status: "RELEASED" } });
  await prisma.shipment.update({ where: { id: shipmentId }, data: { status: "CLEARED" } });
  await logAudit(user, { action: "CUSTOMS_RELEASE", entityType: "Shipment", entityId: shipmentId });
  revalidatePath(`/customs/${shipmentId}`);
  return { ok: "Released from customs after inspection. Ready for delivery to WH." };
}
