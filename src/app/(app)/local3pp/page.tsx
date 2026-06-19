import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createLocalPo, advanceLocalPo } from "./actions";

export default async function Local3ppPage() {
  const user = await requireModule("local3pp");
  const pos = await prisma.localPo.findMany({ orderBy: { createdAt: "desc" } });
  const manage = can(user.role, "local3pp:manage");

  return (
    <div>
      <PageHeader title="Local 3PP Management (P2P)" subtitle="Local PO · GR/IR balancing · PO closure" />

      {manage && (
        <Card title="Create local PO" className="mb-6">
          <ActionForm action={createLocalPo} submitLabel="Create" inline>
            <Field label="PO number"><input name="poNumber" className={inputCls} placeholder="LPO-3003" required /></Field>
            <Field label="Vendor"><input name="vendor" className={inputCls} required /></Field>
            <Field label="Amount (USD)"><input name="amount" type="number" min={0} className={inputCls} /></Field>
          </ActionForm>
        </Card>
      )}

      <Table head={["PO", "Vendor", "Amount", "GR", "IR", "Balanced", "Status", "Actions"]}>
        {pos.length === 0 && <EmptyRow cols={8} />}
        {pos.map((p) => (
          <tr key={p.id}>
            <Td className="font-medium">{p.poNumber}</Td>
            <Td>{p.vendor}</Td>
            <Td>${p.amount.toLocaleString()}</Td>
            <Td>{p.grPosted ? <Badge tone="green">Yes</Badge> : <Badge tone="yellow">No</Badge>}</Td>
            <Td>{p.irPosted ? <Badge tone="green">Yes</Badge> : <Badge tone="yellow">No</Badge>}</Td>
            <Td>{p.balanced ? <Badge tone="green">Yes</Badge> : <Badge tone="gray">No</Badge>}</Td>
            <Td><StatusBadge status={p.status} /></Td>
            <Td>
              {manage && p.status !== "CLOSED" && (
                <div className="flex gap-2">
                  {!p.grPosted && <ActionForm action={advanceLocalPo} submitLabel="Post GR" hidden={{ id: p.id, step: "gr" }} variant="ghost" inline />}
                  {p.grPosted && !p.irPosted && <ActionForm action={advanceLocalPo} submitLabel="Post IR" hidden={{ id: p.id, step: "ir" }} variant="ghost" inline />}
                  {p.balanced && <ActionForm action={advanceLocalPo} submitLabel="Close PO" hidden={{ id: p.id, step: "close" }} inline />}
                </div>
              )}
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
