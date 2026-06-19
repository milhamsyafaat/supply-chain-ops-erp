"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { classNames } from "@/lib/utils";
import type { ModuleKey } from "@/lib/rbac";

export type NavItem = { href: string; label: string; mod: ModuleKey };

const ICONS: Record<ModuleKey, string> = {
  dashboard: "▦",
  orders: "①",
  customs: "②",
  inbound: "③",
  inventory: "▣",
  lastmile: "④",
  local3pp: "⑤",
  audit: "✓",
  admin: "⚙",
};

export function Sidebar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((it) => {
        const active = pathname === it.href || pathname.startsWith(it.href + "/");
        return (
          <Link
            key={it.href}
            href={it.href}
            className={classNames(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-slate-800 text-white" : "text-slate-300 hover:bg-slate-800/60 hover:text-white",
            )}
          >
            <span className="w-4 text-center text-slate-400">{ICONS[it.mod]}</span>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
