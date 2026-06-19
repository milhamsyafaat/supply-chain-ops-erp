import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, StatusBadge, Field, inputCls, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { fmtDate } from "@/lib/utils";
import {
  draftDeclaration,
  requestTaxPayment,
  approveTaxPayment,
  submitAndSetLane,
  releaseFromCustoms,
} from "../actions";

export default async function ShipmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("customs");
  const ship = await prisma.shipment.findUnique({
    where: { id },
    include: { declaration: true, order: true },
  });
  if (!ship) notFound();
  const decl = ship.declaration;

  return (
    <div>
      <PageHeader
        title={ship.reference}
        subtitle={`${ship.awbBl} · ${ship.forwarder ?? "—"} · ${ship.mode} · ETA ${fmtDate(ship.eta)}`}
        actions={<StatusBadge status={ship.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Pre-alert documents">
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-slate-500">Order</dt><dd>{ship.order?.cpoEstaNumber ?? "-"}</dd>
            <dt className="text-slate-500">Invoice</dt><dd>{ship.invoiceRef ?? "-"}</dd>
            <dt className="text-slate-500">Packing list</dt><dd>{ship.packingList ?? "-"}</dd>
            <dt className="text-slate-500">ETA</dt><dd>{fmtDate(ship.eta)}</dd>
          </dl>
        </Card>

        <Card title="Customs declaration">
          {decl ? (
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">Type</dt><dd>{decl.type}</dd>
              <dt className="text-slate-500">HS code</dt><dd>{decl.hsCode ?? "-"}</dd>
              <dt className="text-slate-500">Duty amount</dt><dd>${decl.dutyAmount.toLocaleString()}</dd>
              <dt className="text-slate-500">Lane</dt><dd>{decl.lane ? <StatusBadge status={decl.lane} /> : "-"}</dd>
              <dt className="text-slate-500">Status</dt><dd><StatusBadge status={decl.status} /></dd>
              <dt className="text-slate-500">Tax payment</dt><dd><StatusBadge status={decl.taxPaymentStatus} /></dd>
            </dl>
          ) : (
            <p className="text-sm text-slate-400">No declaration drafted yet.</p>
          )}
        </Card>
      </div>

      <Card title="Customs clearance workflow" className="mt-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* Draft */}
          {can(user.role, "customs:declare") && (
            <ActionForm action={draftDeclaration} submitLabel={decl ? "Update declaration" : "Draft declaration"} hidden={{ shipmentId: ship.id }}>
              <p className="text-sm font-medium text-slate-700">1. Draft declaration</p>
              <Field label="Type">
                <select name="type" defaultValue={decl?.type ?? "IMPORT"} className={inputCls}>
                  <option value="IMPORT">Import</option>
                  <option value="EXPORT">Export</option>
                </select>
              </Field>
              <Field label="HS / HC code"><input name="hsCode" defaultValue={decl?.hsCode ?? ""} className={inputCls} placeholder="8517.62.00" required /></Field>
              <Field label="Duty amount (USD)"><input name="dutyAmount" type="number" min={0} defaultValue={decl?.dutyAmount ?? 0} className={inputCls} /></Field>
            </ActionForm>
          )}

          {/* Tax payment */}
          {decl && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700">2. Duty / tax payment</p>
              <div className="text-sm text-slate-500">Current: <StatusBadge status={decl.taxPaymentStatus} /></div>
              {decl.taxPaymentStatus === "PENDING" && can(user.role, "customs:declare") && (
                <ActionForm action={requestTaxPayment} submitLabel="Request payment" hidden={{ shipmentId: ship.id }} variant="ghost" />
              )}
              {decl.taxPaymentStatus === "REQUESTED" && can(user.role, "customs:approvePayment") && (
                <ActionForm action={approveTaxPayment} submitLabel="Approve & pay (Bank)" hidden={{ shipmentId: ship.id }} />
              )}
              {decl.taxPaymentStatus === "PAID" && <Badge tone="green">Paid</Badge>}
            </div>
          )}

          {/* Lane */}
          {decl && can(user.role, "customs:setLane") && (
            <ActionForm action={submitAndSetLane} submitLabel="Submit & set lane" hidden={{ shipmentId: ship.id }}>
              <p className="text-sm font-medium text-slate-700">3. Submit to customs — lane</p>
              <Field label="Lane decision">
                <select name="lane" defaultValue={decl.lane ?? "GREEN"} className={inputCls}>
                  <option value="GREEN">Green — direct release</option>
                  <option value="YELLOW">Yellow — doc inspection</option>
                  <option value="RED">Red — physical inspection</option>
                </select>
              </Field>
            </ActionForm>
          )}

          {/* Release */}
          {decl && decl.status === "INSPECTION" && can(user.role, "customs:release") && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-700">4. Release after inspection</p>
              <ActionForm action={releaseFromCustoms} submitLabel="Release from customs" hidden={{ shipmentId: ship.id }} />
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
