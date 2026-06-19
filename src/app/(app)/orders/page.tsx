import Link from "next/link";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Table, Td, EmptyRow, StatusBadge, Card, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { createOrder } from "./actions";
import { fmtDate } from "@/lib/utils";

export default async function OrdersPage() {
  const user = await requireModule("orders");
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: { purchaseOrders: true, contract: true },
  });

  return (
    <div>
      <PageHeader title="Ordering Preparation & Planning" subtitle="Phase 1 · CPO/ESTA → VC/WBS validation → stock check → BoQ → premium proposal → PO" />

      {can(user.role, "orders:create") && (
        <Card title="Create order (CPO / ESTA)" className="mb-6">
          <ActionForm action={createOrder} submitLabel="Create order" inline>
            <Field label="CPO / ESTA number">
              <input name="cpoEstaNumber" className={inputCls} placeholder="CPO-100099" required />
            </Field>
            <Field label="Customer">
              <input name="customer" className={inputCls} placeholder="Telco Nusantara" required />
            </Field>
            <Field label="Required Delivery Date">
              <input name="rdd" type="date" className={inputCls} />
            </Field>
          </ActionForm>
        </Card>
      )}

      <Table head={["CPO / ESTA", "Customer", "Contract", "Status", "PO", "RDD", ""]}>
        {orders.length === 0 && <EmptyRow cols={7} />}
        {orders.map((o) => {
          const po = o.purchaseOrders.find((p) => p.status === "CREATED") ?? o.purchaseOrders[0];
          return (
            <tr key={o.id} className="hover:bg-slate-50">
              <Td className="font-medium text-slate-900">{o.cpoEstaNumber}</Td>
              <Td>{o.customer}</Td>
              <Td>{o.contract?.code ?? "-"}</Td>
              <Td><StatusBadge status={o.status} /></Td>
              <Td>{po ? <StatusBadge status={po.status} /> : "-"}</Td>
              <Td>{fmtDate(o.requiredDeliveryDate)}</Td>
              <Td><Link className="text-sky-700 hover:underline" href={`/orders/${o.id}`}>Open →</Link></Td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
