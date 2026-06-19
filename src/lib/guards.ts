import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { can, canAccess, type ModuleKey } from "@/lib/rbac";

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireModule(mod: ModuleKey): Promise<SessionUser> {
  const user = await requireUser();
  if (!canAccess(user.role, mod)) redirect("/forbidden");
  return user;
}

// For server actions: throws (caught by the action) instead of redirecting.
export async function requireAction(action: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated");
  if (!can(user.role, action)) {
    throw new Error(`Forbidden: your role is not allowed to perform "${action}"`);
  }
  return user;
}
