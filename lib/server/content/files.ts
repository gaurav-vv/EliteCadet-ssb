// Pure rules for file materials (T093, specs.md §8a.4h). The type is decided
// from the file's own bytes, never from its name or the browser's claim.

export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const SIGNED_URL_SECONDS = 300;

export const FILE_KINDS = {
  pdf: { mime: "application/pdf", label: "PDF" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", label: "PowerPoint" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", label: "Excel" },
  png: { mime: "image/png", label: "PNG image" },
  jpg: { mime: "image/jpeg", label: "JPEG image" },
  mp3: { mime: "audio/mpeg", label: "MP3 audio" },
  mp4: { mime: "video/mp4", label: "MP4 video" },
} as const;

export type FileKind = keyof typeof FILE_KINDS;
export const ACCEPT_ATTRIBUTE = ".pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.mp3,.mp4";

/** The kind a file name claims (by extension), or null. */
export function kindFromName(name: string): FileKind | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "jpeg") return "jpg";
  return ext in FILE_KINDS ? (ext as FileKind) : null;
}

export function kindFromMime(mime: string | null | undefined): FileKind | null {
  return (Object.keys(FILE_KINDS) as FileKind[]).find((k) => FILE_KINDS[k].mime === mime) ?? null;
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i] >= 32 && b[i] < 127 ? String.fromCharCode(b[i]) : ".";
  return s;
};

/**
 * What the first bytes of a file really are, or null when it isn't one of the
 * allowed kinds. Office files are ZIP archives; which one is told by the
 * folder names inside ("word/", "ppt/", "xl/"), which appear in the first
 * local file headers.
 */
export function sniffKind(head: Uint8Array): FileKind | null {
  if (startsWith(head, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf"; // %PDF-
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(head, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(head, [0x49, 0x44, 0x33]) || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0 && (head[1] & 0x06) !== 0)) return "mp3"; // ID3 or an MPEG frame
  if (startsWith(head, [0x66, 0x74, 0x79, 0x70], 4)) return "mp4"; // ....ftyp
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04])) {
    const text = ascii(head);
    if (text.includes("word/")) return "docx";
    if (text.includes("ppt/")) return "pptx";
    if (text.includes("xl/")) return "xlsx";
  }
  return null;
}

/** A display name safe to store and show: no paths, no control characters. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").replace(/\s+/g, " ").trim();
  return (cleaned || "file").slice(0, 200);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const objectPathPattern = (contentId: string) => new RegExp(`^content/${contentId}/${UUID}\\.(pdf|docx|pptx|xlsx|png|jpg|mp3|mp4)$`);

export function buildObjectPath(contentId: string, kind: FileKind, id: string = crypto.randomUUID()): string {
  return `content/${contentId}/${id}.${kind}`;
}

/** Checks before an upload is allowed to start (the bucket enforces them too). */
export function checkUploadRequest(name: string, size: number): { ok: true; kind: FileKind } | { ok: false; error: string } {
  const kind = kindFromName(name);
  if (!kind) return { ok: false, error: "Upload a PDF, Word, PowerPoint, Excel, PNG, JPG, MP3 or MP4 file." };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, error: "That file is empty." };
  if (size > MAX_FILE_BYTES) return { ok: false, error: "Files can be up to 50 MB." };
  return { ok: true, kind };
}
