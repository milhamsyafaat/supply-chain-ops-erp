import Link from "next/link";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { generateReconciliation, createCount, createScrap } from "./actions";
import { fmtDate } from "@/lib/utils";

export default async function InventoryPage() {
  const user = await requireModule("inventory");
  const [stock, warehouses, recons, counts, scraps] = await Promise.all([
    prisma.stockItem.findMany({ include: { material: true, warehouse: true }, orderBy: { material: { sku: "asc" } } }),
    prisma.warehouse.findMany({ orderBy: { code: "asc" } }),
    prisma.weeklyReconciliation.findMany({ orderBy: { createdAt: "desc" }, include: { warehouse: true, _count: { select: { items: true } } } }),
    prisma.cycleCount.findMany({ orderBy: { createdAt: "desc" }, include: { warehouse: true } }),
    prisma.scrapRequest.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { items: true } } } }),
  ]);

  return (
    <div>
      <PageHeader title="Inventory Management" subtitle="Stock accuracy · weekly reconciliation · cycle count / stock take · scrap" />

      <Card title="Stock on hand" className="mb-6">
        <Table head={["SKU", "Description", "Warehouse", "On hand", "Reserved", "Unreserved"]}>
          {stock.length === 0 && <EmptyRow cols={6} />}
          {stock.map((s) => (
            <tr key={s.id}>
              <Td className="font-medium">{s.material.sku}</Td>
              <Td>{s.material.description}</Td>
              <Td>{s.warehouse.code}</Td>
              <Td>{s.qtyOnHand}</Td>
              <Td>{s.qtyReserved}</Td>
              <Td><Badge tone={s.qtyOnHand - s.qtyReserved > 0 ? "green" : "yellow"}>{s.qtyOnHand - s.qtyReserved}</Badge></Td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Reconciliation */}
        <Card title="Weekly reconciliation (SAP MB52 vs WMS)">
          {can(user.role, "inventory:recon") && (
            <ActionForm action={generateReconciliation} submitLabel="Generate" inline className="mb-4">
              <Field label="Warehouse">
                <select name="warehouseId" className={inputCls} required>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}
                </select>
              </Field>
            </ActionForm>
          )}
          <ul className="space-y-2 text-sm">
            {recons.length === 0 && <li className="text-slate-400">None yet.</li>}
            {recons.map((r) => (
              <li key={r.id}>
                <Link href={`/inventory/recon/${r.id}`} className="flex items-center justify-between rounded border border-slate-100 px-3 py-2 hover:bg-slate-50">
                  <span>{r.reference} · {r.warehouse.code} · {fmtDate(r.weekOf)}</span>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* Cycle count / stock take */}
        <Card title="Cycle count / stock take">
          {can(user.role, "inventory:count") && (
            <ActionForm action={createCount} submitLabel="Create" inline className="mb-4">
              <Field label="Warehouse">
                <select name="warehouseId" className={inputCls} required>
                  <option value="">Select…</option>
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select name="type" className={inputCls}><option value="CYCLE_COUNT">Cycle count</option><option value="STOCK_TAKE">Stock take</option></select>
              </Field>
              <Field label="Period"><input name="period" className={inputCls} placeholder="2026-06" required /></Field>
            </ActionForm>
          )}
          <ul className="space-y-2 text-sm">
            {counts.length === 0 && <li className="text-slate-400">None yet.</li>}
            {counts.map((c) => (
              <li key={c.id}>
                <Link href={`/inventory/count/${c.id}`} className="flex items-center justify-between rounded border border-slate-100 px-3 py-2 hover:bg-slate-50">
                  <span>{c.reference} · {c.type === "STOCK_TAKE" ? "Stock take" : "Cycle"} · {c.period}{c.frozen ? " · ❄ frozen" : ""}</span>
                  <StatusBadge status={c.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* Scrap */}
        <Card title="Scrap (MMR) — multi-level">
          {can(user.role, "inventory:scrapCreate") && (
            <ActionForm action={createScrap} submitLabel="Submit MMR" className="mb-4">
              <Field label="Description"><input name="description" className={inputCls} placeholder="Faulty units" required /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="SKU"><input name="sku" className={inputCls} required /></Field>
                <Field label="Qty"><input name="qty" type="number" min={1} className={inputCls} required /></Field>
              </div>
              <Field label="Reason"><input name="reason" className={inputCls} /></Field>
            </ActionForm>
          )}
          <ul className="space-y-2 text-sm">
            {scraps.length === 0 && <li className="text-slate-400">None yet.</li>}
            {scraps.map((s) => (
              <li key={s.id}>
                <Link href={`/inventory/scrap/${s.id}`} className="flex items-center justify-between rounded border border-slate-100 px-3 py-2 hover:bg-slate-50">
                  <span>{s.reference} · {s._count.items} item(s)</span>
                  <StatusBadge status={s.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
