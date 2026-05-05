import { useState, useRef, useCallback } from "react";
import { Upload, X, FileText, Image, Table, Code, ArrowRight, Download, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ConversionMap = Record<string, string[]>;

const CONVERSIONS: ConversionMap = {
  // Documents
  pdf: ["txt"],
  docx: ["txt", "html", "md"],
  doc: ["txt", "html"],
  txt: ["html", "md"],
  md: ["html", "txt"],
  html: ["txt", "md"],
  // Data
  csv: ["json", "xml", "txt"],
  json: ["csv", "txt", "xml"],
  xml: ["json", "txt", "csv"],
  xlsx: ["csv", "json", "txt"],
  xls: ["csv", "json", "txt"],
  // Images
  jpg: ["png", "webp"],
  jpeg: ["png", "webp"],
  png: ["jpg", "webp"],
  webp: ["png", "jpg"],
  svg: ["png"],
};

const FILE_ICONS: Record<string, React.ReactNode> = {
  pdf: <FileText className="w-5 h-5 text-red-500" />,
  docx: <FileText className="w-5 h-5 text-blue-500" />,
  doc: <FileText className="w-5 h-5 text-blue-500" />,
  txt: <FileText className="w-5 h-5 text-gray-500" />,
  md: <Code className="w-5 h-5 text-purple-500" />,
  html: <Code className="w-5 h-5 text-orange-500" />,
  csv: <Table className="w-5 h-5 text-green-500" />,
  json: <Code className="w-5 h-5 text-yellow-500" />,
  xml: <Code className="w-5 h-5 text-pink-500" />,
  xlsx: <Table className="w-5 h-5 text-green-600" />,
  xls: <Table className="w-5 h-5 text-green-600" />,
  jpg: <Image className="w-5 h-5 text-indigo-500" />,
  jpeg: <Image className="w-5 h-5 text-indigo-500" />,
  png: <Image className="w-5 h-5 text-indigo-500" />,
  webp: <Image className="w-5 h-5 text-indigo-500" />,
  svg: <Image className="w-5 h-5 text-indigo-400" />,
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(1) + " MB";
}

function getExt(filename: string): string {
  return filename.split(".").pop()?.toLowerCase() ?? "";
}

// ── Converters ──────────────────────────────────────────────

async function readText(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = (e) => res(e.target?.result as string);
    r.onerror = rej;
    r.readAsText(file);
  });
}

async function readDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = (e) => res(e.target?.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

async function csvToJson(file: File): Promise<Blob> {
  const txt = await readText(file);
  const rows = txt.trim().split("\n").map((r) => r.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
  const [headers, ...data] = rows;
  const json = data.map((r) => {
    const o: Record<string, string> = {};
    headers.forEach((h, i) => (o[h] = r[i] ?? ""));
    return o;
  });
  return new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
}

async function jsonToCsv(file: File): Promise<Blob> {
  const txt = await readText(file);
  const data = JSON.parse(txt);
  const arr = Array.isArray(data) ? data : [data];
  const keys = Object.keys(arr[0] ?? {});
  const csv = [keys.join(","), ...arr.map((r: Record<string, unknown>) => keys.map((k) => JSON.stringify(r[k] ?? "")).join(","))].join("\n");
  return new Blob([csv], { type: "text/csv" });
}

async function csvToXml(file: File): Promise<Blob> {
  const txt = await readText(file);
  const rows = txt.trim().split("\n").map((r) => r.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
  const [headers, ...data] = rows;
  const xml =
    '<?xml version="1.0"?>\n<data>\n' +
    data.map((r) => "  <row>" + headers.map((h, i) => `<${h}>${r[i] ?? ""}</${h}>`).join("") + "</row>").join("\n") +
    "\n</data>";
  return new Blob([xml], { type: "application/xml" });
}

async function jsonToXml(file: File): Promise<Blob> {
  const txt = await readText(file);
  const data = JSON.parse(txt);
  const arr = Array.isArray(data) ? data : [data];
  const xml =
    '<?xml version="1.0"?>\n<root>\n' +
    arr
      .map(
        (item: Record<string, unknown>) =>
          "  <item>" +
          Object.entries(item)
            .map(([k, v]) => `<${k}>${v}</${k}>`)
            .join("") +
          "</item>",
      )
      .join("\n") +
    "\n</root>";
  return new Blob([xml], { type: "application/xml" });
}

async function xmlToJson(file: File): Promise<Blob> {
  const txt = await readText(file);
  const parser = new DOMParser();
  const doc = parser.parseFromString(txt, "application/xml");
  const items = Array.from(doc.querySelectorAll("row, item"));
  const json = items.map((item) => {
    const o: Record<string, string> = {};
    Array.from(item.children).forEach((c) => (o[c.tagName] = c.textContent ?? ""));
    return o;
  });
  return new Blob([JSON.stringify(json.length ? json : { raw: txt }, null, 2)], { type: "application/json" });
}

async function txtToHtml(file: File): Promise<Blob> {
  const t = await readText(file);
  const h = `<!DOCTYPE html>\n<html><body>\n<pre>${t.replace(/</g, "&lt;")}</pre>\n</body></html>`;
  return new Blob([h], { type: "text/html" });
}

async function mdToHtml(file: File): Promise<Blob> {
  const t = await readText(file);
  let h = t
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/\n\n/g, "</p><p>");
  return new Blob([`<!DOCTYPE html>\n<html><body>\n<p>${h}</p>\n</body></html>`], { type: "text/html" });
}

async function htmlToTxt(file: File): Promise<Blob> {
  const t = await readText(file);
  const d = document.createElement("div");
  d.innerHTML = t;
  return new Blob([d.innerText], { type: "text/plain" });
}

async function htmlToMd(file: File): Promise<Blob> {
  const t = await readText(file);
  const md = t
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n")
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n")
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n")
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "**$1**")
    .replace(/<em[^>]*>(.*?)<\/em>/gi, "*$1*")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  return new Blob([md], { type: "text/markdown" });
}

async function txtToMd(file: File): Promise<Blob> {
  const t = await readText(file);
  return new Blob([t], { type: "text/markdown" });
}

async function mdToTxt(file: File): Promise<Blob> {
  const t = await readText(file);
  const plain = t.replace(/^#{1,6} /gm, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");
  return new Blob([plain], { type: "text/plain" });
}

async function imgConvert(file: File, fmt: string): Promise<Blob> {
  const url = await readDataUrl(file);
  return new Promise((res, rej) => {
    const img = new window.Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d")?.drawImage(img, 0, 0);
      const mimeMap: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
      c.toBlob((b) => (b ? res(b) : rej(new Error("Canvas toBlob failed"))), mimeMap[fmt] ?? "image/png");
    };
    img.onerror = rej;
    img.src = url;
  });
}

async function svgToPng(file: File): Promise<Blob> {
  const txt = await readText(file);
  const url = "data:image/svg+xml;base64," + btoa(txt);
  return new Promise((res, rej) => {
    const img = new window.Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width || 512;
      c.height = img.height || 512;
      c.getContext("2d")?.drawImage(img, 0, 0);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Canvas toBlob failed"))), "image/png");
    };
    img.onerror = rej;
    img.src = url;
  });
}

async function xlsxToCsv(file: File): Promise<Blob> {
  const { read, utils } = await import("xlsx");
  const ab = await file.arrayBuffer();
  const wb = read(ab);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const csv = utils.sheet_to_csv(ws);
  return new Blob([csv], { type: "text/csv" });
}

async function xlsxToJson(file: File): Promise<Blob> {
  const { read, utils } = await import("xlsx");
  const ab = await file.arrayBuffer();
  const wb = read(ab);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const json = utils.sheet_to_json(ws);
  return new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
}

async function convertFile(file: File, targetFmt: string): Promise<Blob | null> {
  const src = getExt(file.name);

  if ((src === "csv" || src === "txt") && targetFmt === "json") return csvToJson(file);
  if (src === "json" && targetFmt === "csv") return jsonToCsv(file);
  if (src === "csv" && targetFmt === "xml") return csvToXml(file);
  if (src === "json" && targetFmt === "xml") return jsonToXml(file);
  if (src === "xml" && targetFmt === "json") return xmlToJson(file);
  if ((src === "xml" || src === "json" || src === "csv") && targetFmt === "txt") return readText(file).then((t) => new Blob([t], { type: "text/plain" }));
  if (src === "txt" && targetFmt === "html") return txtToHtml(file);
  if (src === "txt" && targetFmt === "md") return txtToMd(file);
  if (src === "md" && targetFmt === "html") return mdToHtml(file);
  if (src === "md" && targetFmt === "txt") return mdToTxt(file);
  if (src === "html" && targetFmt === "txt") return htmlToTxt(file);
  if (src === "html" && targetFmt === "md") return htmlToMd(file);
  if ((src === "docx" || src === "doc") && targetFmt === "txt") {
    const { extractRawText } = await import("mammoth");
    const ab = await file.arrayBuffer();
    const result = await extractRawText({ arrayBuffer: ab });
    return new Blob([result.value], { type: "text/plain" });
  }
  if ((src === "docx" || src === "doc") && targetFmt === "html") {
    const mammoth = await import("mammoth");
    const ab = await file.arrayBuffer();
    const result = await mammoth.convertToHtml({ arrayBuffer: ab });
    return new Blob([result.value], { type: "text/html" });
  }
  if ((src === "xlsx" || src === "xls") && targetFmt === "csv") return xlsxToCsv(file);
  if ((src === "xlsx" || src === "xls") && targetFmt === "json") return xlsxToJson(file);
  if ((src === "xlsx" || src === "xls") && targetFmt === "txt") return xlsxToCsv(file);
  if (["jpg", "jpeg", "png", "webp"].includes(src) && ["png", "jpg", "webp"].includes(targetFmt)) return imgConvert(file, targetFmt);
  if (src === "svg" && targetFmt === "png") return svgToPng(file);

  return null;
}

// ── Component ────────────────────────────────────────────────

export function FileConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [targetFmt, setTargetFmt] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((f: File) => {
    setFile(f);
    setTargetFmt(null);
  }, []);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  };

  const formats = file ? (CONVERSIONS[getExt(file.name)] ?? []) : [];

  const doConvert = async () => {
    if (!file || !targetFmt) return;
    setConverting(true);
    try {
      const blob = await convertFile(file, targetFmt);
      if (!blob) {
        toast.error("This conversion is not supported in the browser.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name.replace(/\.[^.]+$/, "." + targetFmt);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success("File converted and downloaded!");
    } catch (e) {
      toast.error("Conversion failed: " + (e instanceof Error ? e.message : "Unknown error"));
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Drop Zone */}
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 cursor-pointer transition-all",
          dragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/30",
          file ? "border-solid border-green-500/50 bg-green-50/30 dark:bg-green-950/20" : "",
        )}
      >
        <input ref={inputRef} type="file" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
        {file ? (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              {FILE_ICONS[getExt(file.name)] ?? <FileText className="w-5 h-5" />}
            </div>
            <p className="text-sm font-medium text-green-700 dark:text-green-400">File loaded — click to replace</p>
          </>
        ) : (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
              <Upload className="w-5 h-5 text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium">Drop a file here or click to browse</p>
              <p className="text-xs text-muted-foreground mt-1">Documents, spreadsheets, data files, images</p>
            </div>
            <button className="mt-1 px-4 py-2 rounded-lg border border-border bg-background text-sm font-medium hover:bg-muted transition-colors">
              Add file
            </button>
          </>
        )}
      </div>

      {/* File Info */}
      {file && (
        <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
          <div className="flex-shrink-0">{FILE_ICONS[getExt(file.name)] ?? <FileText className="w-5 h-5" />}</div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{file.name}</p>
            <p className="text-xs text-muted-foreground">{formatSize(file.size)} · .{getExt(file.name).toUpperCase()}</p>
          </div>
          <button onClick={() => { setFile(null); setTargetFmt(null); }} className="p-1 rounded hover:bg-muted transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
      )}

      {/* Format Selection */}
      {file && (
        <div className="rounded-xl border bg-card p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Convert to</p>
          {formats.length === 0 ? (
            <p className="text-sm text-muted-foreground">No browser-side conversions available for .{getExt(file.name).toUpperCase()} files.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {formats.map((fmt) => (
                <button
                  key={fmt}
                  onClick={() => setTargetFmt(fmt)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all",
                    targetFmt === fmt
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background hover:bg-muted hover:border-primary/40",
                  )}
                >
                  {FILE_ICONS[fmt] ?? <FileText className="w-3.5 h-3.5" />}
                  .{fmt.toUpperCase()}
                </button>
              ))}
            </div>
          )}

          {targetFmt && (
            <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{file.name}</span>
              <ArrowRight className="w-3 h-3" />
              <span className="font-medium text-foreground">{file.name.replace(/\.[^.]+$/, "." + targetFmt)}</span>
            </div>
          )}
        </div>
      )}

      {/* Convert Button */}
      {file && formats.length > 0 && (
        <button
          onClick={doConvert}
          disabled={!targetFmt || converting}
          className={cn(
            "w-full flex items-center justify-center gap-2 py-3 rounded-xl border font-medium text-sm transition-all",
            targetFmt && !converting
              ? "bg-primary text-primary-foreground border-primary hover:opacity-90"
              : "bg-muted text-muted-foreground border-border cursor-not-allowed",
          )}
        >
          {converting ? (
            <><RefreshCw className="w-4 h-4 animate-spin" /> Converting…</>
          ) : (
            <><Download className="w-4 h-4" /> {targetFmt ? `Convert & Download as .${targetFmt.toUpperCase()}` : "Select a format above"}</>
          )}
        </button>
      )}
    </div>
  );
}
