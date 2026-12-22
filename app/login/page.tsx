import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

type LoginPageProps = {
  searchParams: Promise<{ mode?: string; error?: string }>;
};

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const initialMode = params.mode === "signup" ? "signup" : "login";

  return <AuthForm initialMode={initialMode} urlError={params.error} />;
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-12">
      <Link
        href="/"
        className="mb-8 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Back to Study Hub
      </Link>

      <Suspense
        fallback={
          <div className="h-[380px] w-full max-w-md animate-pulse rounded-xl border border-border bg-card" />
        }
      >
        <LoginContent searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}
