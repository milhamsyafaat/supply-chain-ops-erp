import { notFound } from "next/navigation";
import { requireModule } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { can } from "@/lib/rbac";
import { PageHeader, Card, Table, Td, EmptyRow, StatusBadge, Badge, inputCls } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
import { saveCountLayer, closeCount } from "../../actions";

const LAYER_FLOW: Record<string, "FIRST_COUNT" | "RECOUNT" | "FINAL_COUNT" | null> = {
  PLANNED: "FIRST_COUNT",
  FROZEN: "FIRST_COUNT",
  FIRST_COUNT: "RECOUNT",
  RECOUNT: "FINAL_COUNT",
  FINAL_COUNT: null,
};

export default async function CountDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireModule("inventory");
  const count = await prisma.cycleCount.findUnique({
    where: { id },
    include: { warehouse: true, items: { include: { material: true } } },
  });
  if (!count) notFound();

  const nextLayer = LAYER_FLOW[count.status] ?? null;

  return (
    <div>
      <PageHeader
        title={count.reference}
        subtitle={`${count.type === "STOCK_TAKE" ? "Yearly stock take" : "Monthly cycle count"} · ${count.warehouse.name} · ${count.period}`}
        actions={
          <div className="flex items-center gap-2">
            {count.frozen && <Badge tone="red">❄ transactions frozen</Badge>}
            <StatusBadge status={count.status} />
          </div>
        }
      />

      <Card title="Count sheet" className="mb-6">
        {nextLayer && can(user.role, "inventory:count") && count.status !== "CLOSED" ? (
          <ActionForm action={saveCountLayer} submitLabel={`Save ${nextLayer.replace("_", " ").toLowerCase()}`} hidden={{ countId: count.id, layer: nextLayer }}>
            <Table head={["SKU", "Description", "System", "First", "Recount", "Final", `Enter ${nextLayer.replace("_", " ").toLowerCase()}`]}>
              {count.items.map((i) => (
                <tr key={i.id}>
                  <Td className="font-medium">{i.material.sku}</Td>
                  <Td>{i.material.description}</Td>
                  <Td>{i.systemQty}</Td>
                  <Td>{i.firstCount ?? "-"}</Td>
                  <Td>{i.recount ?? "-"}</Td>
                  <Td>{i.finalCount ?? "-"}</Td>
                  <Td><input name={`qty_${i.id}`} type="number" min={0} className={inputCls + " w-24"} defaultValue={i.systemQty} /></Td>
                </tr>
              ))}
            </Table>
          </ActionForm>
        ) : (
          <Table head={["SKU", "Description", "System", "First", "Recount", "Final", "Variance"]}>
            {count.items.length === 0 && <EmptyRow cols={7} />}
            {count.items.map((i) => {
              const final = i.finalCount ?? i.recount ?? i.firstCount;
              const variance = final === null || final === undefined ? null : final - i.systemQty;
              return (
                <tr key={i.id}>
                  <Td className="font-medium">{i.material.sku}</Td>
                  <Td>{i.material.description}</Td>
                  <Td>{i.systemQty}</Td>
                  <Td>{i.firstCount ?? "-"}</Td>
                  <Td>{i.recount ?? "-"}</Td>
                  <Td>{i.finalCount ?? "-"}</Td>
                  <Td>{variance === null ? "-" : variance === 0 ? <Badge tone="green">0</Badge> : <Badge tone="red">{variance > 0 ? `+${variance}` : variance}</Badge>}</Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {count.status === "CLOSED" ? (
        <Card title="Adjustment">
          <p className="text-sm text-slate-600">
            {count.adjustmentDoc ? `Stock adjusted. Claim letter / credit note: ${count.adjustmentDoc}` : "Closed with no adjustments."}
          </p>
        </Card>
      ) : (
        count.status === "FINAL_COUNT" && can(user.role, "inventory:approveCount") && (
          <Card title="Close & adjust">
            <p className="mb-3 text-sm text-slate-500">Apply final counts to stock, generate the adjustment document (claim letter / credit note) and unfreeze transactions.</p>
            <ActionForm action={closeCount} submitLabel="Close count & post adjustment" hidden={{ countId: count.id }} />
          </Card>
        )
      )}
    </div>
  );
}
