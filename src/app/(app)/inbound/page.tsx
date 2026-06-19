import Link from "next/link";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createTallySheet } from "./actions";
import { fmtDate } from "@/lib/utils";

export default async function InboundPage() {
  const user = await requireModule("inbound");
  const [tallies, shipments, warehouses] = await Promise.all([
    prisma.tallySheet.findMany({
      orderBy: { createdAt: "desc" },
      include: { warehouse: true, shipment: true, gidr: true, goodsReceipt: true, _count: { select: { items: true } } },
    }),
    prisma.shipment.findMany({ where: { status: { in: ["CLEARED", "ARRIVED"] } }, orderBy: { createdAt: "desc" } }),
    prisma.warehouse.findMany({ orderBy: { code: "asc" } }),
  ]);

  return (
    <div>
      <PageHeader title="Warehouse Inbound" subtitle="Phase 3 · tally sheet → GIDR → GR sync (SAP + WMS)" />

      {can(user.role, "inbound:tally") && (
        <Card title="New inbound tally sheet" className="mb-6">
          <ActionForm action={createTallySheet} submitLabel="Create tally sheet" inline>
            <Field label="Shipment (optional)">
              <select name="shipmentId" className={inputCls}>
                <option value="">—</option>
                {shipments.map((s) => <option key={s.id} value={s.id}>{s.reference} ({s.awbBl})</option>)}
              </select>
            </Field>
            <Field label="Project warehouse">
              <select name="warehouseId" className={inputCls} required>
                <option value="">Select…</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
              </select>
            </Field>
          </ActionForm>
        </Card>
      )}

      <Table head={["Tally", "Warehouse", "Shipment", "Items", "GIDR", "GR", "Status", ""]}>
        {tallies.length === 0 && <EmptyRow cols={8} />}
        {tallies.map((t) => (
          <tr key={t.id} className="hover:bg-slate-50">
            <Td className="font-medium">{t.reference}</Td>
            <Td>{t.warehouse.code}</Td>
            <Td>{t.shipment?.reference ?? "-"}</Td>
            <Td>{t._count.items}</Td>
            <Td>{t.gidr ? <StatusBadge status={t.gidr.status} /> : "-"}</Td>
            <Td>{t.goodsReceipt ? <StatusBadge status="SYNCED" /> : "-"}</Td>
            <Td><StatusBadge status={t.status} /></Td>
            <Td><Link className="text-sky-700 hover:underline" href={`/inbound/${t.id}`}>Open →</Link></Td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-xs text-slate-400">Last updated {fmtDate(new Date())}</p>
    </div>
  );
}
