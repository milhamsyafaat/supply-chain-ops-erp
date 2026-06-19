import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

function ref(prefix: string, i: number) {
  return `${prefix}-${String(i).padStart(4, "0")}`;
}

async function main() {
  console.log("Seeding...");

  // wipe (order matters due to FKs)
  await prisma.auditLog.deleteMany();
  await prisma.pod.deleteMany();
  await prisma.lastMileDelivery.deleteMany();
  await prisma.outboundDelivery.deleteMany();
  await prisma.materialRequestItem.deleteMany();
  await prisma.materialRequest.deleteMany();
  await prisma.scrapApproval.deleteMany();
  await prisma.scrapItem.deleteMany();
  await prisma.scrapRequest.deleteMany();
  await prisma.countSheetItem.deleteMany();
  await prisma.cycleCount.deleteMany();
  await prisma.reconItem.deleteMany();
  await prisma.weeklyReconciliation.deleteMany();
  await prisma.goodsReceipt.deleteMany();
  await prisma.gidr.deleteMany();
  await prisma.tallyItem.deleteMany();
  await prisma.tallySheet.deleteMany();
  await prisma.customsDeclaration.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.purchaseOrder.deleteMany();
  await prisma.premiumProposal.deleteMany();
  await prisma.boqItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.wbs.deleteMany();
  await prisma.valueContract.deleteMany();
  await prisma.localPo.deleteMany();
  await prisma.stockItem.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.material.deleteMany();
  await prisma.user.deleteMany();

  const pw = await bcrypt.hash("password123", 10);

  const users = await Promise.all(
    (
      [
        ["admin@scerp.io", "Avery Admin", "ADMIN"],
        ["planner@scerp.io", "Priya Planner", "MATERIAL_PLANNER"],
        ["pfa@scerp.io", "Pat PFA", "PFA_PP"],
        ["solution@scerp.io", "Sol Engineer", "SOLUTION_ENGINEER"],
        ["epc@scerp.io", "Eli EPC", "EPC"],
        ["ldm@scerp.io", "Dana LDM", "SUPPLY_LDM"],
        ["lsp@scerp.io", "Leo LSP", "WAREHOUSE_LSP"],
        ["customs@scerp.io", "Cora Customs", "CUSTOMS_BROKER"],
        ["dsp@scerp.io", "Drew DSP", "DSP_ASP"],
      ] as const
    ).map(([email, name, role]) =>
      prisma.user.create({ data: { email, name, role, passwordHash: pw } }),
    ),
  );
  const byRole = (r: string) => users.find((u) => u.role === r)!;

  // Materials
  const mats = await Promise.all(
    [
      ["RBS-6601", "Radio Base Station 6601", "PCS"],
      ["RRU-4415", "Remote Radio Unit 4415", "PCS"],
      ["ANT-65DEG", "Antenna 65deg Dual-band", "PCS"],
      ["CAB-PWR-50", "Power Cable 50m", "ROLL"],
      ["BBU-6630", "Baseband Unit 6630", "PCS"],
      ["MW-LINK-10", "Microwave Link 10Gbps", "PCS"],
    ].map(([sku, description, uom]) =>
      prisma.material.create({ data: { sku, description, uom } }),
    ),
  );

  // Warehouses
  const whProject = await prisma.warehouse.create({
    data: { code: "WH-PRJ-01", name: "Jakarta Project WH", type: "PROJECT" },
  });
  const whSite = await prisma.warehouse.create({
    data: { code: "WH-SITE-01", name: "Site Forward WH", type: "SITE" },
  });

  // Stock
  for (const m of mats) {
    await prisma.stockItem.create({
      data: {
        materialId: m.id,
        warehouseId: whProject.id,
        qtyOnHand: 20 + Math.floor(Math.random() * 80),
        qtyReserved: Math.floor(Math.random() * 10),
      },
    });
  }

  // Contracts + WBS
  const vcActive = await prisma.valueContract.create({
    data: {
      code: "VC-2026-001",
      customer: "Telco Nusantara",
      startDate: new Date("2026-01-01"),
      endDate: new Date("2026-12-31"),
      status: "ACTIVE",
    },
  });
  const vcExpired = await prisma.valueContract.create({
    data: {
      code: "VC-2024-009",
      customer: "Telco Nusantara",
      startDate: new Date("2024-01-01"),
      endDate: new Date("2024-12-31"),
      status: "EXPIRED",
    },
  });
  const wbs1 = await prisma.wbs.create({
    data: { code: "WBS-NRO-1001", network: "NW-5001", contractId: vcActive.id },
  });
  await prisma.wbs.create({
    data: { code: "WBS-NRO-1002", network: "NW-5002", contractId: vcActive.id },
  });

  // Orders in various states
  const o1 = await prisma.order.create({
    data: {
      cpoEstaNumber: "CPO-100023",
      customer: "Telco Nusantara",
      status: "PO_CREATED",
      requiredDeliveryDate: new Date("2026-08-15"),
      contractId: vcActive.id,
      wbsId: wbs1.id,
      createdById: byRole("MATERIAL_PLANNER").id,
      boqItems: {
        create: [
          { materialId: mats[0].id, qty: 4, site: "JKT-001" },
          { materialId: mats[1].id, qty: 8, site: "JKT-001" },
        ],
      },
      premiumProposal: {
        create: { status: "CLARIFIED", importQty: 8, localStockQty: 4, notes: "Mix import + local stock" },
      },
      purchaseOrders: {
        create: { poNumber: ref("PO", 1), status: "CREATED", sapDocNumber: "4500012345", rdd: new Date("2026-08-15") },
      },
    },
  });

  const o2 = await prisma.order.create({
    data: {
      cpoEstaNumber: "ESTA-200077",
      customer: "Telco Nusantara",
      status: "DRAFT",
      requiredDeliveryDate: new Date("2026-09-01"),
      createdById: byRole("EPC").id,
    },
  });

  // Shipment + customs for o1
  const ship = await prisma.shipment.create({
    data: {
      reference: ref("SHP", 1),
      orderId: o1.id,
      awbBl: "AWB-077-12345678",
      forwarder: "GlobalFreight",
      mode: "AIR",
      status: "ARRIVED",
      eta: new Date("2026-07-20"),
      invoiceRef: "INV-9981",
      packingList: "PL-9981",
      declaration: {
        create: {
          type: "IMPORT",
          hsCode: "8517.62.00",
          lane: "YELLOW",
          status: "INSPECTION",
          dutyAmount: 12500,
          taxPaymentStatus: "APPROVED",
        },
      },
    },
  });

  // Tally + GR for the shipment
  const tally = await prisma.tallySheet.create({
    data: {
      reference: ref("TLY", 1),
      shipmentId: ship.id,
      warehouseId: whProject.id,
      status: "COMPLETED",
      items: {
        create: [
          { sku: "RBS-6601", description: "Radio Base Station 6601", expectedQty: 4, receivedQty: 4, serialNumber: "SN-RBS-0001", cabinetCondition: "OK" },
          { sku: "RRU-4415", description: "Remote Radio Unit 4415", expectedQty: 8, receivedQty: 7, serialNumber: "SN-RRU-0007", cabinetCondition: "Dented" },
        ],
      },
    },
  });
  await prisma.gidr.create({
    data: {
      reference: ref("GIDR", 1),
      tallySheetId: tally.id,
      description: "RRU-4415 short by 1 unit; 1 cabinet dented.",
      status: "OPEN",
    },
  });

  // Weekly reconciliation with a variance
  const recon = await prisma.weeklyReconciliation.create({
    data: {
      reference: ref("RECON", 1),
      warehouseId: whProject.id,
      weekOf: new Date("2026-06-15"),
      status: "OPEN",
      items: {
        create: [
          { materialId: mats[0].id, sapQty: 20, wmsQty: 20, variance: 0 },
          { materialId: mats[1].id, sapQty: 35, wmsQty: 33, variance: 2, note: "Missing GI suspected" },
        ],
      },
    },
  });

  // Cycle count
  await prisma.cycleCount.create({
    data: {
      reference: ref("CC", 1),
      warehouseId: whProject.id,
      type: "CYCLE_COUNT",
      period: "2026-06",
      status: "FIRST_COUNT",
      items: {
        create: [
          { materialId: mats[2].id, systemQty: 50, firstCount: 49 },
          { materialId: mats[3].id, systemQty: 12, firstCount: 12 },
        ],
      },
    },
  });

  // Scrap request awaiting PM approval
  await prisma.scrapRequest.create({
    data: {
      reference: ref("MMR", 1),
      description: "Faulty/damaged units from site returns",
      reason: "Water damage, beyond repair",
      status: "PENDING_PM",
      createdById: byRole("MATERIAL_PLANNER").id,
      items: {
        create: [{ sku: "RRU-4415", description: "Remote Radio Unit 4415", qty: 1 }],
      },
    },
  });

  // Material request -> OBD -> delivery -> POD (last mile)
  const mr = await prisma.materialRequest.create({
    data: {
      reference: ref("MR", 1),
      site: "JKT-001",
      wbsId: wbs1.id,
      status: "OBD_CREATED",
      requestedById: byRole("EPC").id,
      items: {
        create: [{ sku: "RBS-6601", description: "Radio Base Station 6601", qty: 2 }],
      },
    },
  });
  const obd = await prisma.outboundDelivery.create({
    data: {
      reference: ref("OBD", 1),
      requestId: mr.id,
      warehouseId: whProject.id,
      status: "IN_TRANSIT",
      sapDocNumber: "8000045612",
      delivery: {
        create: {
          reference: ref("DLV", 1),
          driverId: byRole("DSP_ASP").id,
          siteLocation: "Tower JKT-001, Jakarta Selatan",
          deliveryNoteNumber: "DN-0001",
          status: "IN_TRANSIT",
        },
      },
    },
  });
  void obd;

  // Local 3PP
  await prisma.localPo.createMany({
    data: [
      { poNumber: "LPO-3001", vendor: "PT Logistik Lokal", status: "GR_POSTED", grPosted: true, irPosted: false, amount: 45000 },
      { poNumber: "LPO-3002", vendor: "PT Trans Jaya", status: "BALANCED", grPosted: true, irPosted: true, balanced: true, amount: 22000 },
    ],
  });

  void [o2, vcExpired, whSite, recon];
  console.log("Seed complete. Login with any *@scerp.io / password123");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
