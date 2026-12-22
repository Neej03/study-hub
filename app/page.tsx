import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-6 py-16 text-center">
      <p className="mb-3 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
        Built for college focus
      </p>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
        All your subjects, notes, tasks, and focus timer in one place.
      </h1>
      <p className="mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
        Study Hub keeps your coursework organized so you spend less time
        switching tabs and more time actually studying.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/login?mode=signup">Get Started</Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/login">Log In</Link>
        </Button>
      </div>

      <section className="mt-16 grid w-full gap-4 text-left sm:grid-cols-3">
        {[
          {
            title: "Organize by Subject",
            body: "Group every lecture note, assignment, and study session under its class.",
          },
          {
            title: "Track Tasks",
            body: "See what is due next and check off assignments as you finish them.",
          },
          {
            title: "Focus with Pomodoro",
            body: "Run timed study sessions and watch your weekly progress grow.",
          },
        ].map((feature) => (
          <div
            key={feature.title}
            className="rounded-xl border border-border bg-card p-5"
          >
            <h2 className="font-medium text-foreground">{feature.title}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {feature.body}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
