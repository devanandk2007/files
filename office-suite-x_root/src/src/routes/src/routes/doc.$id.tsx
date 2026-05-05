import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Ribbon, RibbonGroup } from "@/components/Ribbon";
import { getFile, updateBlob, downloadBlob, type StoredFile } from "@/lib/storage";
import { Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link2, Image as ImageIcon, Table as TableIcon } from "lucide-react";

export const Route = createFileRoute("/doc/$id")({ component: DocEditor });

async function loadInitialHtml(file: StoredFile): Promise<string> {
  const name = file.name.toLowerCase();
  if (file.mime === "application/json") {
    try { return JSON.parse(await file.data.text()).html ?? ""; } catch { return ""; }
  }
  if (name.endsWith(".docx")) {
    try {
      const mammoth = await import("mammoth/mammoth.browser");
      const buf = await file.data.arrayBuffer();
      const r = await mammoth.convertToHtml({ arrayBuffer: buf });
      return r.value;
    } catch { return "<p>Could not parse this .docx</p>"; }
  }
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".rtf")) {
    const text = await file.data.text();
    return `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(text)}</pre>`;
  }
  return await file.data.text();
}
function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function DocEditor() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<StoredFile | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [, force] = useState(0);

  useEffect(() => {
    (async () => {
      const f = await getFile(id);
      if (!f) { navigate({ to: "/files" }); return; }
      setFile(f);
      const html = await loadInitialHtml(f);
      if (editorRef.current) editorRef.current.innerHTML = html || "<p>Start typing…</p>";
    })();
  }, [id, navigate]);

  // legacy execCommand — fine for a self-contained editor
  const cmd = (c: string, v?: string) => { document.execCommand(c, false, v); editorRef.current?.focus(); force((n) => n + 1); };

  async function save() {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    await updateBlob(id, new Blob([JSON.stringify({ html })], { type: "application/json" }));
  }
  function download() {
    if (!editorRef.current || !file) return;
    const html = editorRef.current.innerHTML;
    const full = `<!doctype html><html><head><meta charset="utf-8"><title>${file.name}</title>
<style>body{font-family:Georgia,serif;max-width:780px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}</style></head><body>${html}</body></html>`;
    const baseName = file.name.replace(/\.[^.]+$/, "");
    downloadBlob(new Blob([full], { type: "text/html" }), `${baseName}.html`);
  }

  return (
    <div className="flex flex-col h-full">
      <Ribbon
        title={file?.name ?? "Document"}
        onSave={save}
        onDownload={download}
        tabs={[
          { id: "home", label: "Home", content: (
            <>
              <RibbonGroup label="Font">
                <select onChange={(e) => cmd("fontName", e.target.value)} className="h-8 px-2 rounded border border-border bg-background text-sm">
                  <option>Inter</option><option>Georgia</option><option>Times New Roman</option><option>Arial</option><option>Courier New</option>
                </select>
                <select onChange={(e) => cmd("fontSize", e.target.value)} className="h-8 px-2 rounded border border-border bg-background text-sm">
                  {["1","2","3","4","5","6","7"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="color" onChange={(e) => cmd("foreColor", e.target.value)} className="h-8 w-8 rounded border border-border bg-background" />
              </RibbonGroup>
              <RibbonGroup label="Format">
                <button className="ribbon-btn" onClick={() => cmd("bold")}><Bold className="size-5" /><span>Bold</span></button>
                <button className="ribbon-btn" onClick={() => cmd("italic")}><Italic className="size-5" /><span>Italic</span></button>
                <button className="ribbon-btn" onClick={() => cmd("underline")}><Underline className="size-5" /><span>U</span></button>
              </RibbonGroup>
              <RibbonGroup label="Align">
                <button className="ribbon-btn" onClick={() => cmd("justifyLeft")}><AlignLeft className="size-5" /><span>Left</span></button>
                <button className="ribbon-btn" onClick={() => cmd("justifyCenter")}><AlignCenter className="size-5" /><span>Center</span></button>
                <button className="ribbon-btn" onClick={() => cmd("justifyRight")}><AlignRight className="size-5" /><span>Right</span></button>
              </RibbonGroup>
              <RibbonGroup label="Lists">
                <button className="ribbon-btn" onClick={() => cmd("insertUnorderedList")}><List className="size-5" /><span>Bullets</span></button>
                <button className="ribbon-btn" onClick={() => cmd("insertOrderedList")}><ListOrdered className="size-5" /><span>Numbers</span></button>
              </RibbonGroup>
              <RibbonGroup label="Style">
                {["H1","H2","H3","P"].map((h) => (
                  <button key={h} className="ribbon-btn-sm" onClick={() => cmd("formatBlock", h.toLowerCase())}>{h}</button>
                ))}
              </RibbonGroup>
            </>
          )},
          { id: "insert", label: "Insert", content: (
            <RibbonGroup label="Insert">
              <button className="ribbon-btn" onClick={() => {
                const url = prompt("Image URL:"); if (url) cmd("insertImage", url);
              }}><ImageIcon className="size-5" /><span>Image</span></button>
              <button className="ribbon-btn" onClick={() => {
                const url = prompt("Link URL:"); if (url) cmd("createLink", url);
              }}><Link2 className="size-5" /><span>Link</span></button>
              <button className="ribbon-btn" onClick={() => {
                const r = Number(prompt("Rows", "3")); const c = Number(prompt("Cols", "3"));
                if (!r || !c) return;
                let html = '<table style="border-collapse:collapse;width:100%">';
                for (let i = 0; i < r; i++) {
                  html += "<tr>";
                  for (let j = 0; j < c; j++) html += '<td style="border:1px solid #ccc;padding:6px;min-width:40px">&nbsp;</td>';
                  html += "</tr>";
                }
                html += "</table><p></p>";
                cmd("insertHTML", html);
              }}><TableIcon className="size-5" /><span>Table</span></button>
            </RibbonGroup>
          )},
          { id: "review", label: "Review", content: (
            <RibbonGroup label="Tools">
              <div className="ribbon-btn pointer-events-none"><span>Spell check uses your browser</span></div>
            </RibbonGroup>
          )},
        ]}
      />
      <div className="flex-1 overflow-auto bg-muted py-8 px-4">
        <div
          ref={editorRef}
          contentEditable
          spellCheck
          suppressContentEditableWarning
          onInput={() => void save()}
          className="mx-auto max-w-[816px] min-h-[1056px] bg-card text-card-foreground shadow-md p-16 outline-none rounded-sm prose prose-sm max-w-none"
          style={{ fontFamily: "Georgia, serif", lineHeight: 1.6 }}
        />
      </div>
    </div>
  );
}
