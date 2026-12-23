"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Command } from "cmdk";
import { CalendarCheck, ChartNoAxesColumn, Check, Library, RefreshCw, Settings, Shapes, Timer } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Difficulty } from "@/components/shared/difficulty";
import { api, errorText, plural } from "@/lib/client";
import { LogSolveDialog, type LogTarget } from "./log-solve";

interface Commands {
  /** Open the finder, to log or look up any problem */
  openFinder: () => void;
  /** Open the "log a solve" form for one problem */
  logSolve: (target: LogTarget) => void;
}
const Context = createContext<Commands>({ openFinder: () => {}, logSolve: () => {} });
export const useCommands = () => useContext(Context);

interface Result extends LogTarget {
  id: number;
  difficulty: number;
  paidOnly: boolean;
  tracked: boolean;
}

const PAGES = [
  { href: "/today", label: "Today", icon: CalendarCheck },
  { href: "/library", label: "Library", icon: Library },
  { href: "/patterns", label: "Patterns", icon: Shapes },
  { href: "/patterns/spot", label: "Spot the pattern", icon: Shapes },
  { href: "/progress", label: "Progress", icon: ChartNoAxesColumn },
  { href: "/mock", label: "Mock interview", icon: Timer },
  { href: "/settings", label: "Settings", icon: Settings },
];

export async function runSync(refresh: () => void) {
  try {
    const { imported, mayHaveMissed } = await api<{ imported: number; mayHaveMissed: boolean }>("/api/sync", { method: "POST" });
    if (mayHaveMissed) toast.warning("LeetCode only shows your last 20 solves, so some older ones may be missing. Log them by hand.");
    toast.success(imported ? `${plural(imported, "solve")} added from LeetCode` : "Already up to date with LeetCode");
    refresh();
  } catch (error) {
    toast.error(errorText(error));
  }
}

export function CommandProvider({ children }: { children: React.ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; results: Result[]; error?: string } | null>(null);
  const [target, setTarget] = useState<LogTarget | null>(null);
  const q = text.trim();

  const openFinder = useCallback(() => {
    setText("");
    setOpen(true);
  }, []);
  const value = useMemo(() => ({ openFinder, logSolve: setTarget }), [openFinder]);

  useEffect(() => {
    if (status !== "authenticated") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setText("");
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status]);

  useEffect(() => {
    if (!open || !q) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const { results } = await api<{ results: Result[] }>(`/api/problems/search?q=${encodeURIComponent(q)}`);
        if (live) setFound({ q, results });
      } catch (error) {
        if (live) setFound({ q, results: [], error: errorText(error) });
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, open]);

  const go = (action: () => void) => {
    setOpen(false);
    action();
  };
  const row = "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 data-[selected=true]:bg-accent";
  const pages = PAGES.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()));
  const waiting = q !== "" && found?.q !== q;

  return (
    <Context.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Find a problem or page" hideTitle className="overflow-hidden p-0 sm:p-0">
          <Command shouldFilter={false} label="Find a problem or page">
            <Command.Input
              value={text}
              onValueChange={setText}
              placeholder="Problem name or number, or a page"
              className="h-14 w-full border-b bg-transparent px-5 text-base outline-none placeholder:text-muted-foreground"
            />
            <Command.List className="max-h-[60vh] overflow-y-auto p-2 sm:max-h-96">
              {(found?.results.length ?? 0) > 0 && q !== "" && (
                <Command.Group heading="Problems" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-muted-foreground">
                  {found!.results.map((r) => (
                    <Command.Item
                      key={r.slug}
                      value={r.slug}
                      className={row}
                      onSelect={() => go(() => (r.tracked ? router.push(`/library/${r.slug}`) : setTarget({ slug: r.slug, title: r.title })))}
                    >
                      <span className="w-10 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{r.id}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                      {r.tracked ? (
                        <span className="inline-flex items-center gap-1 text-sm text-solid">
                          <Check className="size-4" /> In library
                        </span>
                      ) : (
                        <Difficulty level={r.difficulty} />
                      )}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
              {waiting && <p className="px-3 py-3 text-sm text-muted-foreground" role="status">Searching LeetCode</p>}
              {!waiting && q !== "" && found?.results.length === 0 && pages.length === 0 && (
                <p className="px-3 py-3 text-sm text-muted-foreground">{found.error ?? `No LeetCode problem matches "${q}". Try its number.`}</p>
              )}
              {pages.length > 0 && (
                <Command.Group heading="Go to" className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-muted-foreground">
                  {pages.map(({ href, label, icon: Icon }) => (
                    <Command.Item key={href} value={href} className={row} onSelect={() => go(() => router.push(href))}>
                      <Icon className="size-4 text-muted-foreground" /> {label}
                    </Command.Item>
                  ))}
                  {q === "" && (
                    <Command.Item value="sync" className={row} onSelect={() => go(() => void runSync(router.refresh))}>
                      <RefreshCw className="size-4 text-muted-foreground" /> Sync with LeetCode now
                    </Command.Item>
                  )}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
      <LogSolveDialog target={target} onClose={() => setTarget(null)} />
    </Context.Provider>
  );
}
