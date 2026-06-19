"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAction } from "@/lib/guards";
import { logAudit } from "@/lib/audit";

type State = { error?: string; ok?: string } | undefined;

export async function createLocalPo(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("local3pp:manage");
  const poNumber = String(formData.get("poNumber") ?? "").trim();
  const vendor = String(formData.get("vendor") ?? "").trim();
  const amount = Number(formData.get("amount") ?? 0);
  if (!poNumber || !vendor) return { error: "PO number and vendor are required." };
  const existing = await prisma.localPo.findUnique({ where: { poNumber } });
  if (existing) return { error: "PO number already exists." };

  const po = await prisma.localPo.create({ data: { poNumber, vendor, amount, status: "CREATED" } });
  await logAudit(user, { action: "LOCALPO_CREATE", entityType: "LocalPo", entityId: po.id, details: { poNumber, vendor } });
  revalidatePath("/local3pp");
  return { ok: `Local PO ${poNumber} created.` };
}

export async function advanceLocalPo(_prev: State, formData: FormData): Promise<State> {
  const user = await requireAction("local3pp:manage");
  const id = String(formData.get("id"));
  const step = String(formData.get("step"));
  const po = await prisma.localPo.findUnique({ where: { id } });
  if (!po) return { error: "PO not found." };

  const data: Record<string, unknown> = {};
  if (step === "gr") {
    data.grPosted = true;
    data.status = "GR_POSTED";
  } else if (step === "ir") {
    if (!po.grPosted) return { error: "Post GR before IR." };
    data.irPosted = true;
    data.balanced = true;
    data.status = "BALANCED";
  } else if (step === "close") {
    if (!po.balanced) return { error: "GR/IR must be balanced before closure." };
    data.status = "CLOSED";
  } else {
    return { error: "Unknown step." };
  }

  await prisma.localPo.update({ where: { id }, data });
  await logAudit(user, { action: `LOCALPO_${step.toUpperCase()}`, entityType: "LocalPo", entityId: id });
  revalidatePath("/local3pp");
  return { ok: "Updated." };
}
