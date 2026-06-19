import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { resolveReconciliation } from "../../actions";
import { fmtDate } from "@/lib/utils";

export default async function ReconDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("inventory");
  const recon = await prisma.weeklyReconciliation.findUnique({
    where: { id },
    include: { warehouse: true, items: { include: { material: true } } },
  });
  if (!recon) notFound();
  const variances = recon.items.filter((i) => i.variance !== 0);

  return (
    <div>
      <PageHeader
        title={recon.reference}
        subtitle={`${recon.warehouse.name} · week of ${fmtDate(recon.weekOf)}`}
        actions={<StatusBadge status={recon.status} />}
      />

      <Card title={`Line items — ${variances.length} variance(s)`} className="mb-6">
        <Table head={["SKU", "Description", "SAP (MB52)", "WMS", "Variance", "Note"]}>
          {recon.items.length === 0 && <EmptyRow cols={6} />}
          {recon.items.map((i) => (
            <tr key={i.id} className={i.variance !== 0 ? "bg-amber-50" : ""}>
              <Td className="font-medium">{i.material.sku}</Td>
              <Td>{i.material.description}</Td>
              <Td>{i.sapQty}</Td>
              <Td>{i.wmsQty}</Td>
              <Td>{i.variance === 0 ? <Badge tone="green">0</Badge> : <Badge tone="red">{i.variance > 0 ? `+${i.variance}` : i.variance}</Badge>}</Td>
              <Td>{i.note ?? (i.variance !== 0 ? "Investigate missing Inbound/Outbound txn" : "-")}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      {recon.status === "OPEN" && can(user.role, "inventory:recon") && (
        <Card title="Resolve">
          <p className="mb-3 text-sm text-slate-500">After tracing the missing transactions, mark this reconciliation resolved.</p>
          <ActionForm action={resolveReconciliation} submitLabel="Mark resolved" hidden={{ reconId: recon.id }} />
        </Card>
      )}
    </div>
  );
}
