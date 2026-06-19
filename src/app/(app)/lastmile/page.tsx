import Link from "next/link";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createMr } from "./actions";

export default async function LastMilePage() {
  const user = await requireModule("lastmile");
  const [mrs, wbsList] = await Promise.all([
    prisma.materialRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: { obd: { include: { delivery: true } }, _count: { select: { items: true } } },
    }),
    prisma.wbs.findMany({ orderBy: { code: "asc" } }),
  ]);

  return (
    <div>
      <PageHeader title="Last-mile Distribution" subtitle="Phase 4 · MR → OBD/PGI → driver assignment → POD (Process End)" />

      {can(user.role, "lastmile:mr") && (
        <Card title="Create Material Request (MR)" className="mb-6">
          <ActionForm action={createMr} submitLabel="Create MR" inline>
            <Field label="Site"><input name="site" className={inputCls} placeholder="JKT-001" required /></Field>
            <Field label="WBS">
              <select name="wbsId" className={inputCls}>
                <option value="">—</option>
                {wbsList.map((w) => <option key={w.id} value={w.id}>{w.code}</option>)}
              </select>
            </Field>
            <Field label="SKU"><input name="sku" className={inputCls} required /></Field>
            <Field label="Description"><input name="description" className={inputCls} /></Field>
            <Field label="Qty"><input name="qty" type="number" min={1} className={inputCls} required /></Field>
          </ActionForm>
        </Card>
      )}

      <Table head={["MR", "Site", "Items", "OBD", "Delivery", "Status", ""]}>
        {mrs.length === 0 && <EmptyRow cols={7} />}
        {mrs.map((m) => (
          <tr key={m.id} className="hover:bg-slate-50">
            <Td className="font-medium">{m.reference}</Td>
            <Td>{m.site}</Td>
            <Td>{m._count.items}</Td>
            <Td>{m.obd ? <StatusBadge status={m.obd.status} /> : "-"}</Td>
            <Td>{m.obd?.delivery ? <StatusBadge status={m.obd.delivery.status} /> : "-"}</Td>
            <Td><StatusBadge status={m.status} /></Td>
            <Td><Link className="text-sky-700 hover:underline" href={`/lastmile/${m.id}`}>Open →</Link></Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
