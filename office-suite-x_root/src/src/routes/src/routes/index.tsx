import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { KindIcon } from "@/components/AppShell";
import { listFiles, type StoredFile, formatBytes, timeAgo } from "@/lib/storage";
import { FileType2, FileText, Table2, Presentation, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/")({ component: Index });

const QUICK = [
  { to: "/tools/pdf", label: "Open PDF", desc: "Edit, annotate, merge, split", icon: FileType2, tone: "text-pdf bg-pdf/10" },
  { to: "/tools/doc", label: "New Document", desc: "Rich text, tables, export", icon: FileText, tone: "text-doc bg-doc/10" },
  { to: "/tools/sheet", label: "New Spreadsheet", desc: "Formulas, multi-sheet, charts", icon: Table2, tone: "text-sheet bg-sheet/10" },
  { to: "/tools/slides", label: "New Presentation", desc: "Slides, layouts, transitions", icon: Presentation, tone: "text-slides bg-slides/10" },
];

const ROUTE_BY_KIND: Record<string, string> = {
  pdf: "/pdf", doc: "/doc", sheet: "/sheet", slides: "/slides", image: "/image", text: "/doc",
};

function Index() {
  const [recent, setRecent] = useState<StoredFile[]>([]);
  useEffect(() => { void listFiles().then((f) => setRecent(f.slice(0, 6))); }, []);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Welcome back</h1>
        <p className="text-muted-foreground mt-1">Your private, browser-based office suite.</p>
      </div>

      <FileDropzone />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
        {QUICK.map((q) => (
          <Link key={q.to} to={q.to} className="group rounded-xl border border-border bg-card p-4 hover:border-primary hover:shadow-md transition-all">
            <div className={`size-10 rounded-lg grid place-items-center mb-3 ${q.tone}`}>
              <q.icon className="size-5" />
            </div>
            <div className="font-semibold text-sm">{q.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{q.desc}</div>
          </Link>
        ))}
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Recent files</h2>
          <Link to="/files" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
            View all <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground text-sm">
            No files yet. Upload one above to get started.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {recent.map((f) => (
              <Link key={f.id} to={`${ROUTE_BY_KIND[f.kind] ?? "/doc"}/$id`} params={{ id: f.id }}
                className="group rounded-xl border border-border bg-card p-4 hover:border-primary hover:shadow-md transition-all">
                <KindIcon kind={f.kind} className="size-12 mb-3" />
                <div className="font-medium text-sm truncate">{f.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {formatBytes(f.size)} · {timeAgo(f.updatedAt)}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
