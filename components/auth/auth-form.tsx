"use client";

import { useActionState, useState } from "react";
import { login, signup, type AuthActionState } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";

const initialState: AuthActionState = {};

type AuthFormProps = {
  initialMode?: "login" | "signup";
  urlError?: string;
};

export function AuthForm({ initialMode = "login", urlError }: AuthFormProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);

  const [loginState, loginAction, isLoginPending] = useActionState(
    login,
    initialState,
  );
  const [signupState, signupAction, isSignupPending] = useActionState(
    signup,
    initialState,
  );

  const isLogin = mode === "login";
  const state = isLogin ? loginState : signupState;
  const formAction = isLogin ? loginAction : signupAction;
  const isPending = isLogin ? isLoginPending : isSignupPending;
  const errorMessage = state.error ?? (isLogin ? urlError : undefined);

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            isLogin
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Log In
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            !isLogin
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Sign Up
        </button>
      </div>

      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {isLogin ? "Welcome back" : "Create your Study Hub account"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isLogin
            ? "Sign in to access your subjects, notes, tasks, and timer."
            : "Start keeping all your study materials in one place."}
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        {!isLogin && (
          <div className="space-y-1.5">
            <label
              htmlFor="fullName"
              className="block text-sm font-medium text-foreground"
            >
              Full name
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Alex Rivera"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-medium text-foreground"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@college.edu"
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-foreground"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={isLogin ? undefined : 6}
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder={isLogin ? "Enter your password" : "At least 6 characters"}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {errorMessage}
          </p>
        )}

        {state.success && (
          <p
            role="status"
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300"
          >
            {state.success}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending
            ? isLogin
              ? "Logging in..."
              : "Creating account..."
            : isLogin
              ? "Log In"
              : "Sign Up"}
        </Button>
      </form>
    </div>
  );
}
