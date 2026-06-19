import Link from "next/link";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createPreAlert } from "./actions";
import { fmtDate } from "@/lib/utils";

export default async function CustomsPage() {
  const user = await requireModule("customs");
  const [shipments, orders] = await Promise.all([
    prisma.shipment.findMany({ orderBy: { createdAt: "desc" }, include: { declaration: true, order: true } }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div>
      <PageHeader title="Customs & Material Delivery" subtitle="Phase 2 · pre-alert → declaration → duty/tax → lane (green/yellow/red) → release" />

      {can(user.role, "customs:preAlert") && (
        <Card title="Receive pre-alert" className="mb-6">
          <ActionForm action={createPreAlert} submitLabel="Create pre-alert" inline>
            <Field label="Order (optional)">
              <select name="orderId" className={inputCls}>
                <option value="">—</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.cpoEstaNumber}</option>)}
              </select>
            </Field>
            <Field label="AWB / BL"><input name="awbBl" className={inputCls} placeholder="AWB-077-..." required /></Field>
            <Field label="Forwarder"><input name="forwarder" className={inputCls} placeholder="GlobalFreight" /></Field>
            <Field label="Mode">
              <select name="mode" className={inputCls}><option>AIR</option><option>SEA</option></select>
            </Field>
            <Field label="ETA"><input name="eta" type="date" className={inputCls} /></Field>
            <Field label="Invoice ref"><input name="invoiceRef" className={inputCls} /></Field>
            <Field label="Packing list"><input name="packingList" className={inputCls} /></Field>
          </ActionForm>
        </Card>
      )}

      <Table head={["Shipment", "Order", "AWB/BL", "Mode", "Lane", "Customs", "Shipment status", ""]}>
        {shipments.length === 0 && <EmptyRow cols={8} />}
        {shipments.map((s) => (
          <tr key={s.id} className="hover:bg-slate-50">
            <Td className="font-medium">{s.reference}</Td>
            <Td>{s.order?.cpoEstaNumber ?? "-"}</Td>
            <Td>{s.awbBl}</Td>
            <Td>{s.mode}</Td>
            <Td>{s.declaration?.lane ? <StatusBadge status={s.declaration.lane} /> : "-"}</Td>
            <Td>{s.declaration ? <StatusBadge status={s.declaration.status} /> : "-"}</Td>
            <Td><StatusBadge status={s.status} /></Td>
            <Td><Link className="text-sky-700 hover:underline" href={`/customs/${s.id}`}>Open →</Link></Td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-xs text-slate-400">ETA shown on detail. Pre-alerts created today: {shipments.filter((s) => fmtDate(s.createdAt) === fmtDate(new Date())).length}</p>
    </div>
  );
}
