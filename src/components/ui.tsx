import Link from "next/link";
import { classNames } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <div className={classNames("rounded-xl border border-slate-200 bg-white shadow-sm", className)}>
      {title && (
        <div className="border-b border-slate-100 px-5 py-3 text-sm font-semibold text-slate-700">
          {title}
        </div>
      )}
      <div className={title ? "p-5" : "p-5"}>{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  green: "bg-emerald-100 text-emerald-700",
  yellow: "bg-amber-100 text-amber-700",
  red: "bg-rose-100 text-rose-700",
  blue: "bg-sky-100 text-sky-700",
  gray: "bg-slate-100 text-slate-600",
  purple: "bg-violet-100 text-violet-700",
};

export function Badge({ tone = "gray", children }: { tone?: keyof typeof STATUS_COLORS; children: React.ReactNode }) {
  return (
    <span className={classNames("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_COLORS[tone])}>
      {children}
    </span>
  );
}

// Maps common status enum values to a tone.
export function statusTone(status: string): keyof typeof STATUS_COLORS {
  const s = status.toUpperCase();
  if (["CREATED", "RELEASED", "PAID", "SYNCED", "APPROVED", "DELIVERED", "PROCESS_END", "CLOSED", "BALANCED", "RESOLVED", "ACTIVE", "GREEN", "COMPLETED", "PGI_DONE", "EXECUTED", "FINAL_COUNT"].includes(s))
    return "green";
  if (["PENDING", "DRAFT", "OPEN", "PLANNED", "ASSIGNED", "PRE_ALERT", "REQUESTED", "FIRST_COUNT", "RECOUNT", "RECEIVED"].includes(s)) return "yellow";
  if (["FAILED", "ESCALATED", "REJECTED", "EXPIRED", "RED", "FROZEN"].includes(s)) return "red";
  if (["IN_TRANSIT", "ARRIVED", "SUBMITTED", "INSPECTION", "UNDER_REVIEW", "STOCK_CHECKED", "CONTRACT_VALIDATED", "YELLOW", "GR_POSTED", "OBD_CREATED", "PICKED"].includes(s)) return "blue";
  return "gray";
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{status.replace(/_/g, " ")}</Badge>;
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <td className={classNames("px-4 py-3 align-middle text-slate-700", className)}>{children}</td>;
}

export function EmptyRow({ cols, text = "No records" }: { cols: number; text?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-8 text-center text-sm text-slate-400">
        {text}
      </td>
    </tr>
  );
}

export function LinkButton({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "ghost" }) {
  const cls =
    variant === "primary"
      ? "bg-slate-900 text-white hover:bg-slate-700"
      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50";
  return (
    <Link href={href} className={classNames("inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium", cls)}>
      {children}
    </Link>
  );
}

export function SubmitButton({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "danger" | "ghost" }) {
  const cls =
    variant === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-500"
      : variant === "ghost"
        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        : "bg-slate-900 text-white hover:bg-slate-700";
  return (
    <button type="submit" className={classNames("inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium", cls)}>
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";
