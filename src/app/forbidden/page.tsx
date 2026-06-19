import { LinkButton } from "@/components/ui";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-100 p-4 text-center">
      <div className="text-5xl font-bold text-slate-300">403</div>
      <h1 className="text-xl font-semibold text-slate-900">Access denied</h1>
      <p className="max-w-md text-sm text-slate-500">
        Your role does not have permission to view this module. Contact an administrator if you
        believe this is a mistake.
      </p>
      <LinkButton href="/dashboard">Back to dashboard</LinkButton>
    </div>
  );
}
