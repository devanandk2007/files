import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { addFromBlob, type FileKind } from "@/lib/storage";

export const Route = createFileRoute("/tools/$kind")({ component: ToolsCreate });

const ROUTE_BY_KIND: Record<string, string> = {
  pdf: "/pdf", doc: "/doc", sheet: "/sheet", slides: "/slides", image: "/image",
};

function blankFor(kind: string): { name: string; blob: Blob; routeKind: FileKind } {
  switch (kind) {
    case "pdf":
      return { name: "Untitled.pdf", blob: new Blob([new Uint8Array()], { type: "application/pdf" }), routeKind: "pdf" };
    case "sheet":
      return { name: "Untitled.xlsx", blob: new Blob([JSON.stringify({ sheets: [{ name: "Sheet1", cells: {} }] })], { type: "application/json" }), routeKind: "sheet" };
    case "slides":
      return { name: "Untitled.pptx", blob: new Blob([JSON.stringify({ slides: [{ title: "Welcome", body: "Click to edit" }] })], { type: "application/json" }), routeKind: "slides" };
    default:
      return { name: "Untitled.txt", blob: new Blob([JSON.stringify({ html: "<h1>Untitled</h1><p>Start typing…</p>" })], { type: "application/json" }), routeKind: "doc" };
  }
}

function ToolsCreate() {
  const { kind } = Route.useParams();
  const navigate = useNavigate();
  useEffect(() => {
    (async () => {
      if (kind === "pdf") {
        // PDF tools: just go to pdf landing — open existing
        navigate({ to: "/files" });
        return;
      }
      const b = blankFor(kind);
      const stored = await addFromBlob(b.name, b.blob, b.routeKind);
      navigate({ to: `${ROUTE_BY_KIND[b.routeKind]}/$id`, params: { id: stored.id }, replace: true });
    })();
  }, [kind, navigate]);
  return <div className="p-8 text-muted-foreground">Creating…</div>;
}
