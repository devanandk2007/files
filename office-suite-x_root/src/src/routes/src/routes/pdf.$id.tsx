import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Ribbon, RibbonGroup } from "@/components/Ribbon";
import { getFile, updateBlob, downloadBlob, type StoredFile } from "@/lib/storage";
import { PDFDocument, degrees, rgb, StandardFonts } from "pdf-lib";
import {
  ZoomIn, ZoomOut, RotateCw, Trash2, Plus, Copy, ArrowLeft, ArrowRight,
  Type, Highlighter, FileDown, Loader2,
} from "lucide-react";

export const Route = createFileRoute("/pdf/$id")({ component: PdfEditor });

type Tool = "select" | "text" | "highlight";

function PdfEditor() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<StoredFile | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocument | null>(null);
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [tool, setTool] = useState<Tool>("select");
  const [busy, setBusy] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const [overlays, setOverlays] = useState<Record<number, Array<{ kind: Tool; x: number; y: number; w?: number; h?: number; text?: string }>>>({});

  useEffect(() => {
    (async () => {
      const f = await getFile(id);
      if (!f) { navigate({ to: "/files" }); return; }
      setFile(f);
      const buf = await f.data.arrayBuffer();
      try {
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        setPdfDoc(doc);
        await renderAll(doc);
      } catch {
        // empty/blank pdf — create new
        const doc = await PDFDocument.create();
        doc.addPage([612, 792]);
        setPdfDoc(doc);
        await renderAll(doc);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function renderAll(doc: PDFDocument) {
    setBusy(true);
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "";
    const bytes = await doc.save();
    const loadingTask = pdfjs.getDocument({ data: bytes, disableWorker: true } as never);
    const pdf = await loadingTask.promise;
    const imgs: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d")!;
      await page.render({ canvas, canvasContext: ctx, viewport } as never).promise;
      imgs.push(canvas.toDataURL("image/png"));
    }
    setPageImages(imgs);
    setBusy(false);
  }

  async function persist(doc: PDFDocument) {
    const bytes = await doc.save();
    await updateBlob(id, new Blob([bytes as BlobPart], { type: "application/pdf" }));
  }

  async function rotateCurrent() {
    if (!pdfDoc) return;
    const page = pdfDoc.getPage(pageIdx);
    page.setRotation(degrees((page.getRotation().angle + 90) % 360));
    await persist(pdfDoc);
    await renderAll(pdfDoc);
  }
  async function deleteCurrent() {
    if (!pdfDoc || pdfDoc.getPageCount() <= 1) return;
    pdfDoc.removePage(pageIdx);
    setPageIdx(Math.max(0, pageIdx - 1));
    await persist(pdfDoc);
    await renderAll(pdfDoc);
  }
  async function addBlankPage() {
    if (!pdfDoc) return;
    pdfDoc.addPage([612, 792]);
    await persist(pdfDoc);
    await renderAll(pdfDoc);
    setPageIdx(pdfDoc.getPageCount() - 1);
  }
  async function duplicateCurrent() {
    if (!pdfDoc) return;
    const [copied] = await pdfDoc.copyPages(pdfDoc, [pageIdx]);
    pdfDoc.insertPage(pageIdx + 1, copied);
    await persist(pdfDoc);
    await renderAll(pdfDoc);
  }

  async function flushOverlaysToPdf() {
    if (!pdfDoc) return;
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    for (const [k, items] of Object.entries(overlays)) {
      const idx = Number(k);
      if (idx >= pdfDoc.getPageCount()) continue;
      const page = pdfDoc.getPage(idx);
      const { height } = page.getSize();
      for (const it of items) {
        if (it.kind === "text" && it.text) {
          page.drawText(it.text, { x: it.x, y: height - it.y, size: 14, font, color: rgb(0.05, 0.05, 0.05) });
        } else if (it.kind === "highlight" && it.w && it.h) {
          page.drawRectangle({
            x: it.x, y: height - it.y - it.h, width: it.w, height: it.h,
            color: rgb(1, 0.92, 0.23), opacity: 0.4,
          });
        }
      }
    }
    setOverlays({});
    await persist(pdfDoc);
    await renderAll(pdfDoc);
  }

  async function download() {
    await flushOverlaysToPdf();
    if (!pdfDoc || !file) return;
    const bytes = await pdfDoc.save();
    downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), file.name);
  }

  function handlePageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (tool === "select") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / zoom / 1.5;
    const y = (e.clientY - rect.top) / zoom / 1.5;
    if (tool === "text") {
      const text = prompt("Text to insert:");
      if (!text) return;
      setOverlays((o) => ({ ...o, [pageIdx]: [...(o[pageIdx] ?? []), { kind: "text", x, y, text }] }));
    } else if (tool === "highlight") {
      setOverlays((o) => ({ ...o, [pageIdx]: [...(o[pageIdx] ?? []), { kind: "highlight", x, y: y - 8, w: 120, h: 16 }] }));
    }
  }

  const totalPages = pdfDoc?.getPageCount() ?? 0;

  return (
    <div className="flex flex-col h-full">
      <Ribbon
        title={file?.name ?? "PDF"}
        subtitle={totalPages ? `${totalPages} pages` : undefined}
        onSave={() => pdfDoc && persist(pdfDoc)}
        onDownload={download}
        tabs={[
          { id: "home", label: "Home", content: (
            <>
              <RibbonGroup label="Tools">
                <button className={`ribbon-btn ${tool === "select" ? "bg-accent" : ""}`} onClick={() => setTool("select")}>
                  <ArrowLeft className="size-5" /><span>Select</span>
                </button>
                <button className={`ribbon-btn ${tool === "text" ? "bg-accent" : ""}`} onClick={() => setTool("text")}>
                  <Type className="size-5" /><span>Text</span>
                </button>
                <button className={`ribbon-btn ${tool === "highlight" ? "bg-accent" : ""}`} onClick={() => setTool("highlight")}>
                  <Highlighter className="size-5" /><span>Highlight</span>
                </button>
              </RibbonGroup>
              <RibbonGroup label="Pages">
                <button className="ribbon-btn" onClick={rotateCurrent}><RotateCw className="size-5" /><span>Rotate</span></button>
                <button className="ribbon-btn" onClick={addBlankPage}><Plus className="size-5" /><span>Add</span></button>
                <button className="ribbon-btn" onClick={duplicateCurrent}><Copy className="size-5" /><span>Duplicate</span></button>
                <button className="ribbon-btn" onClick={deleteCurrent}><Trash2 className="size-5" /><span>Delete</span></button>
              </RibbonGroup>
              <RibbonGroup label="View">
                <button className="ribbon-btn" onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}><ZoomOut className="size-5" /><span>Out</span></button>
                <div className="ribbon-btn pointer-events-none">{Math.round(zoom * 100)}%</div>
                <button className="ribbon-btn" onClick={() => setZoom((z) => Math.min(3, z + 0.1))}><ZoomIn className="size-5" /><span>In</span></button>
              </RibbonGroup>
              <RibbonGroup label="Apply">
                <button className="ribbon-btn" onClick={flushOverlaysToPdf}><FileDown className="size-5" /><span>Bake edits</span></button>
              </RibbonGroup>
            </>
          )},
          { id: "insert", label: "Insert", content: (
            <RibbonGroup label="Insert">
              <button className="ribbon-btn" onClick={addBlankPage}><Plus className="size-5" /><span>Page</span></button>
              <button className="ribbon-btn" onClick={() => setTool("text")}><Type className="size-5" /><span>Text</span></button>
            </RibbonGroup>
          )},
          { id: "review", label: "Review", content: (
            <RibbonGroup label="Annotate">
              <button className="ribbon-btn" onClick={() => setTool("highlight")}><Highlighter className="size-5" /><span>Highlight</span></button>
            </RibbonGroup>
          )},
        ]}
      />
      <div className="flex flex-1 min-h-0">
        <div className="w-40 shrink-0 border-r border-border bg-sidebar overflow-y-auto p-2 space-y-2">
          {pageImages.map((src, i) => (
            <button key={i} onClick={() => setPageIdx(i)}
              className={`block w-full rounded border-2 ${i === pageIdx ? "border-primary" : "border-transparent hover:border-border"}`}>
              <img src={src} alt={`Page ${i + 1}`} className="w-full bg-white rounded-sm shadow-sm" />
              <div className="text-[10px] text-center text-muted-foreground py-1">{i + 1}</div>
            </button>
          ))}
        </div>
        <div ref={containerRef} className="flex-1 overflow-auto bg-muted p-6 grid place-items-start justify-center">
          {busy && <div className="grid place-items-center w-full py-20 text-muted-foreground"><Loader2 className="animate-spin size-6" /></div>}
          {!busy && pageImages[pageIdx] && (
            <div className="relative inline-block shadow-lg" style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
                 onClick={handlePageClick}>
              <img src={pageImages[pageIdx]} alt={`Page ${pageIdx + 1}`} className="block bg-white" />
              {(overlays[pageIdx] ?? []).map((it, i) => (
                <div key={i} className="absolute pointer-events-none" style={{
                  left: it.x * 1.5, top: it.y * 1.5,
                  width: it.w ? it.w * 1.5 : undefined,
                  height: it.h ? it.h * 1.5 : undefined,
                  background: it.kind === "highlight" ? "rgba(255,235,59,0.4)" : undefined,
                  color: "#111", fontSize: 14 * 1.5,
                }}>{it.kind === "text" ? it.text : null}</div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-center gap-3 py-2 border-t border-border bg-card text-sm">
        <button onClick={() => setPageIdx((p) => Math.max(0, p - 1))} className="p-1.5 rounded hover:bg-muted"><ArrowLeft className="size-4" /></button>
        <span className="text-muted-foreground">Page {pageIdx + 1} / {totalPages}</span>
        <button onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))} className="p-1.5 rounded hover:bg-muted"><ArrowRight className="size-4" /></button>
      </div>
    </div>
  );
}
