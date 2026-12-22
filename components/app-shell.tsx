"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { logout } from "@/app/auth/actions";
import { PageTransition } from "@/components/motion/page-transition";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, ready: true },
  { href: "/subjects", label: "Subjects", icon: BookOpen, ready: true },
  { href: "/flashcards", label: "Flashcards", icon: Layers, ready: true },
  { href: "/ask", label: "Ask Notes", icon: Sparkles, ready: true },
  { href: "/notes", label: "Notes", icon: FileText, ready: false },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, ready: false },
  { href: "/timer", label: "Timer", icon: Timer, ready: false },
] as const;

type NavLinksListProps = {
  pathname: string | null;
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
};

function NavLinksList({ pathname, variant, onNavigate }: NavLinksListProps) {
  const isActive = (href: string) =>
    pathname ? pathname === href || pathname.startsWith(`${href}/`) : false;

  const activeClass =
    variant === "desktop"
      ? "bg-sidebar-accent text-sidebar-accent-foreground"
      : "bg-muted text-foreground";
  const inactiveClass =
    variant === "desktop"
      ? "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground";
  const paddingClass = variant === "desktop" ? "py-2" : "py-2.5";

  return (
    <nav className={variant === "desktop" ? "flex-1 space-y-1" : "space-y-1"}>
      {NAV_ITEMS.map(({ href, label, icon: Icon, ready }) =>
        ready ? (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 ${paddingClass} text-sm font-medium transition-colors ${
              isActive(href) ? activeClass : inactiveClass
            }`}
          >
            <Icon className="size-4" />
            <span>{label}</span>
          </Link>
        ) : (
          <div
            key={href}
            className={`flex items-center justify-between rounded-lg px-3 ${paddingClass} text-sm text-muted-foreground/60`}
          >
            <span className="flex items-center gap-3">
              <Icon className="size-4" />
              {label}
            </span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide">
              Soon
            </span>
          </div>
        ),
      )}
    </nav>
  );
}

function ActiveNavLinks({
  variant,
  onNavigate,
}: {
  variant: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <NavLinksList
      pathname={pathname}
      variant={variant}
      onNavigate={onNavigate}
    />
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background md:flex">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
        <Link
          href="/dashboard"
          className="text-base font-semibold tracking-tight text-foreground"
        >
          Study Hub
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle compact />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </header>

      {/* Mobile slide-down menu */}
      {menuOpen && (
        <div className="fixed inset-x-0 top-14 z-20 border-b border-border bg-background p-4 shadow-md md:hidden">
          <Suspense
            fallback={<NavLinksList pathname={null} variant="mobile" />}
          >
            <ActiveNavLinks
              variant="mobile"
              onNavigate={() => setMenuOpen(false)}
            />
          </Suspense>

          <form action={logout} className="mt-4 border-t border-border pt-4">
            <Button
              type="submit"
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <LogOut className="size-4" />
              Log Out
            </Button>
          </form>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-sidebar md:p-4">
        <Link
          href="/dashboard"
          className="mb-6 flex items-center gap-2 px-2 py-1 text-lg font-semibold tracking-tight text-sidebar-foreground"
        >
          Study Hub
        </Link>

        <Suspense
          fallback={<NavLinksList pathname={null} variant="desktop" />}
        >
          <ActiveNavLinks variant="desktop" />
        </Suspense>

        <div className="mt-4 space-y-1 border-t border-sidebar-border pt-4">
          <ThemeToggle />
          <form action={logout}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
            >
              <LogOut className="size-4" />
              Log Out
            </Button>
          </form>
        </div>
      </aside>

      {/* Main page content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 md:py-10">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
