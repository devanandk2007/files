import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  FileText,
  Table2,
  Presentation,
  ImageIcon,
  FileType2,
  Moon,
  Sun,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const NAV: { to: string; label: string; icon: LucideIcon; color?: string }[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/files", label: "All Files", icon: FileText },
];

const TOOLS: { to: string; label: string; icon: LucideIcon; tone: string }[] = [
  { to: "/tools/pdf", label: "PDF Tools", icon: FileType2, tone: "text-pdf" },
  { to: "/tools/doc", label: "New Document", icon: FileText, tone: "text-doc" },
  { to: "/tools/sheet", label: "New Spreadsheet", icon: Table2, tone: "text-sheet" },
  { to: "/tools/slides", label: "New Presentation", icon: Presentation, tone: "text-slides" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme();
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2 px-4 h-14 border-b border-border">
          <div className="size-8 rounded-md bg-primary text-primary-foreground grid place-items-center font-bold">
            L
          </div>
          <div>
            <div className="font-semibold text-sm leading-tight">LumenOffice</div>
            <div className="text-[10px] text-muted-foreground">All-in-one suite</div>
          </div>
        </div>
        <nav className="p-2 space-y-0.5">
          {NAV.map((n) => {
            const active = path === n.to || (n.to !== "/" && path.startsWith(n.to));
            return (
              <Link
                key={n.to}
                to={n.to}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
                  active ? "bg-sidebar-accent text-accent-foreground font-medium" : "hover:bg-muted",
                )}
              >
                <n.icon className="size-4" />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-4 pt-4 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
          Create new
        </div>
        <nav className="p-2 space-y-0.5">
          {TOOLS.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors"
            >
              <n.icon className={cn("size-4", n.tone)} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-3 border-t border-border space-y-2">
          <div className="rounded-lg bg-accent/40 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-accent-foreground">
              <Sparkles className="size-3.5" /> Local-only mode
            </div>
            <p className="mt-1 text-muted-foreground">
              Files are stored privately in your browser. Nothing is uploaded.
            </p>
          </div>
          <button
            onClick={toggle}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-muted transition-colors"
          >
            {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            {theme === "light" ? "Dark" : "Light"} mode
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <div className="md:hidden flex items-center justify-between px-4 h-12 border-b border-border bg-sidebar">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <div className="size-7 rounded-md bg-primary text-primary-foreground grid place-items-center text-sm font-bold">
              L
            </div>
            LumenOffice
          </Link>
          <button onClick={toggle} className="p-2 rounded-md hover:bg-muted">
            {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </button>
        </div>
        <div className="flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  );
}

export function KindIcon({ kind, className }: { kind: string; className?: string }) {
  const map: Record<string, { Icon: LucideIcon; tone: string }> = {
    pdf: { Icon: FileType2, tone: "text-pdf bg-pdf/10" },
    doc: { Icon: FileText, tone: "text-doc bg-doc/10" },
    sheet: { Icon: Table2, tone: "text-sheet bg-sheet/10" },
    slides: { Icon: Presentation, tone: "text-slides bg-slides/10" },
    image: { Icon: ImageIcon, tone: "text-image bg-image/10" },
    text: { Icon: FileText, tone: "text-muted-foreground bg-muted" },
  };
  const m = map[kind] ?? map.text;
  return (
    <div className={cn("rounded-md grid place-items-center", m.tone, className)}>
      <m.Icon className="size-1/2" />
    </div>
  );
}
