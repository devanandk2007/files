import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Ribbon, RibbonGroup } from "@/components/Ribbon";
import { getFile, updateBlob, downloadBlob, type StoredFile } from "@/lib/storage";
import { RotateCw, FlipHorizontal, FlipVertical } from "lucide-react";

export const Route = createFileRoute("/image/$id")({ component: ImageView });

function ImageView() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [file, setFile] = useState<StoredFile | null>(null);
  const [url, setUrl] = useState("");
  const [rot, setRot] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  useEffect(() => {
    (async () => {
      const f = await getFile(id);
      if (!f) { navigate({ to: "/files" }); return; }
      setFile(f);
      setUrl(URL.createObjectURL(f.data));
    })();
    return () => { if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line
  }, [id]);

  async function bake() {
    if (!file) return;
    const img = new Image();
    img.src = url;
    await new Promise((r) => (img.onload = r));
    const swap = rot % 180 !== 0;
    const w = swap ? img.height : img.width;
    const h = swap ? img.width : img.height;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.translate(w / 2, h / 2);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), file.mime || "image/png"));
    await updateBlob(id, blob);
    setUrl(URL.createObjectURL(blob));
    setRot(0); setFlipH(false); setFlipV(false);
  }
  async function download() {
    await bake();
    const f = await getFile(id);
    if (f) downloadBlob(f.data, f.name);
  }

  return (
    <div className="flex flex-col h-full">
      <Ribbon
        title={file?.name ?? "Image"}
        onSave={bake}
        onDownload={download}
        tabs={[{ id: "home", label: "Home", content: (
          <>
            <RibbonGroup label="Rotate">
              <button className="ribbon-btn" onClick={() => setRot((r) => (r + 90) % 360)}><RotateCw className="size-5" /><span>90°</span></button>
            </RibbonGroup>
            <RibbonGroup label="Flip">
              <button className="ribbon-btn" onClick={() => setFlipH((v) => !v)}><FlipHorizontal className="size-5" /><span>Horiz</span></button>
              <button className="ribbon-btn" onClick={() => setFlipV((v) => !v)}><FlipVertical className="size-5" /><span>Vert</span></button>
            </RibbonGroup>
          </>
        )}]}
      />
      <div className="flex-1 grid place-items-center bg-muted overflow-auto p-8">
        {url && <img src={url} alt="" style={{
          transform: `rotate(${rot}deg) scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`,
          maxWidth: "90%", maxHeight: "90%",
        }} className="shadow-xl bg-card rounded" />}
      </div>
    </div>
  );
}
