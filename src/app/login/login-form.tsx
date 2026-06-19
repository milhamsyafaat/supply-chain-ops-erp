"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";
import { Field, inputCls } from "@/components/ui";

export default function LoginForm() {
  const [error, action, pending] = useActionState(loginAction, undefined);

  return (
    <form action={action} className="mt-5 space-y-4">
      <Field label="Email">
        <input name="email" type="email" defaultValue="admin@scerp.io" className={inputCls} required />
      </Field>
      <Field label="Password">
        <input name="password" type="password" defaultValue="password123" className={inputCls} required />
      </Field>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
