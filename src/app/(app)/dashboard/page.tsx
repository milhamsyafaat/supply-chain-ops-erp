import Link from "next/link";
import { requireUser } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { canAccess } from "@/lib/rbac";
import { PageHeader, Stat, Card, StatusBadge } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

const ORDER_STEPS = [
  "DRAFT",
  "CONTRACT_VALIDATED",
  "STOCK_CHECKED",
  "BOQ_CREATED",
  "PROPOSAL_CREATED",
  "INQUIRY_RELEASED",
  "PO_CREATED",
];

export default async function DashboardPage() {
  const user = await requireUser();

  const [
    orders,
    posPending,
    posFailed,
    shipments,
    customsInspection,
    gidrOpen,
    reconOpen,
    scrapPending,
    deliveriesInTransit,
    recentOrders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.purchaseOrder.count({ where: { status: "PENDING" } }),
    prisma.purchaseOrder.count({ where: { status: { in: ["FAILED", "ESCALATED"] } } }),
    prisma.shipment.count(),
    prisma.customsDeclaration.count({ where: { status: "INSPECTION" } }),
    prisma.gidr.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    prisma.weeklyReconciliation.count({ where: { status: "OPEN" } }),
    prisma.scrapRequest.count({ where: { status: { in: ["PENDING_PM", "PENDING_HEAD_OPS", "PENDING_BUSINESS_CONTROLLER"] } } }),
    prisma.lastMileDelivery.count({ where: { status: { in: ["ASSIGNED", "IN_TRANSIT"] } } }),
    prisma.order.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { purchaseOrders: true } }),
  ]);

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        subtitle="Operational overview across the end-to-end supply chain."
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Orders" value={orders} hint="CPO / ESTA" />
        <Stat label="POs pending" value={posPending} hint={`${posFailed} failed / escalated`} />
        <Stat label="Shipments" value={shipments} hint={`${customsInspection} in customs inspection`} />
        <Stat label="Deliveries active" value={deliveriesInTransit} hint="Last-mile in transit" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Open GIDR" value={gidrOpen} hint="Inbound discrepancies" />
        <Stat label="Recon open" value={reconOpen} hint="Weekly SAP vs WMS" />
        <Stat label="Scrap approvals" value={scrapPending} hint="Awaiting sign-off" />
        <Stat label="Customs inspection" value={customsInspection} hint="Yellow / Red lane" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card title="Recent orders — progress" className="lg:col-span-2">
          <div className="space-y-4">
            {recentOrders.length === 0 && <p className="text-sm text-slate-400">No orders yet.</p>}
            {recentOrders.map((o) => {
              const stepIdx = ORDER_STEPS.indexOf(o.status);
              const pct = o.status === "CLOSED" ? 100 : Math.round(((stepIdx + 1) / ORDER_STEPS.length) * 100);
              return (
                <Link key={o.id} href={`/orders/${o.id}`} className="block rounded-lg border border-slate-100 p-3 hover:bg-slate-50">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium text-slate-800">{o.cpoEstaNumber}</div>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {o.customer} · RDD {fmtDate(o.requiredDeliveryDate)}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-slate-800" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>

        <Card title="Quick links">
          <ul className="space-y-2 text-sm">
            {canAccess(user.role, "orders") && <li><Link className="text-sky-700 hover:underline" href="/orders">Ordering &amp; Planning →</Link></li>}
            {canAccess(user.role, "customs") && <li><Link className="text-sky-700 hover:underline" href="/customs">Customs clearance →</Link></li>}
            {canAccess(user.role, "inbound") && <li><Link className="text-sky-700 hover:underline" href="/inbound">Warehouse inbound →</Link></li>}
            {canAccess(user.role, "inventory") && <li><Link className="text-sky-700 hover:underline" href="/inventory">Inventory management →</Link></li>}
            {canAccess(user.role, "lastmile") && <li><Link className="text-sky-700 hover:underline" href="/lastmile">Last-mile distribution →</Link></li>}
            {canAccess(user.role, "local3pp") && <li><Link className="text-sky-700 hover:underline" href="/local3pp">Local 3PP →</Link></li>}
            {canAccess(user.role, "audit") && <li><Link className="text-sky-700 hover:underline" href="/audit">Audit trail →</Link></li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
