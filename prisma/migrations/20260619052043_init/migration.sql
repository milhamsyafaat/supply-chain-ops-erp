-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'MATERIAL_PLANNER', 'PFA_PP', 'SOLUTION_ENGINEER', 'EPC', 'SUPPLY_LDM', 'WAREHOUSE_LSP', 'CUSTOMS_BROKER', 'DSP_ASP');

-- CreateEnum
CREATE TYPE "WarehouseType" AS ENUM ('PROJECT', 'SITE', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('ACTIVE', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('DRAFT', 'CONTRACT_VALIDATED', 'STOCK_CHECKED', 'BOQ_CREATED', 'PROPOSAL_CREATED', 'INQUIRY_RELEASED', 'PO_CREATED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('DRAFT', 'CLARIFIED');

-- CreateEnum
CREATE TYPE "PoStatus" AS ENUM ('PENDING', 'CREATED', 'FAILED', 'ESCALATED');

-- CreateEnum
CREATE TYPE "ShipmentMode" AS ENUM ('AIR', 'SEA');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('PRE_ALERT', 'IN_TRANSIT', 'ARRIVED', 'CLEARED', 'DELIVERED');

-- CreateEnum
CREATE TYPE "DeclarationType" AS ENUM ('IMPORT', 'EXPORT');

-- CreateEnum
CREATE TYPE "CustomsLane" AS ENUM ('GREEN', 'YELLOW', 'RED');

-- CreateEnum
CREATE TYPE "DeclarationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'INSPECTION', 'RELEASED');

-- CreateEnum
CREATE TYPE "TaxPaymentStatus" AS ENUM ('PENDING', 'REQUESTED', 'APPROVED', 'PAID');

-- CreateEnum
CREATE TYPE "TallyStatus" AS ENUM ('OPEN', 'COMPLETED', 'GR_POSTED');

-- CreateEnum
CREATE TYPE "GidrStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('PENDING', 'SYNCED', 'FAILED');

-- CreateEnum
CREATE TYPE "ReconStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateEnum
CREATE TYPE "CountType" AS ENUM ('CYCLE_COUNT', 'STOCK_TAKE');

-- CreateEnum
CREATE TYPE "CountStatus" AS ENUM ('PLANNED', 'FROZEN', 'FIRST_COUNT', 'RECOUNT', 'FINAL_COUNT', 'CLOSED');

-- CreateEnum
CREATE TYPE "ScrapStatus" AS ENUM ('DRAFT', 'PENDING_PM', 'PENDING_HEAD_OPS', 'PENDING_BUSINESS_CONTROLLER', 'APPROVED', 'REJECTED', 'EXECUTED');

-- CreateEnum
CREATE TYPE "ApprovalLevel" AS ENUM ('PM', 'HEAD_OF_OPS', 'BUSINESS_CONTROLLER');

-- CreateEnum
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MrStatus" AS ENUM ('DRAFT', 'APPROVED', 'OBD_CREATED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ObdStatus" AS ENUM ('CREATED', 'PICKED', 'PGI_DONE', 'IN_TRANSIT', 'DELIVERED');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'PROCESS_END');

-- CreateEnum
CREATE TYPE "LocalPoStatus" AS ENUM ('RECEIVED', 'CREATED', 'DELIVERED', 'GR_POSTED', 'BALANCED', 'CLOSED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "uom" TEXT NOT NULL DEFAULT 'PCS',

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Warehouse" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "WarehouseType" NOT NULL DEFAULT 'PROJECT',

    CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockItem" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "qtyOnHand" INTEGER NOT NULL DEFAULT 0,
    "qtyReserved" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StockItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ValueContract" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "customer" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "ValueContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wbs" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "contractId" TEXT NOT NULL,

    CONSTRAINT "Wbs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "cpoEstaNumber" TEXT NOT NULL,
    "customer" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'DRAFT',
    "requiredDeliveryDate" TIMESTAMP(3),
    "contractId" TEXT,
    "wbsId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoqItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "site" TEXT NOT NULL,

    CONSTRAINT "BoqItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PremiumProposal" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'DRAFT',
    "importQty" INTEGER NOT NULL DEFAULT 0,
    "localStockQty" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PremiumProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "PoStatus" NOT NULL DEFAULT 'PENDING',
    "sapDocNumber" TEXT,
    "rdd" TIMESTAMP(3),
    "escalationNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "orderId" TEXT,
    "awbBl" TEXT,
    "forwarder" TEXT,
    "mode" "ShipmentMode" NOT NULL DEFAULT 'AIR',
    "status" "ShipmentStatus" NOT NULL DEFAULT 'PRE_ALERT',
    "eta" TIMESTAMP(3),
    "invoiceRef" TEXT,
    "packingList" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomsDeclaration" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "type" "DeclarationType" NOT NULL DEFAULT 'IMPORT',
    "hsCode" TEXT,
    "lane" "CustomsLane",
    "status" "DeclarationStatus" NOT NULL DEFAULT 'DRAFT',
    "dutyAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxPaymentStatus" "TaxPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomsDeclaration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TallySheet" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "shipmentId" TEXT,
    "warehouseId" TEXT NOT NULL,
    "status" "TallyStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TallySheet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TallyItem" (
    "id" TEXT NOT NULL,
    "tallySheetId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "expectedQty" INTEGER NOT NULL,
    "receivedQty" INTEGER NOT NULL,
    "serialNumber" TEXT,
    "cabinetCondition" TEXT DEFAULT 'OK',

    CONSTRAINT "TallyItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gidr" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "tallySheetId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "GidrStatus" NOT NULL DEFAULT 'OPEN',
    "reviewedById" TEXT,
    "resolution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Gidr_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceipt" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "tallySheetId" TEXT NOT NULL,
    "sapDocNumber" TEXT,
    "wmsDocNumber" TEXT,
    "sapSync" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "wmsSync" "SyncStatus" NOT NULL DEFAULT 'PENDING',
    "postedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyReconciliation" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "weekOf" TIMESTAMP(3) NOT NULL,
    "status" "ReconStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyReconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconItem" (
    "id" TEXT NOT NULL,
    "reconId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "sapQty" INTEGER NOT NULL,
    "wmsQty" INTEGER NOT NULL,
    "variance" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "ReconItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CycleCount" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "type" "CountType" NOT NULL DEFAULT 'CYCLE_COUNT',
    "period" TEXT NOT NULL,
    "status" "CountStatus" NOT NULL DEFAULT 'PLANNED',
    "frozen" BOOLEAN NOT NULL DEFAULT false,
    "adjustmentDoc" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CycleCount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountSheetItem" (
    "id" TEXT NOT NULL,
    "countId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "systemQty" INTEGER NOT NULL,
    "firstCount" INTEGER,
    "recount" INTEGER,
    "finalCount" INTEGER,

    CONSTRAINT "CountSheetItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reason" TEXT,
    "status" "ScrapStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScrapRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapItem" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "ScrapItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScrapApproval" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "level" "ApprovalLevel" NOT NULL,
    "approverId" TEXT NOT NULL,
    "decision" "ApprovalDecision" NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ScrapApproval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialRequest" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "site" TEXT NOT NULL,
    "wbsId" TEXT,
    "status" "MrStatus" NOT NULL DEFAULT 'DRAFT',
    "requestedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MaterialRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialRequestItem" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "MaterialRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboundDelivery" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "status" "ObdStatus" NOT NULL DEFAULT 'CREATED',
    "sapDocNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutboundDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LastMileDelivery" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "obdId" TEXT NOT NULL,
    "driverId" TEXT,
    "siteLocation" TEXT NOT NULL,
    "deliveryNoteNumber" TEXT,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'ASSIGNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LastMileDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pod" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "photoUrl" TEXT,
    "signature" TEXT,
    "receivedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalPo" (
    "id" TEXT NOT NULL,
    "poNumber" TEXT NOT NULL,
    "vendor" TEXT NOT NULL,
    "status" "LocalPoStatus" NOT NULL DEFAULT 'RECEIVED',
    "grPosted" BOOLEAN NOT NULL DEFAULT false,
    "irPosted" BOOLEAN NOT NULL DEFAULT false,
    "balanced" BOOLEAN NOT NULL DEFAULT false,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocalPo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "actorEmail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Material_sku_key" ON "Material"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "Warehouse_code_key" ON "Warehouse"("code");

-- CreateIndex
CREATE UNIQUE INDEX "StockItem_materialId_warehouseId_key" ON "StockItem"("materialId", "warehouseId");

-- CreateIndex
CREATE UNIQUE INDEX "ValueContract_code_key" ON "ValueContract"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Wbs_code_key" ON "Wbs"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Order_cpoEstaNumber_key" ON "Order"("cpoEstaNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PremiumProposal_orderId_key" ON "PremiumProposal"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_poNumber_key" ON "PurchaseOrder"("poNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_reference_key" ON "Shipment"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "CustomsDeclaration_shipmentId_key" ON "CustomsDeclaration"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "TallySheet_reference_key" ON "TallySheet"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Gidr_reference_key" ON "Gidr"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Gidr_tallySheetId_key" ON "Gidr"("tallySheetId");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_reference_key" ON "GoodsReceipt"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_tallySheetId_key" ON "GoodsReceipt"("tallySheetId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyReconciliation_reference_key" ON "WeeklyReconciliation"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "CycleCount_reference_key" ON "CycleCount"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "ScrapRequest_reference_key" ON "ScrapRequest"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "MaterialRequest_reference_key" ON "MaterialRequest"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "OutboundDelivery_reference_key" ON "OutboundDelivery"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "OutboundDelivery_requestId_key" ON "OutboundDelivery"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "LastMileDelivery_reference_key" ON "LastMileDelivery"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "LastMileDelivery_obdId_key" ON "LastMileDelivery"("obdId");

-- CreateIndex
CREATE UNIQUE INDEX "Pod_deliveryId_key" ON "Pod"("deliveryId");

-- CreateIndex
CREATE UNIQUE INDEX "LocalPo_poNumber_key" ON "LocalPo"("poNumber");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockItem" ADD CONSTRAINT "StockItem_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wbs" ADD CONSTRAINT "Wbs_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "ValueContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "ValueContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_wbsId_fkey" FOREIGN KEY ("wbsId") REFERENCES "Wbs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoqItem" ADD CONSTRAINT "BoqItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoqItem" ADD CONSTRAINT "BoqItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PremiumProposal" ADD CONSTRAINT "PremiumProposal_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomsDeclaration" ADD CONSTRAINT "CustomsDeclaration_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TallySheet" ADD CONSTRAINT "TallySheet_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TallySheet" ADD CONSTRAINT "TallySheet_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TallyItem" ADD CONSTRAINT "TallyItem_tallySheetId_fkey" FOREIGN KEY ("tallySheetId") REFERENCES "TallySheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Gidr" ADD CONSTRAINT "Gidr_tallySheetId_fkey" FOREIGN KEY ("tallySheetId") REFERENCES "TallySheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_tallySheetId_fkey" FOREIGN KEY ("tallySheetId") REFERENCES "TallySheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyReconciliation" ADD CONSTRAINT "WeeklyReconciliation_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconItem" ADD CONSTRAINT "ReconItem_reconId_fkey" FOREIGN KEY ("reconId") REFERENCES "WeeklyReconciliation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconItem" ADD CONSTRAINT "ReconItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CycleCount" ADD CONSTRAINT "CycleCount_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CountSheetItem" ADD CONSTRAINT "CountSheetItem_countId_fkey" FOREIGN KEY ("countId") REFERENCES "CycleCount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CountSheetItem" ADD CONSTRAINT "CountSheetItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScrapItem" ADD CONSTRAINT "ScrapItem_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ScrapRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScrapApproval" ADD CONSTRAINT "ScrapApproval_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ScrapRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScrapApproval" ADD CONSTRAINT "ScrapApproval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_wbsId_fkey" FOREIGN KEY ("wbsId") REFERENCES "Wbs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialRequestItem" ADD CONSTRAINT "MaterialRequestItem_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MaterialRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundDelivery" ADD CONSTRAINT "OutboundDelivery_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MaterialRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutboundDelivery" ADD CONSTRAINT "OutboundDelivery_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LastMileDelivery" ADD CONSTRAINT "LastMileDelivery_obdId_fkey" FOREIGN KEY ("obdId") REFERENCES "OutboundDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LastMileDelivery" ADD CONSTRAINT "LastMileDelivery_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pod" ADD CONSTRAINT "Pod_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "LastMileDelivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
