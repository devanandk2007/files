import { openDB, type IDBPDatabase } from "idb";

export type FileKind = "pdf" | "doc" | "sheet" | "slides" | "image" | "text";

export interface StoredFile {
  id: string;
  name: string;
  kind: FileKind;
  mime: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  data: Blob; // original file or current state
  thumb?: string;
}

const DB_NAME = "office-suite";
const STORE = "files";

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDB() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: "id" });
          store.createIndex("updatedAt", "updatedAt");
        }
      },
    });
  }
  return dbPromise;
}

export function fileKindFromName(name: string, mime?: string): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "rtf"].includes(ext)) return "doc";
  if (["xls", "xlsx", "csv"].includes(ext)) return "sheet";
  if (["ppt", "pptx"].includes(ext)) return "slides";
  if (["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp"].includes(ext)) return "image";
  if (["txt", "md"].includes(ext)) return "text";
  if (mime?.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  return "text";
}

export async function listFiles(): Promise<StoredFile[]> {
  const db = await getDB();
  const all = await db.getAll(STORE);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getFile(id: string): Promise<StoredFile | undefined> {
  const db = await getDB();
  return db.get(STORE, id);
}

export async function saveFile(file: StoredFile): Promise<void> {
  const db = await getDB();
  await db.put(STORE, file);
}

export async function addFromBlob(name: string, blob: Blob, kindHint?: FileKind): Promise<StoredFile> {
  const id = crypto.randomUUID();
  const kind = kindHint ?? fileKindFromName(name, blob.type);
  const now = Date.now();
  const stored: StoredFile = {
    id,
    name,
    kind,
    mime: blob.type || "application/octet-stream",
    size: blob.size,
    createdAt: now,
    updatedAt: now,
    data: blob,
  };
  await saveFile(stored);
  return stored;
}

export async function deleteFile(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE, id);
}

export async function renameFile(id: string, name: string): Promise<void> {
  const f = await getFile(id);
  if (!f) return;
  f.name = name;
  f.updatedAt = Date.now();
  await saveFile(f);
}

export async function updateBlob(id: string, blob: Blob): Promise<void> {
  const f = await getFile(id);
  if (!f) return;
  f.data = blob;
  f.size = blob.size;
  f.updatedAt = Date.now();
  await saveFile(f);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
