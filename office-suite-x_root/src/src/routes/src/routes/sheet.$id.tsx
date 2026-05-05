import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Ribbon, RibbonGroup } from "@/components/Ribbon";
import { getFile, updateBlob, downloadBlob, type StoredFile } from "@/lib/storage";
import * as XLSX from "xlsx";
import { Plus, Trash2, ArrowDownAZ, ArrowUpAZ, Bold, Italic } from "lucide-react";

export const Route = createFileRoute("/sheet/$id")({ component: SheetEditor });

type Cells = Record<string, string>;
type SheetState = { name: string; cells: Cells; rows: number; cols: number };

const COL = (i: number) => {
  let s = "";
  i++;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
};

function evalFormula(expr: string, cells: Cells, visiting = new Set<string>()): string {
  try {
    if (!expr.startsWith("=")) return expr;
    let body = expr.slice(1);
    // Replace cell refs A1, B12 etc.
    body = body.replace(/\b([A-Z]+)(\d+)\b/g, (_, c: string, r: string) => {
      const ref = `${c}${r}`;
      if (visiting.has(ref)) return "0";
      visiting.add(ref);
      const v = cells[ref] ?? "";
      visiting.delete(ref);
      const n = parseFloat(evalFormula(v, cells, visiting));
      return Number.isFinite(n) ? String(n) : "0";
    });
    // Functions
    const fn = body.match(/^([A-Z]+)\((.*)\)$/i);
    if (fn) {
      const name = fn[1].toUpperCase();
      const args = fn[2].split(",").map((a) => parseFloat(a));
      if (name === "SUM") return String(args.reduce((s, x) => s + (x || 0), 0));
      if (name === "AVERAGE") return String(args.reduce((s, x) => s + (x || 0), 0) / args.length);
      if (name === "MIN") return String(Math.min(...args));
      if (name === "MAX") return String(Math.max(...args));
      if (name === "COUNT") return String(args.filter((a) => Number.isFinite(a)).length);
    }
    // Range expansion for SUM(A1:A5)
    body = body.replace(/([A-Z]+)(\d+):([A-Z]+)(\d+)/g, (_, c1, r1, c2, r2) => {
      const refs: string[] = [];
      const colA = colIdx(c1), colB = colIdx(c2);
      for (let r = Number(r1); r <= Number(r2); r++)
        for (let c = colA; c <= colB; c++) refs.push(String(parseFloat(cells[`${COL(c)}${r}`] ?? "0") || 0));
      return refs.join(",");
    });
    const fn2 = body.match(/^([A-Z]+)\((.*)\)$/i);
    if (fn2) {
      const name = fn2[1].toUpperCase();
      const args = fn2[2].split(",").map((a) => parseFloat(a));
      if (name === "SUM") return String(args.reduce((s, x) => s + (x || 0), 0));
      if (name === "AVERAGE") return String(args.reduce((s, x) => s + (x || 0), 0) / args.length);
      if (name === "MIN") return String(Math.min(...args));
      if (name === "MAX") return String(Math.max(...args));
    }
    // Plain math
    if (/^[\d\s+\-*/().,%]+$/.test(body)) {
      // eslint-disable-next-line no-new-func
      const v = Function(`"use strict";return (${body})`)();
      return String(v);
    }
    return body;
  } catch { return "#ERR"; }
}
function colIdx(c: string) { let n = 0; for (const ch of c) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }

async function loadInitial(file: StoredFile): Promise<SheetState[]> {
  const name = file.name.toLowerCase();
  if (file.mime === "application/json") {
    try {
      const j = JSON.parse(await file.data.text());
      return (j.sheets ?? [{ name: "Sheet1", cells: {} }]).map((s: { name: string; cells: Cells; rows?: number; cols?: number }) => ({
        name: s.name, cells: s.cells ?? {}, rows: s.rows ?? 30, cols: s.cols ?? 12,
      }));
    } catch { /* fallthrough */ }
  }
  try {
    const buf = await file.data.arrayBuffer();
    const wb = XLSX.read(buf, { type: name.endsWith(".csv") ? "string" : "array" } as never);
    return wb.SheetNames.map((sn) => {
      const ws = wb.Sheets[sn];
      const ref = ws["!ref"] ?? "A1";
      const range = XLSX.utils.decode_range(ref);
      const cells: Cells = {};
      for (let r = range.s.r; r <= range.e.r; r++) {
        for (let c = range.s.c; c <= range.e.c; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr];
          if (cell) cells[addr] = cell.f ? "=" + cell.f : String(cell.v);
        }
      }
      return { name: sn, cells, rows: Math.max(30, range.e.r + 5), cols: Math.max(12, range.e.c + 3) };
    });
  } catch {
    return [{ name: "Sheet1", cells: {}, rows: 30, cols: 12 }];
  }
}

function SheetEditor() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<StoredFile | null>(null);
  const [sheets, setSheets] = useState<SheetState[]>([]);
  const [active, setActive] = useState(0);
  const [sel, setSel] = useState<string>("A1");
  const [editing, setEditing] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      const f = await getFile(id);
      if (!f) { navigate({ to: "/files" }); return; }
      setFile(f);
      const s = await loadInitial(f);
      setSheets(s);
    })();
  }, [id, navigate]);

  const sheet = sheets[active];
  const computed = useMemo(() => {
    if (!sheet) return {} as Cells;
    const out: Cells = {};
    for (const [k, v] of Object.entries(sheet.cells)) out[k] = v.startsWith("=") ? evalFormula(v, sheet.cells) : v;
    return out;
  }, [sheet]);

  function setCell(addr: string, value: string) {
    setSheets((prev) => {
      const next = [...prev];
      const s = { ...next[active] };
      s.cells = { ...s.cells };
      if (value === "") delete s.cells[addr]; else s.cells[addr] = value;
      next[active] = s;
      return next;
    });
  }
  async function save() {
    if (!sheets.length) return;
    await updateBlob(id, new Blob([JSON.stringify({ sheets })], { type: "application/json" }));
  }
  useEffect(() => { if (sheets.length) void save(); /* eslint-disable-next-line */ }, [sheets]);

  function download() {
    if (!file) return;
    const wb = XLSX.utils.book_new();
    for (const s of sheets) {
      const ws: XLSX.WorkSheet = {};
      let maxR = 0, maxC = 0;
      for (const [addr, v] of Object.entries(s.cells)) {
        const { r, c } = XLSX.utils.decode_cell(addr);
        maxR = Math.max(maxR, r); maxC = Math.max(maxC, c);
        if (v.startsWith("=")) ws[addr] = { t: "n", f: v.slice(1) };
        else if (!isNaN(parseFloat(v))) ws[addr] = { t: "n", v: parseFloat(v) };
        else ws[addr] = { t: "s", v };
      }
      ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
      XLSX.utils.book_append_sheet(wb, ws, s.name);
    }
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const baseName = file.name.replace(/\.[^.]+$/, "");
    downloadBlob(new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${baseName}.xlsx`);
  }

  function addSheet() {
    setSheets((p) => [...p, { name: `Sheet${p.length + 1}`, cells: {}, rows: 30, cols: 12 }]);
    setActive(sheets.length);
  }
  function delSheet() {
    if (sheets.length <= 1) return;
    setSheets((p) => p.filter((_, i) => i !== active));
    setActive(0);
  }
  function sortColumn(asc: boolean) {
    if (!sheet) return;
    const colLetter = sel.match(/[A-Z]+/)?.[0]; if (!colLetter) return;
    const c = colIdx(colLetter);
    const rows: { idx: number; val: string }[] = [];
    for (let r = 1; r < sheet.rows; r++) rows.push({ idx: r, val: sheet.cells[`${colLetter}${r + 1}`] ?? "" });
    rows.sort((a, b) => {
      const an = parseFloat(a.val), bn = parseFloat(b.val);
      const cmp = !isNaN(an) && !isNaN(bn) ? an - bn : a.val.localeCompare(b.val);
      return asc ? cmp : -cmp;
    });
    setSheets((prev) => {
      const next = [...prev]; const s = { ...next[active] }; s.cells = { ...s.cells };
      for (let i = 0; i < rows.length; i++) {
        for (let cc = 0; cc < s.cols; cc++) {
          const oldAddr = `${COL(cc)}${rows[i].idx + 1}`;
          const newAddr = `${COL(cc)}${i + 2}`;
          if (oldAddr !== newAddr) {
            // swap via temporary copy will be handled by full rebuild below
          }
          void cc;
        }
      }
      // Simpler: rebuild rows from scratch
      const original = { ...next[active].cells };
      const rebuilt: Cells = {};
      // header (row 1)
      for (let cc = 0; cc < s.cols; cc++) {
        const a = `${COL(cc)}1`; if (original[a]) rebuilt[a] = original[a];
      }
      for (let i = 0; i < rows.length; i++) {
        for (let cc = 0; cc < s.cols; cc++) {
          const src = `${COL(cc)}${rows[i].idx + 1}`;
          const dst = `${COL(cc)}${i + 2}`;
          if (original[src] !== undefined) rebuilt[dst] = original[src];
        }
      }
      s.cells = rebuilt;
      next[active] = s; return next;
    });
    void c;
  }

  if (!sheet) return <div className="p-8">Loading…</div>;

  return (
    <div className="flex flex-col h-full">
      <Ribbon
        title={file?.name ?? "Spreadsheet"}
        onSave={save}
        onDownload={download}
        tabs={[
          { id: "home", label: "Home", content: (
            <>
              <RibbonGroup label="Format">
                <button className="ribbon-btn" onClick={() => setCell(sel, `**${sheet.cells[sel] ?? ""}**`)}><Bold className="size-5" /><span>Bold</span></button>
                <button className="ribbon-btn" onClick={() => setCell(sel, `*${sheet.cells[sel] ?? ""}*`)}><Italic className="size-5" /><span>Italic</span></button>
              </RibbonGroup>
              <RibbonGroup label="Sort">
                <button className="ribbon-btn" onClick={() => sortColumn(true)}><ArrowDownAZ className="size-5" /><span>Asc</span></button>
                <button className="ribbon-btn" onClick={() => sortColumn(false)}><ArrowUpAZ className="size-5" /><span>Desc</span></button>
              </RibbonGroup>
              <RibbonGroup label="Sheets">
                <button className="ribbon-btn" onClick={addSheet}><Plus className="size-5" /><span>Add</span></button>
                <button className="ribbon-btn" onClick={delSheet}><Trash2 className="size-5" /><span>Delete</span></button>
              </RibbonGroup>
            </>
          )},
          { id: "formulas", label: "Formulas", content: (
            <RibbonGroup label="Insert">
              {["SUM","AVERAGE","MIN","MAX","COUNT"].map((f) => (
                <button key={f} className="ribbon-btn-sm" onClick={() => setCell(sel, `=${f}(A1:A10)`)}>{f}</button>
              ))}
            </RibbonGroup>
          )},
        ]}
      />
      <div className="flex items-center gap-2 px-3 h-9 border-b border-border bg-card text-sm">
        <div className="px-2 py-0.5 rounded bg-muted font-mono text-xs">{sel}</div>
        <div className="text-muted-foreground">fx</div>
        <input
          value={sheet.cells[sel] ?? ""}
          onChange={(e) => setCell(sel, e.target.value)}
          className="flex-1 px-2 py-1 rounded border border-border bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>
      <div className="flex-1 overflow-auto bg-card">
        <table className="border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 z-20 bg-muted border border-border w-10 h-7"></th>
              {Array.from({ length: sheet.cols }).map((_, c) => (
                <th key={c} className="sticky top-0 z-10 bg-muted border border-border min-w-[88px] h-7 text-xs font-medium text-muted-foreground">{COL(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: sheet.rows }).map((_, r) => (
              <tr key={r}>
                <th className="sticky left-0 z-10 bg-muted border border-border w-10 h-7 text-xs font-medium text-muted-foreground">{r + 1}</th>
                {Array.from({ length: sheet.cols }).map((_, c) => {
                  const addr = `${COL(c)}${r + 1}`;
                  const isSel = sel === addr;
                  const isEdit = editing === addr;
                  const raw = sheet.cells[addr] ?? "";
                  const display = computed[addr] ?? raw;
                  return (
                    <td key={c}
                      className={`border border-border h-7 px-1.5 cursor-cell ${isSel ? "outline outline-2 outline-primary -outline-offset-2" : ""}`}
                      onClick={() => setSel(addr)}
                      onDoubleClick={() => { setSel(addr); setEditing(addr); setTimeout(() => inputRef.current?.focus(), 10); }}>
                      {isEdit ? (
                        <input
                          ref={inputRef}
                          defaultValue={raw}
                          onBlur={(e) => { setCell(addr, e.target.value); setEditing(null); }}
                          onKeyDown={(e) => { if (e.key === "Enter") { setCell(addr, (e.target as HTMLInputElement).value); setEditing(null); } if (e.key === "Escape") setEditing(null); }}
                          className="w-full h-full bg-transparent outline-none text-sm"
                        />
                      ) : <span className={!isNaN(parseFloat(display)) ? "tabular-nums" : ""}>{display}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-1 px-2 h-8 border-t border-border bg-muted text-xs overflow-x-auto">
        {sheets.map((s, i) => (
          <button key={i} onClick={() => setActive(i)}
            className={`px-3 h-6 rounded-t ${i === active ? "bg-card border-t border-x border-border font-medium" : "hover:bg-card/60"}`}>
            {s.name}
          </button>
        ))}
        <button onClick={addSheet} className="px-2 hover:bg-card/60 rounded"><Plus className="size-3" /></button>
      </div>
    </div>
  );
}
