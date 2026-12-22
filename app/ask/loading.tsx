import { AppShell } from "@/components/app-shell";

export default function AskLoading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="h-14 animate-pulse rounded-xl bg-muted" />
        <div className="h-11 animate-pulse rounded-lg bg-muted" />
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
      </div>
    </AppShell>
  );
}
