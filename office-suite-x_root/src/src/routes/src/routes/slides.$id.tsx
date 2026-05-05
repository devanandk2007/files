import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Ribbon, RibbonGroup } from "@/components/Ribbon";
import { getFile, updateBlob, downloadBlob, type StoredFile } from "@/lib/storage";
import { Plus, Trash2, Copy, Image as ImageIcon, Play } from "lucide-react";

export const Route = createFileRoute("/slides/$id")({ component: SlidesEditor });

interface Slide { title: string; body: string; image?: string; bg?: string }

async function loadInitial(file: StoredFile): Promise<Slide[]> {
  if (file.mime === "application/json") {
    try { return JSON.parse(await file.data.text()).slides ?? []; } catch { return []; }
  }
  return [{ title: "Welcome", body: "Click to edit" }];
}

const BGS = ["#ffffff", "oklch(0.55 0.18 245)", "oklch(0.18 0.02 250)", "oklch(0.6 0.18 150)", "oklch(0.65 0.2 50)", "oklch(0.6 0.22 25)"];

function SlidesEditor() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<StoredFile | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [idx, setIdx] = useState(0);
  const [presenting, setPresenting] = useState(false);

  useEffect(() => {
    (async () => {
      const f = await getFile(id);
      if (!f) { navigate({ to: "/files" }); return; }
      setFile(f);
      setSlides(await loadInitial(f));
    })();
  }, [id, navigate]);

  useEffect(() => { if (slides.length) void updateBlob(id, new Blob([JSON.stringify({ slides })], { type: "application/json" })); }, [slides, id]);

  function setSlide(p: Partial<Slide>) {
    setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, ...p } : s)));
  }

  function download() {
    if (!file) return;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${file.name}</title>
<style>body{margin:0;font-family:Inter,system-ui,sans-serif}.slide{width:100vw;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8vh 10vw;page-break-after:always;text-align:center}.slide h1{font-size:64px;margin:0 0 24px}.slide p{font-size:28px;line-height:1.4;white-space:pre-wrap}.slide img{max-width:60%;max-height:50%;margin-top:24px;border-radius:8px}</style>
</head><body>${slides.map((s) => `<section class="slide" style="background:${s.bg ?? "#fff"};color:${s.bg && s.bg !== "#ffffff" ? "#fff" : "#111"}">
<h1>${escape(s.title)}</h1><p>${escape(s.body)}</p>${s.image ? `<img src="${s.image}"/>` : ""}</section>`).join("")}</body></html>`;
    const baseName = file.name.replace(/\.[^.]+$/, "");
    downloadBlob(new Blob([html], { type: "text/html" }), `${baseName}.html`);
  }
  function escape(s: string) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  if (!slides.length) return <div className="p-8">Loading…</div>;
  const cur = slides[idx];
  const isDark = cur.bg && cur.bg !== "#ffffff";

  if (presenting) {
    return (
      <div className="fixed inset-0 bg-black z-50 flex items-center justify-center"
           onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}>
        <div className="w-full h-full flex flex-col items-center justify-center text-center px-[10vw] py-[8vh]"
             style={{ background: cur.bg ?? "#fff", color: isDark ? "#fff" : "#111" }}>
          <h1 className="text-6xl font-bold mb-6">{cur.title}</h1>
          <p className="text-2xl whitespace-pre-wrap leading-relaxed">{cur.body}</p>
          {cur.image && <img src={cur.image} className="max-w-[60%] max-h-[50%] mt-6 rounded-lg" alt="" />}
        </div>
        <button onClick={(e) => { e.stopPropagation(); setPresenting(false); }} className="absolute top-4 right-4 px-3 py-1.5 bg-white/20 text-white rounded">Exit</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <Ribbon
        title={file?.name ?? "Presentation"}
        subtitle={`${slides.length} slides`}
        onSave={() => updateBlob(id, new Blob([JSON.stringify({ slides })], { type: "application/json" }))}
        onDownload={download}
        rightExtras={
          <button onClick={() => setPresenting(true)} className="ribbon-btn-sm bg-secondary"><Play className="size-4" /> Present</button>
        }
        tabs={[
          { id: "home", label: "Home", content: (
            <>
              <RibbonGroup label="Slides">
                <button className="ribbon-btn" onClick={() => { setSlides((p) => [...p.slice(0, idx + 1), { title: "New slide", body: "" }, ...p.slice(idx + 1)]); setIdx(idx + 1); }}><Plus className="size-5" /><span>New</span></button>
                <button className="ribbon-btn" onClick={() => { setSlides((p) => [...p.slice(0, idx + 1), { ...cur }, ...p.slice(idx + 1)]); setIdx(idx + 1); }}><Copy className="size-5" /><span>Duplicate</span></button>
                <button className="ribbon-btn" onClick={() => { if (slides.length > 1) { setSlides((p) => p.filter((_, i) => i !== idx)); setIdx(Math.max(0, idx - 1)); } }}><Trash2 className="size-5" /><span>Delete</span></button>
              </RibbonGroup>
              <RibbonGroup label="Background">
                {BGS.map((b) => (
                  <button key={b} onClick={() => setSlide({ bg: b })} className="size-8 rounded border border-border" style={{ background: b }} />
                ))}
              </RibbonGroup>
            </>
          )},
          { id: "insert", label: "Insert", content: (
            <RibbonGroup label="Media">
              <button className="ribbon-btn" onClick={() => { const u = prompt("Image URL:"); if (u) setSlide({ image: u }); }}><ImageIcon className="size-5" /><span>Image</span></button>
              <button className="ribbon-btn" onClick={() => setSlide({ image: undefined })}><Trash2 className="size-5" /><span>Remove img</span></button>
            </RibbonGroup>
          )},
        ]}
      />
      <div className="flex flex-1 min-h-0">
        <div className="w-44 shrink-0 border-r border-border bg-sidebar overflow-y-auto p-2 space-y-2">
          {slides.map((s, i) => (
            <button key={i} onClick={() => setIdx(i)}
              className={`block w-full text-left rounded border-2 ${i === idx ? "border-primary" : "border-transparent hover:border-border"}`}>
              <div className="aspect-video rounded-sm shadow-sm flex items-center justify-center text-[10px] p-2 overflow-hidden"
                   style={{ background: s.bg ?? "#fff", color: s.bg && s.bg !== "#ffffff" ? "#fff" : "#111" }}>
                <div className="font-bold truncate w-full text-center">{s.title || "Untitled"}</div>
              </div>
              <div className="text-[10px] text-center text-muted-foreground py-1">{i + 1}</div>
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-auto bg-muted p-8 grid place-items-center">
          <div className="aspect-video w-full max-w-4xl shadow-2xl rounded-lg flex flex-col items-center justify-center text-center p-12 gap-4"
               style={{ background: cur.bg ?? "#fff", color: isDark ? "#fff" : "#111" }}>
            <input
              value={cur.title}
              onChange={(e) => setSlide({ title: e.target.value })}
              className="bg-transparent border-none outline-none text-5xl font-bold text-center w-full"
              style={{ color: "inherit" }}
            />
            <textarea
              value={cur.body}
              onChange={(e) => setSlide({ body: e.target.value })}
              rows={4}
              className="bg-transparent border-none outline-none text-xl text-center w-full resize-none"
              style={{ color: "inherit" }}
            />
            {cur.image && <img src={cur.image} alt="" className="max-w-[50%] max-h-[40%] rounded-lg" />}
          </div>
        </div>
      </div>
    </div>
  );
}
