import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { ROLE_LABELS } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, Card, Badge } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import type { Role } from "@/generated/prisma/client";

export default async function AdminPage() {
  await requireModule("admin");
  const [users, materials, warehouses] = await Promise.all([
    prisma.user.findMany({ orderBy: { role: "asc" } }),
    prisma.material.count(),
    prisma.warehouse.findMany({ orderBy: { code: "asc" } }),
  ]);

  return (
    <div>
      <PageHeader title="Administration" subtitle="Users & RBAC roles, master data" />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card title="Users"><div className="text-3xl font-semibold">{users.length}</div></Card>
        <Card title="Materials"><div className="text-3xl font-semibold">{materials}</div></Card>
        <Card title="Warehouses"><div className="text-3xl font-semibold">{warehouses.length}</div></Card>
      </div>

      <Card title="Users & roles" className="mb-6">
        <Table head={["Name", "Email", "Role", "Created"]}>
          {users.length === 0 && <EmptyRow cols={4} />}
          {users.map((u) => (
            <tr key={u.id}>
              <Td className="font-medium">{u.name}</Td>
              <Td>{u.email}</Td>
              <Td><Badge tone="purple">{ROLE_LABELS[u.role as Role]}</Badge></Td>
              <Td>{fmtDateTime(u.createdAt)}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Warehouses">
        <Table head={["Code", "Name", "Type"]}>
          {warehouses.map((w) => (
            <tr key={w.id}>
              <Td className="font-medium">{w.code}</Td>
              <Td>{w.name}</Td>
              <Td><Badge tone="gray">{w.type}</Badge></Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
