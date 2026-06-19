import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Field, inputCls, Badge } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { fmtDate, classNames } from "@/lib/utils";
import {
  validateContract,
  runStockCheck,
  addBoqItem,
  createProposal,
  releaseInquiry,
  createPo,
  escalatePo,
  retryPo,
} from "../actions";

const STEPS: { key: string; label: string }[] = [
  { key: "DRAFT", label: "Draft" },
  { key: "CONTRACT_VALIDATED", label: "VC & WBS" },
  { key: "STOCK_CHECKED", label: "Stock check" },
  { key: "BOQ_CREATED", label: "BoQ" },
  { key: "PROPOSAL_CREATED", label: "Premium proposal" },
  { key: "INQUIRY_RELEASED", label: "Inquiry" },
  { key: "PO_CREATED", label: "PO created" },
];

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("orders");
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      contract: true,
      wbs: true,
      createdBy: true,
      boqItems: { include: { material: true } },
      premiumProposal: true,
      purchaseOrders: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const [contracts, wbsList, materials] = await Promise.all([
    prisma.valueContract.findMany({ orderBy: { code: "asc" } }),
    prisma.wbs.findMany({ orderBy: { code: "asc" } }),
    prisma.material.findMany({ orderBy: { sku: "asc" } }),
  ]);

  const currentIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div>
      <PageHeader
        title={order.cpoEstaNumber}
        subtitle={`${order.customer} · created by ${order.createdBy.name} · ${fmtDate(order.createdAt)}`}
        actions={<StatusBadge status={order.status} />}
      />

      {/* Stepper */}
      <Card className="mb-6">
        <ol className="flex flex-wrap items-center gap-2">
          {STEPS.map((s, i) => {
            const done = currentIdx >= i;
            return (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  className={classNames(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                    done ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-500",
                  )}
                >
                  {i + 1}
                </span>
                <span className={classNames("text-sm", done ? "text-slate-900" : "text-slate-400")}>{s.label}</span>
                {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-slate-200" />}
              </li>
            );
          })}
        </ol>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Next actions */}
        <Card title="Workflow actions">
          <div className="space-y-5">
            {order.status === "DRAFT" && (
              <ActionForm action={validateContract} submitLabel="Validate VC & WBS" hidden={{ orderId: order.id }}>
                <p className="text-sm text-slate-500">Select an active Value Contract and WBS. Expired contracts are blocked.</p>
                <Field label="Value Contract">
                  <select name="contractId" className={inputCls} required>
                    <option value="">Select…</option>
                    {contracts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.status} (exp {fmtDate(c.endDate)})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="WBS / Network">
                  <select name="wbsId" className={inputCls} required>
                    <option value="">Select…</option>
                    {wbsList.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.code} / {w.network} {w.active ? "" : "(inactive)"}
                      </option>
                    ))}
                  </select>
                </Field>
                {!can(user.role, "orders:validateContract") && <p className="text-xs text-rose-500">Your role cannot perform this step.</p>}
              </ActionForm>
            )}

            {order.status === "CONTRACT_VALIDATED" && (
              <ActionForm action={runStockCheck} submitLabel="Run stock check" hidden={{ orderId: order.id }}>
                <p className="text-sm text-slate-500">Compare CPO/ESTA demand against unreserved local stock.</p>
              </ActionForm>
            )}

            {["STOCK_CHECKED", "BOQ_CREATED"].includes(order.status) && can(user.role, "orders:boq") && (
              <ActionForm action={addBoqItem} submitLabel="Add BoQ item" hidden={{ orderId: order.id }} inline>
                <Field label="Material (SKU)">
                  <select name="materialId" className={inputCls} required>
                    <option value="">Select…</option>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>{m.sku} — {m.description}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Qty"><input name="qty" type="number" min={1} className={inputCls} required /></Field>
                <Field label="Site"><input name="site" className={inputCls} placeholder="JKT-001" required /></Field>
              </ActionForm>
            )}

            {order.status === "BOQ_CREATED" && can(user.role, "orders:proposal") && (
              <ActionForm action={createProposal} submitLabel="Create premium proposal" hidden={{ orderId: order.id }}>
                <p className="text-sm text-slate-500">Combine new import procurement with existing local stock.</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Import qty"><input name="importQty" type="number" min={0} defaultValue={0} className={inputCls} /></Field>
                  <Field label="Local stock qty"><input name="localStockQty" type="number" min={0} defaultValue={0} className={inputCls} /></Field>
                </div>
                <Field label="Notes"><input name="notes" className={inputCls} placeholder="Optional" /></Field>
              </ActionForm>
            )}

            {order.status === "PROPOSAL_CREATED" && (
              <ActionForm action={releaseInquiry} submitLabel="Release inquiry" hidden={{ orderId: order.id }}>
                <p className="text-sm text-slate-500">Release inquiry from the clarified premium proposal.</p>
              </ActionForm>
            )}

            {order.status === "INQUIRY_RELEASED" && (
              <ActionForm action={createPo} submitLabel="Create PO in SAP" hidden={{ orderId: order.id }}>
                <p className="text-sm text-slate-500">Triggers PO creation via SAP (ME21N). Failures are tracked &amp; escalatable.</p>
              </ActionForm>
            )}

            {order.status === "PO_CREATED" && <p className="text-sm text-emerald-600">Order complete through PO creation. Track shipment in the Customs module.</p>}

            {order.status === "DRAFT" && !can(user.role, "orders:validateContract") && (
              <p className="text-sm text-slate-400">Waiting on PFA/PP or Planner to validate the contract.</p>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card title="Order details">
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">Contract</dt>
              <dd className="text-slate-900">{order.contract ? `${order.contract.code} (${order.contract.status})` : "-"}</dd>
              <dt className="text-slate-500">WBS / Network</dt>
              <dd className="text-slate-900">{order.wbs ? `${order.wbs.code} / ${order.wbs.network}` : "-"}</dd>
              <dt className="text-slate-500">RDD</dt>
              <dd className="text-slate-900">{fmtDate(order.requiredDeliveryDate)}</dd>
              <dt className="text-slate-500">Premium proposal</dt>
              <dd className="text-slate-900">
                {order.premiumProposal ? (
                  <Badge tone="green">Import {order.premiumProposal.importQty} / Local {order.premiumProposal.localStockQty}</Badge>
                ) : "-"}
              </dd>
            </dl>
          </Card>

          <Card title={`BoQ items (${order.boqItems.length})`}>
            <Table head={["SKU", "Description", "Qty", "Site"]}>
              {order.boqItems.length === 0 && <EmptyRow cols={4} />}
              {order.boqItems.map((b) => (
                <tr key={b.id}>
                  <Td className="font-medium">{b.material.sku}</Td>
                  <Td>{b.material.description}</Td>
                  <Td>{b.qty}</Td>
                  <Td>{b.site}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
      </div>

      <Card title="PO Creation Tracker" className="mt-6">
        <Table head={["PO Number", "Status", "SAP Doc", "RDD", "Note", "Action"]}>
          {order.purchaseOrders.length === 0 && <EmptyRow cols={6} />}
          {order.purchaseOrders.map((po) => (
            <tr key={po.id}>
              <Td className="font-medium">{po.poNumber}</Td>
              <Td><StatusBadge status={po.status} /></Td>
              <Td>{po.sapDocNumber ?? "-"}</Td>
              <Td>{fmtDate(po.rdd)}</Td>
              <Td className="text-rose-600">{po.escalationNote ?? "-"}</Td>
              <Td>
                {["FAILED", "ESCALATED"].includes(po.status) && (
                  <div className="flex gap-2">
                    {can(user.role, "orders:createPo") && (
                      <ActionForm action={retryPo} submitLabel="Retry" hidden={{ poId: po.id }} variant="ghost" inline />
                    )}
                    {po.status === "FAILED" && can(user.role, "orders:escalate") && (
                      <ActionForm action={escalatePo} submitLabel="Escalate" hidden={{ poId: po.id, note: "Escalated to PFM / Solution Architect" }} variant="danger" inline />
                    )}
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
