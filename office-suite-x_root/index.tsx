import { createFileRoute } from "@tanstack/react-router";
import { FileConverter } from "@/components/FileConverter";
import { FileUp } from "lucide-react";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-16 space-y-10">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 mb-2">
            <FileUp className="w-7 h-7 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">File Converter</h1>
          <p className="text-muted-foreground text-base max-w-md mx-auto">
            Convert documents, spreadsheets, data files, and images — all in your browser, no upload to any server.
          </p>
        </div>

        {/* Supported formats info */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          {[
            { label: "Documents", sub: "PDF, DOCX, TXT, MD, HTML" },
            { label: "Data", sub: "CSV, JSON, XML, XLSX" },
            { label: "Images", sub: "JPG, PNG, WebP, SVG" },
            { label: "Private", sub: "Runs 100% in browser" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border bg-card p-3 space-y-1">
              <p className="text-xs font-semibold">{item.label}</p>
              <p className="text-xs text-muted-foreground leading-snug">{item.sub}</p>
            </div>
          ))}
        </div>

        {/* File Converter */}
        <FileConverter />
      </div>
    </main>
  );
}
