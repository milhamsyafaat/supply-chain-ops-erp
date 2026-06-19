import { requireUser } from "@/lib/guards";
import { canAccess, ROLE_LABELS, type ModuleKey } from "@/lib/rbac";
import { Sidebar, type NavItem } from "@/components/sidebar";
import { logoutAction } from "./logout-action";

const ALL_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", mod: "dashboard" },
  { href: "/orders", label: "1 · Ordering & Planning", mod: "orders" },
  { href: "/customs", label: "2 · Customs", mod: "customs" },
  { href: "/inbound", label: "3 · WH Inbound", mod: "inbound" },
  { href: "/inventory", label: "Inventory Mgmt", mod: "inventory" },
  { href: "/lastmile", label: "4 · Last-mile", mod: "lastmile" },
  { href: "/local3pp", label: "Local 3PP", mod: "local3pp" },
  { href: "/audit", label: "Audit Trail", mod: "audit" },
  { href: "/admin", label: "Administration", mod: "admin" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const items = ALL_NAV.filter((it) => canAccess(user.role, it.mod as ModuleKey));

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-64 shrink-0 flex-col bg-slate-900">
        <div className="px-5 py-5">
          <div className="text-sm font-semibold text-white">Supply Chain Ops</div>
          <div className="text-xs text-slate-400">ERP · MVP</div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <Sidebar items={items} />
        </div>
        <div className="border-t border-slate-800 p-4">
          <div className="text-sm font-medium text-white">{user.name}</div>
          <div className="text-xs text-slate-400">{ROLE_LABELS[user.role]}</div>
          <form action={logoutAction} className="mt-3">
            <button className="w-full rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-x-hidden bg-slate-100 px-8 py-7">{children}</main>
    </div>
  );
}
