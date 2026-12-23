"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { CalendarCheck, ChartNoAxesColumn, Library, LogOut, Plus, Settings, Shapes, SunMoon, Timer } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCommands } from "./command";

const ITEMS = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/library", label: "Library", icon: Library },
  { href: "/patterns", label: "Patterns", icon: Shapes },
  { href: "/progress", label: "Progress", icon: ChartNoAxesColumn },
  { href: "/mock", label: "Mock", icon: Timer },
];

export function Navigation() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { openFinder } = useCommands();
  const signedIn = status === "authenticated";
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Reviewing should be the only thing on screen.
  if (pathname === "/review") return null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-6 px-4 sm:px-6">
          <Link href={signedIn ? "/today" : "/"} className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight whitespace-nowrap">
            <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-[#111111] text-xs font-bold text-white ring-1 ring-white/20">LC</span>
            LeetCode Tracker
          </Link>
          {signedIn && (
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {ITEMS.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={cn("rounded-lg px-3 py-2 text-sm font-medium", isActive(href) ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
          <div className="ml-auto flex items-center gap-2">
            {signedIn ? (
              <>
                <Button size="sm" variant="outline" className="h-9" onClick={openFinder} aria-keyshortcuts="Meta+K Control+K">
                  <Plus /> <span className="sm:hidden">Log</span><span className="hidden sm:inline">Log a solve</span>
                  <kbd className="hidden font-sans text-xs font-normal text-muted-foreground md:inline">⌘K</kbd>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label="Account menu" className="rounded-full">
                    <Avatar className="size-9">
                      <AvatarImage src={session.user.image ?? undefined} alt="" />
                      <AvatarFallback className="bg-foreground text-sm font-semibold text-background">
                        {(session.user.name || session.user.email || "?").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{session.user.email}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><Link href="/settings"><Settings /> Settings</Link></DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
                      <SunMoon /> {resolvedTheme === "dark" ? "Light mode" : "Dark mode"}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void signOut({ callbackUrl: "/" })}><LogOut /> Sign out</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : status === "unauthenticated" ? (
              <>
                <Button asChild variant="ghost" size="sm" className="h-9"><Link href="/login">Sign in</Link></Button>
                <Button asChild size="sm" className="max-sm:hidden"><Link href="/register">Create account</Link></Button>
              </>
            ) : (
              <span className="h-9" />
            )}
          </div>
        </div>
      </header>
      {signedIn && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
          {ITEMS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground", isActive(href) && "text-foreground")}>
              {isActive(href) && <span aria-hidden className="absolute inset-x-5 top-0 h-1 rounded-b-sm bg-brand" />}
              <Icon className="size-5" /> {label}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
