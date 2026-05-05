import { useNavigate } from "@tanstack/react-router";
import { Upload } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { addFromBlob, fileKindFromName } from "@/lib/storage";
import { cn } from "@/lib/utils";

const ROUTE_BY_KIND: Record<string, string> = {
  pdf: "/pdf",
  doc: "/doc",
  sheet: "/sheet",
  slides: "/slides",
  image: "/image",
  text: "/doc",
};

export function FileDropzone({ compact = false }: { compact?: boolean }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (!list.length) return;
      let firstStored: Awaited<ReturnType<typeof addFromBlob>> | null = null;
      for (const f of list) {
        const kind = fileKindFromName(f.name, f.type);
        const stored = await addFromBlob(f.name, f, kind);
        firstStored ??= stored;
      }
      if (firstStored) {
        const base = ROUTE_BY_KIND[firstStored.kind] ?? "/doc";
        navigate({ to: `${base}/$id`, params: { id: firstStored.id } });
      }
    },
    [navigate],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files) void handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={cn(
        "group cursor-pointer rounded-xl border-2 border-dashed transition-all",
        compact ? "p-6" : "p-10",
        over
          ? "border-primary bg-accent/40"
          : "border-border hover:border-primary/60 hover:bg-accent/20 bg-card",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.rtf,.md,.jpg,.jpeg,.png,.gif,.webp,.svg"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
      <div className="flex flex-col items-center text-center gap-2">
        <div className="size-12 rounded-full bg-primary/10 text-primary grid place-items-center">
          <Upload className="size-6" />
        </div>
        <div className="font-semibold">Drop files to open</div>
        <div className="text-sm text-muted-foreground max-w-sm">
          PDF, Word, Excel, PowerPoint, images, text. Files stay private in your browser.
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary-hover text-sm font-medium"
        >
          <Upload className="size-4" /> Choose files
        </button>
      </div>
    </div>
  );
}
