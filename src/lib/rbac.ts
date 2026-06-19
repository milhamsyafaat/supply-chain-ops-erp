import type { Role } from "@/generated/prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  MATERIAL_PLANNER: "Material Planner (MP/Sales)",
  PFA_PP: "PFA / PP",
  SOLUTION_ENGINEER: "Solution & Engineering",
  EPC: "EPC",
  SUPPLY_LDM: "Supply LDM",
  WAREHOUSE_LSP: "Warehouse Provider (LSP)",
  CUSTOMS_BROKER: "Customs Broker / SAN Build",
  DSP_ASP: "DSP / ASP (Site)",
};

// Module-level access for navigation/visibility.
export type ModuleKey =
  | "dashboard"
  | "orders"
  | "customs"
  | "inbound"
  | "inventory"
  | "lastmile"
  | "local3pp"
  | "audit"
  | "admin";

export const MODULE_ACCESS: Record<ModuleKey, Role[] | "ALL"> = {
  dashboard: "ALL",
  orders: ["ADMIN", "MATERIAL_PLANNER", "PFA_PP", "SOLUTION_ENGINEER", "EPC", "SUPPLY_LDM"],
  customs: ["ADMIN", "CUSTOMS_BROKER", "SUPPLY_LDM"],
  inbound: ["ADMIN", "WAREHOUSE_LSP", "SUPPLY_LDM"],
  inventory: ["ADMIN", "WAREHOUSE_LSP", "SUPPLY_LDM", "MATERIAL_PLANNER"],
  lastmile: ["ADMIN", "EPC", "SUPPLY_LDM", "DSP_ASP", "WAREHOUSE_LSP"],
  local3pp: ["ADMIN", "SUPPLY_LDM", "EPC"],
  audit: ["ADMIN", "SUPPLY_LDM"],
  admin: ["ADMIN"],
};

export function canAccess(role: Role, mod: ModuleKey): boolean {
  const allowed = MODULE_ACCESS[mod];
  if (allowed === "ALL") return true;
  return allowed.includes(role);
}

// Fine-grained action permissions. Key = "module:action".
const ACTION_ACCESS: Record<string, Role[]> = {
  // Phase 1
  "orders:create": ["ADMIN", "MATERIAL_PLANNER", "EPC"],
  "orders:validateContract": ["ADMIN", "PFA_PP", "MATERIAL_PLANNER"],
  "orders:stockCheck": ["ADMIN", "MATERIAL_PLANNER", "SUPPLY_LDM"],
  "orders:boq": ["ADMIN", "SOLUTION_ENGINEER"],
  "orders:proposal": ["ADMIN", "SOLUTION_ENGINEER"],
  "orders:releaseInquiry": ["ADMIN", "EPC"],
  "orders:createPo": ["ADMIN", "EPC"],
  "orders:escalate": ["ADMIN", "EPC", "MATERIAL_PLANNER", "SUPPLY_LDM"],
  // Phase 2
  "customs:preAlert": ["ADMIN", "SUPPLY_LDM", "CUSTOMS_BROKER"],
  "customs:declare": ["ADMIN", "CUSTOMS_BROKER"],
  "customs:approvePayment": ["ADMIN", "SUPPLY_LDM"],
  "customs:setLane": ["ADMIN", "CUSTOMS_BROKER"],
  "customs:release": ["ADMIN", "CUSTOMS_BROKER", "SUPPLY_LDM"],
  // Phase 3
  "inbound:tally": ["ADMIN", "WAREHOUSE_LSP"],
  "inbound:gidr": ["ADMIN", "WAREHOUSE_LSP", "SUPPLY_LDM"],
  "inbound:reviewGidr": ["ADMIN", "SUPPLY_LDM"],
  "inbound:postGr": ["ADMIN", "WAREHOUSE_LSP"],
  "inventory:recon": ["ADMIN", "SUPPLY_LDM", "WAREHOUSE_LSP"],
  "inventory:count": ["ADMIN", "WAREHOUSE_LSP"],
  "inventory:approveCount": ["ADMIN", "SUPPLY_LDM"],
  "inventory:scrapCreate": ["ADMIN", "MATERIAL_PLANNER", "SUPPLY_LDM"],
  "inventory:scrapApprovePM": ["ADMIN", "SUPPLY_LDM"],
  "inventory:scrapApproveHead": ["ADMIN"],
  "inventory:scrapApproveBC": ["ADMIN"],
  // Phase 4
  "lastmile:mr": ["ADMIN", "EPC"],
  "lastmile:approveMr": ["ADMIN", "SUPPLY_LDM"],
  "lastmile:obd": ["ADMIN", "EPC", "WAREHOUSE_LSP"],
  "lastmile:assignDriver": ["ADMIN", "SUPPLY_LDM"],
  "lastmile:updateDelivery": ["ADMIN", "DSP_ASP"],
  "lastmile:pod": ["ADMIN", "DSP_ASP"],
  // Local 3pp
  "local3pp:manage": ["ADMIN", "SUPPLY_LDM", "EPC"],
};

export function can(role: Role, action: string): boolean {
  if (role === "ADMIN") return true;
  const allowed = ACTION_ACCESS[action];
  return allowed ? allowed.includes(role) : false;
}
