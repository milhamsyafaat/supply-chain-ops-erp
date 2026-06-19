import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Field, inputCls, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import {
  addTallyItem,
  completeTally,
  raiseGidr,
  resolveGidr,
  postGoodsReceipt,
} from "../actions";

export default async function TallyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("inbound");
  const tally = await prisma.tallySheet.findUnique({
    where: { id },
    include: { warehouse: true, shipment: true, items: true, gidr: true, goodsReceipt: true },
  });
  if (!tally) notFound();

  const hasDiscrepancy = tally.items.some((i) => i.receivedQty !== i.expectedQty);

  return (
    <div>
      <PageHeader
        title={tally.reference}
        subtitle={`${tally.warehouse.name} · shipment ${tally.shipment?.reference ?? "—"}`}
        actions={<StatusBadge status={tally.status} />}
      />

      <Card title="Tally items (physical verification)" className="mb-6">
        <Table head={["SKU", "Description", "Expected", "Received", "Serial #", "Cabinet"]}>
          {tally.items.length === 0 && <EmptyRow cols={6} />}
          {tally.items.map((i) => (
            <tr key={i.id} className={i.receivedQty !== i.expectedQty ? "bg-rose-50" : ""}>
              <Td className="font-medium">{i.sku}</Td>
              <Td>{i.description}</Td>
              <Td>{i.expectedQty}</Td>
              <Td>{i.receivedQty}</Td>
              <Td>{i.serialNumber ?? "-"}</Td>
              <Td>{i.cabinetCondition}</Td>
            </tr>
          ))}
        </Table>
        {hasDiscrepancy && <p className="mt-2 text-sm text-rose-600">Discrepancy detected — raise a GIDR before posting GR.</p>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {tally.status === "OPEN" && can(user.role, "inbound:tally") && (
          <Card title="Add tally item">
            <ActionForm action={addTallyItem} submitLabel="Add item" hidden={{ tallySheetId: tally.id }}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="SKU"><input name="sku" className={inputCls} placeholder="RBS-6601" required /></Field>
                <Field label="Description"><input name="description" className={inputCls} /></Field>
                <Field label="Expected qty"><input name="expectedQty" type="number" min={0} className={inputCls} required /></Field>
                <Field label="Received qty"><input name="receivedQty" type="number" min={0} className={inputCls} required /></Field>
                <Field label="Serial #"><input name="serialNumber" className={inputCls} /></Field>
                <Field label="Cabinet condition">
                  <select name="cabinetCondition" className={inputCls}><option>OK</option><option>Dented</option><option>Damaged</option></select>
                </Field>
              </div>
            </ActionForm>
            <div className="mt-4 border-t border-slate-100 pt-4">
              <ActionForm action={completeTally} submitLabel="Mark tally complete" hidden={{ tallySheetId: tally.id }} variant="ghost" />
            </div>
          </Card>
        )}

        <Card title="GIDR — discrepancy report">
          {tally.gidr ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{tally.gidr.reference}</span>
                <StatusBadge status={tally.gidr.status} />
              </div>
              <p className="text-sm text-slate-600">{tally.gidr.description}</p>
              {tally.gidr.resolution && <p className="text-sm text-emerald-600">Resolution: {tally.gidr.resolution}</p>}
              {tally.gidr.status !== "RESOLVED" && can(user.role, "inbound:reviewGidr") && (
                <ActionForm action={resolveGidr} submitLabel="Resolve GIDR" hidden={{ gidrId: tally.gidr.id }}>
                  <Field label="Resolution"><input name="resolution" className={inputCls} placeholder="Claim raised to forwarder" required /></Field>
                </ActionForm>
              )}
            </div>
          ) : can(user.role, "inbound:gidr") ? (
            <ActionForm action={raiseGidr} submitLabel="Raise GIDR" hidden={{ tallySheetId: tally.id }}>
              <Field label="Discrepancy description"><textarea name="description" className={inputCls} rows={3} required /></Field>
            </ActionForm>
          ) : (
            <p className="text-sm text-slate-400">No discrepancy report.</p>
          )}
        </Card>

        <Card title="Goods Receipt — SAP & WMS sync">
          {tally.goodsReceipt ? (
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">GR ref</dt><dd>{tally.goodsReceipt.reference}</dd>
              <dt className="text-slate-500">SAP doc (MIGO)</dt><dd>{tally.goodsReceipt.sapDocNumber}</dd>
              <dt className="text-slate-500">WMS doc</dt><dd>{tally.goodsReceipt.wmsDocNumber}</dd>
              <dt className="text-slate-500">SAP sync</dt><dd><Badge tone="green">{tally.goodsReceipt.sapSync}</Badge></dd>
              <dt className="text-slate-500">WMS sync</dt><dd><Badge tone="green">{tally.goodsReceipt.wmsSync}</Badge></dd>
            </dl>
          ) : tally.status !== "OPEN" && can(user.role, "inbound:postGr") ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-500">Posts GR to SAP (MIGO) and the LSP WMS simultaneously and updates stock on hand.</p>
              {tally.gidr && tally.gidr.status !== "RESOLVED" ? (
                <p className="text-sm text-rose-600">Resolve the open GIDR before posting GR.</p>
              ) : (
                <ActionForm action={postGoodsReceipt} submitLabel="Post GR (SAP + WMS)" hidden={{ tallySheetId: tally.id }} />
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Complete the tally sheet to enable GR posting.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
