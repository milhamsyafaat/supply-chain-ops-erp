import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { approveScrap, executeScrap } from "../../actions";
import { fmtDateTime } from "@/lib/utils";

const STAGES = [
  { status: "PENDING_PM", level: "PM", action: "inventory:scrapApprovePM", label: "Project Manager" },
  { status: "PENDING_HEAD_OPS", level: "HEAD_OF_OPS", action: "inventory:scrapApproveHead", label: "Head of Ops" },
  { status: "PENDING_BUSINESS_CONTROLLER", level: "BUSINESS_CONTROLLER", action: "inventory:scrapApproveBC", label: "Business Controller" },
] as const;

export default async function ScrapDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("inventory");
  const scrap = await prisma.scrapRequest.findUnique({
    where: { id },
    include: { items: true, approvals: { include: { approver: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!scrap) notFound();

  const stage = STAGES.find((s) => s.status === scrap.status);

  return (
    <div>
      <PageHeader
        title={scrap.reference}
        subtitle={`${scrap.description}${scrap.reason ? ` · ${scrap.reason}` : ""}`}
        actions={<StatusBadge status={scrap.status} />}
      />

      <Card title="Items" className="mb-6">
        <Table head={["SKU", "Description", "Qty"]}>
          {scrap.items.length === 0 && <EmptyRow cols={3} />}
          {scrap.items.map((i) => (
            <tr key={i.id}>
              <Td className="font-medium">{i.sku}</Td>
              <Td>{i.description}</Td>
              <Td>{i.qty}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Approval chain (PM → Head of Ops → Business Controller)" className="mb-6">
        <ol className="space-y-2">
          {STAGES.map((s) => {
            const appr = scrap.approvals.find((a) => a.level === s.level);
            return (
              <li key={s.level} className="flex items-center justify-between rounded border border-slate-100 px-3 py-2 text-sm">
                <span className="font-medium text-slate-700">{s.label}</span>
                {appr ? (
                  <span className="text-slate-500">
                    {appr.decision} by {appr.approver.name} · {fmtDateTime(appr.createdAt)}{appr.comment ? ` — ${appr.comment}` : ""}
                  </span>
                ) : (
                  <span className="text-slate-400">Pending</span>
                )}
              </li>
            );
          })}
        </ol>
      </Card>

      {stage && can(user.role, stage.action) && (
        <Card title={`${stage.label} decision`}>
          <div className="flex flex-wrap gap-4">
            <ActionForm action={approveScrap} submitLabel="Approve" hidden={{ requestId: scrap.id, level: stage.level, decision: "APPROVED" }}>
              <Field label="Comment (optional)"><input name="comment" className={inputCls} /></Field>
            </ActionForm>
            <ActionForm action={approveScrap} submitLabel="Reject" variant="danger" hidden={{ requestId: scrap.id, level: stage.level, decision: "REJECTED" }} />
          </div>
        </Card>
      )}

      {scrap.status === "APPROVED" && can(user.role, "inventory:scrapApproveBC") && (
        <Card title="Execute">
          <p className="mb-3 text-sm text-slate-500">Register scrap material to Product Take-Back Management.</p>
          <ActionForm action={executeScrap} submitLabel="Execute scrap" hidden={{ requestId: scrap.id }} />
        </Card>
      )}
    </div>
  );
}
