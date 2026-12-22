import { AppShell } from "@/components/app-shell";

export default function FlashcardsLoading() {
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-7 w-36 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-44 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="h-9 w-full animate-pulse rounded-lg bg-muted sm:w-48" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-40 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
