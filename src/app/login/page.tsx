import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LoginForm from "./login-form";

const DEMO_ACCOUNTS = [
  ["admin@scerp.io", "Administrator"],
  ["planner@scerp.io", "Material Planner"],
  ["solution@scerp.io", "Solution & Engineering"],
  ["epc@scerp.io", "EPC"],
  ["ldm@scerp.io", "Supply LDM"],
  ["lsp@scerp.io", "Warehouse (LSP)"],
  ["customs@scerp.io", "Customs Broker"],
  ["dsp@scerp.io", "DSP / ASP (Site)"],
];

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/dashboard");

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg md:grid-cols-2">
        <div className="hidden flex-col justify-between bg-slate-900 p-8 text-white md:flex">
          <div>
            <div className="text-lg font-semibold">Supply Chain Operations ERP</div>
            <p className="mt-3 text-sm text-slate-300">
              End-to-end orchestration across ordering &amp; planning, customs clearance,
              warehouse inbound, inventory management, and last-mile distribution.
            </p>
          </div>
          <ul className="mt-8 space-y-2 text-sm text-slate-300">
            <li>• RBAC for 8 operational roles</li>
            <li>• SAP &amp; WMS mock integration</li>
            <li>• Immutable 7-year audit trail</li>
          </ul>
        </div>
        <div className="p-8">
          <h1 className="text-xl font-semibold text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Use a demo account below — password is <code className="rounded bg-slate-100 px-1">password123</code></p>
          <LoginForm />
          <div className="mt-6">
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Demo accounts</div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {DEMO_ACCOUNTS.map(([email, label]) => (
                <div key={email} className="rounded border border-slate-200 px-2 py-1">
                  <div className="font-medium text-slate-700">{label}</div>
                  <div className="text-slate-400">{email}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
