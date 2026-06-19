"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { classNames } from "@/lib/utils";

type State = { error?: string; ok?: string } | undefined;
type Action = (prev: State, formData: FormData) => Promise<State>;

function Submit({ label, variant = "primary" }: { label: string; variant?: "primary" | "danger" | "ghost" }) {
  const { pending } = useFormStatus();
  const cls =
    variant === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-500"
      : variant === "ghost"
        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        : "bg-slate-900 text-white hover:bg-slate-700";
  return (
    <button
      type="submit"
      disabled={pending}
      className={classNames("inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-60", cls)}
    >
      {pending ? "Working…" : label}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  submitLabel,
  variant = "primary",
  hidden,
  className,
  inline,
}: {
  action: Action;
  children?: React.ReactNode;
  submitLabel: string;
  variant?: "primary" | "danger" | "ghost";
  hidden?: Record<string, string>;
  className?: string;
  inline?: boolean;
}) {
  const [state, formAction] = useActionState<State, FormData>(action, undefined);
  return (
    <form action={formAction} className={classNames(inline ? "flex flex-wrap items-end gap-3" : "space-y-3", className)}>
      {hidden &&
        Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <div className={inline ? "" : ""}>
        <Submit label={submitLabel} variant={variant} />
      </div>
      {state?.error && <p className="w-full text-sm text-rose-600">{state.error}</p>}
      {state?.ok && <p className="w-full text-sm text-emerald-600">{state.ok}</p>}
    </form>
  );
}
