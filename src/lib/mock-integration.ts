// Mock integration layer for SAP (transactional/non-transactional) and 3rd-party
// WMS (LSP). In a real deployment these calls would go through an API Gateway to
// SAP RFC/IDoc/REST and the LSP WMS API. Here they deterministically emulate the
// relevant T-Codes so the workflows are exercisable end-to-end.

function rand(prefix: string, len = 8) {
  const n = Math.floor(Math.random() * 10 ** len)
    .toString()
    .padStart(len, "0");
  return `${prefix}${n}`;
}

export type SapResult = { ok: boolean; docNumber: string; tcode: string; message: string };
export type WmsResult = { ok: boolean; docNumber: string; message: string };

// ME21N / ME59N - create purchase order. Small failure rate to exercise escalation.
export function sapCreatePo(orderRef: string): SapResult {
  const ok = Math.random() > 0.15;
  return ok
    ? { ok, docNumber: rand("45", 8), tcode: "ME21N", message: `PO created for ${orderRef}` }
    : { ok, docNumber: "", tcode: "ME21N", message: `SAP rejected PO creation for ${orderRef}` };
}

// MIGO - goods receipt posting in SAP.
export function sapPostGoodsReceipt(poRef: string): SapResult {
  return { ok: true, docNumber: rand("50", 8), tcode: "MIGO", message: `GR posted (SAP) for ${poRef}` };
}

// WMS inbound posting (LSP).
export function wmsPostGoodsReceipt(ref: string): WmsResult {
  return { ok: true, docNumber: rand("WMSGR", 6), message: `GR posted (WMS) for ${ref}` };
}

// VL02N - post goods issue / outbound.
export function sapPostGoodsIssue(obdRef: string): SapResult {
  return { ok: true, docNumber: rand("80", 8), tcode: "VL02N", message: `PGI posted for ${obdRef}` };
}

// MB52 - stock snapshot used for weekly reconciliation.
export function sapStockSnapshot(baseQty: number): number {
  // emulate occasional drift vs. WMS
  const drift = Math.random() > 0.6 ? Math.floor(Math.random() * 5) - 2 : 0;
  return Math.max(0, baseQty + drift);
}

// Bank payment gateway for customs duty/tax.
export function bankProcessPayment(amount: number): { ok: boolean; ref: string } {
  return { ok: true, ref: rand("PAY", 8) + `-${Math.round(amount)}` };
}
