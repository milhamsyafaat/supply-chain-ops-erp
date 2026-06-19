import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { PageHeader, Table, Td, EmptyRow, Badge, Card } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string }> }) {
  await requireModule("audit");
  const { entity } = await searchParams;
  const logs = await prisma.auditLog.findMany({
    where: entity ? { entityType: entity } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { user: true },
  });
  const total = await prisma.auditLog.count();

  return (
    <div>
      <PageHeader title="Audit Trail" subtitle="Append-only · immutable · 7-year retention for SOX controls" />

      <Card className="mb-4">
        <p className="text-sm text-slate-600">
          {total} audit records retained. Records cannot be edited or deleted. Showing latest {logs.length}.
        </p>
      </Card>

      <Table head={["Timestamp", "Actor", "Action", "Entity", "Entity ID", "Details"]}>
        {logs.length === 0 && <EmptyRow cols={6} />}
        {logs.map((l) => (
          <tr key={l.id} className="hover:bg-slate-50">
            <Td className="whitespace-nowrap text-slate-500">{fmtDateTime(l.createdAt)}</Td>
            <Td>{l.user?.name ?? l.actorEmail}</Td>
            <Td><Badge tone="blue">{l.action}</Badge></Td>
            <Td>{l.entityType}</Td>
            <Td className="font-mono text-xs text-slate-400">{l.entityId ?? "-"}</Td>
            <Td className="max-w-xs truncate text-xs text-slate-500">{l.details ? JSON.stringify(l.details) : "-"}</Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
