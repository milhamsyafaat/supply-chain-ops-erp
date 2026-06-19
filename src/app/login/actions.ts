"use server";

import { redirect } from "next/navigation";
import { authenticate } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function loginAction(_prev: string | undefined, formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return "Email and password are required.";

  const user = await authenticate(email, password);
  if (!user) return "Invalid email or password.";

  await logAudit(user, { action: "LOGIN", entityType: "User", entityId: user.id });
  redirect("/dashboard");
}
