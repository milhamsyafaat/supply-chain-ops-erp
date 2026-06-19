import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Field, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import {
  approveMr,
  createObd,
  assignDriver,
  updateDeliveryStatus,
  uploadPod,
} from "../actions";

export default async function MrDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("lastmile");
  const mr = await prisma.materialRequest.findUnique({
    where: { id },
    include: {
      wbs: true,
      items: true,
      obd: { include: { warehouse: true, delivery: { include: { driver: true, pod: true } } } },
    },
  });
  if (!mr) notFound();

  const [warehouses, drivers] = await Promise.all([
    prisma.warehouse.findMany({ orderBy: { code: "asc" } }),
    prisma.user.findMany({ where: { role: "DSP_ASP" }, orderBy: { name: "asc" } }),
  ]);

  const obd = mr.obd;
  const delivery = obd?.delivery;

  return (
    <div>
      <PageHeader
        title={mr.reference}
        subtitle={`Site ${mr.site}${mr.wbs ? ` · WBS ${mr.wbs.code}` : ""}`}
        actions={<StatusBadge status={mr.status} />}
      />

      <Card title="Requested items" className="mb-6">
        <Table head={["SKU", "Description", "Qty"]}>
          {mr.items.length === 0 && <EmptyRow cols={3} />}
          {mr.items.map((i) => (
            <tr key={i.id}>
              <Td className="font-medium">{i.sku}</Td>
              <Td>{i.description}</Td>
              <Td>{i.qty}</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Fulfilment workflow">
          <div className="space-y-5">
            {mr.status === "DRAFT" && (
              can(user.role, "lastmile:approveMr") ? (
                <ActionForm action={approveMr} submitLabel="Approve MR" hidden={{ mrId: mr.id }} />
              ) : <p className="text-sm text-slate-400">Awaiting Supply LDM approval.</p>
            )}

            {mr.status === "APPROVED" && can(user.role, "lastmile:obd") && (
              <ActionForm action={createObd} submitLabel="Create OBD & post PGI" hidden={{ mrId: mr.id }}>
                <p className="text-sm text-slate-500">Creates OBD and posts goods issue (VL02N), deducting warehouse stock.</p>
                <Field label="From warehouse">
                  <select name="warehouseId" className={inputCls} required>
                    <option value="">Select…</option>
                    {warehouses.map((w) => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
                  </select>
                </Field>
              </ActionForm>
            )}

            {obd && !delivery && can(user.role, "lastmile:assignDriver") && (
              <ActionForm action={assignDriver} submitLabel="Assign driver (DSP)" hidden={{ obdId: obd.id }}>
                <p className="text-sm text-slate-500">Assign DSP, set site location, auto-generate delivery note.</p>
                <Field label="Driver (DSP)">
                  <select name="driverId" className={inputCls} required>
                    <option value="">Select…</option>
                    {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </Field>
                <Field label="Site location"><input name="siteLocation" className={inputCls} placeholder="Tower JKT-001" required /></Field>
              </ActionForm>
            )}

            {delivery && delivery.status === "ASSIGNED" && can(user.role, "lastmile:updateDelivery") && (
              <ActionForm action={updateDeliveryStatus} submitLabel="Start transit" hidden={{ deliveryId: delivery.id, status: "IN_TRANSIT" }} variant="ghost" />
            )}

            {delivery && ["ASSIGNED", "IN_TRANSIT"].includes(delivery.status) && !delivery.pod && can(user.role, "lastmile:pod") && (
              <ActionForm action={uploadPod} submitLabel="Upload POD (complete)" hidden={{ deliveryId: delivery.id }}>
                <p className="text-sm text-slate-500">Capture proof of delivery — photo + signature. Completes the process.</p>
                <Field label="Received by"><input name="receivedBy" className={inputCls} placeholder="Site engineer name" required /></Field>
                <Field label="Photo URL (optional)"><input name="photoUrl" className={inputCls} placeholder="https://…" /></Field>
                <Field label="Signature (typed)"><input name="signature" className={inputCls} /></Field>
              </ActionForm>
            )}

            {delivery?.pod && <p className="text-sm text-emerald-600">Process End — delivered &amp; POD captured.</p>}
          </div>
        </Card>

        <Card title="Delivery details">
          {obd ? (
            <dl className="grid grid-cols-2 gap-y-2 text-sm">
              <dt className="text-slate-500">OBD</dt><dd>{obd.reference} ({obd.sapDocNumber})</dd>
              <dt className="text-slate-500">From WH</dt><dd>{obd.warehouse.code}</dd>
              <dt className="text-slate-500">OBD status</dt><dd><StatusBadge status={obd.status} /></dd>
              {delivery && (
                <>
                  <dt className="text-slate-500">Delivery note</dt><dd>{delivery.deliveryNoteNumber}</dd>
                  <dt className="text-slate-500">Driver</dt><dd>{delivery.driver?.name ?? "-"}</dd>
                  <dt className="text-slate-500">Site</dt><dd>{delivery.siteLocation}</dd>
                  <dt className="text-slate-500">Status</dt><dd><StatusBadge status={delivery.status} /></dd>
                </>
              )}
              {delivery?.pod && (
                <>
                  <dt className="text-slate-500">POD received by</dt><dd>{delivery.pod.receivedBy}</dd>
                  <dt className="text-slate-500">Signature</dt><dd>{delivery.pod.signature}</dd>
                </>
              )}
            </dl>
          ) : (
            <p className="text-sm text-slate-400">No OBD yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
