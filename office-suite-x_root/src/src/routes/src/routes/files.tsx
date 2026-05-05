import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { listFiles, deleteFile, type StoredFile, formatBytes, timeAgo } from "@/lib/storage";
import { KindIcon } from "@/components/AppShell";
import { FileDropzone } from "@/components/FileDropzone";
import { Trash2, Search } from "lucide-react";

export const Route = createFileRoute("/files")({ component: FilesPage });

const ROUTE_BY_KIND: Record<string, string> = {
  pdf: "/pdf", doc: "/doc", sheet: "/sheet", slides: "/slides", image: "/image", text: "/doc",
};

function FilesPage() {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const navigate = useNavigate();

  const refresh = () => void listFiles().then(setFiles);
  useEffect(refresh, []);

  const filtered = files.filter(
    (f) => (filter === "all" || f.kind === filter) && f.name.toLowerCase().includes(q.toLowerCase()),
  );

  const tabs = [
    { id: "all", label: "All" },
    { id: "pdf", label: "PDFs" },
    { id: "doc", label: "Documents" },
    { id: "sheet", label: "Spreadsheets" },
    { id: "slides", label: "Presentations" },
    { id: "image", label: "Images" },
  ];

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold tracking-tight">All files</h1>
        <div className="relative">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search..."
            className="pl-9 pr-3 py-2 rounded-md border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring w-64"
          />
        </div>
      </div>

      <div className="flex gap-1 border-b border-border mb-4 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setFilter(t.id)}
            className={`px-3 py-2 text-sm whitespace-nowrap relative ${filter === t.id ? "text-primary font-medium after:absolute after:left-2 after:right-2 after:bottom-0 after:h-[2px] after:bg-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <FileDropzone />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {filtered.map((f) => (
            <div key={f.id} className="group relative rounded-xl border border-border bg-card p-4 hover:border-primary hover:shadow-md transition-all">
              <Link to={`${ROUTE_BY_KIND[f.kind] ?? "/doc"}/$id`} params={{ id: f.id }} className="block">
                <KindIcon kind={f.kind} className="size-14 mb-3" />
                <div className="font-medium text-sm truncate">{f.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {formatBytes(f.size)} · {timeAgo(f.updatedAt)}
                </div>
              </Link>
              <button
                onClick={async () => { await deleteFile(f.id); refresh(); }}
                className="absolute top-2 right-2 p-1.5 rounded-md bg-card/80 opacity-0 group-hover:opacity-100 hover:bg-destructive hover:text-destructive-foreground transition-all"
                aria-label="Delete"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
