// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildObjectPath, checkUploadRequest, cleanFileName, formatBytes, kindFromName, objectPathPattern, sniffKind } from "@/lib/server/content/files";

const bytes = (...parts: (number[] | string)[]) => {
  const out: number[] = [];
  for (const p of parts) out.push(...(typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p));
  return new Uint8Array(out);
};
const ZIP = [0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0];

describe("file type from the bytes", () => {
  it("recognises every allowed kind", () => {
    expect(sniffKind(bytes("%PDF-1.7\n"))).toBe("pdf");
    expect(sniffKind(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniffKind(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(sniffKind(bytes("ID3", [4, 0]))).toBe("mp3");
    expect(sniffKind(bytes([0, 0, 0, 0x20], "ftypisom"))).toBe("mp4");
    expect(sniffKind(bytes(ZIP, "....[Content_Types].xml....word/document.xml"))).toBe("docx");
    expect(sniffKind(bytes(ZIP, "....ppt/slides/slide1.xml"))).toBe("pptx");
    expect(sniffKind(bytes(ZIP, "....xl/workbook.xml"))).toBe("xlsx");
  });

  it("refuses anything else, whatever its name", () => {
    expect(sniffKind(bytes("MZ", [0x90, 0]))).toBeNull(); // a Windows program
    expect(sniffKind(bytes("<html><script>"))).toBeNull();
    expect(sniffKind(bytes(ZIP, "....evil/payload.js"))).toBeNull(); // a zip that isn't an Office file
    expect(sniffKind(new Uint8Array())).toBeNull();
  });
});

describe("upload rules", () => {
  it("checks the name's type and the 50 MB limit before uploading", () => {
    expect(checkUploadRequest("Notes.PDF", 1000)).toEqual({ ok: true, kind: "pdf" });
    expect(checkUploadRequest("photo.jpeg", 10)).toEqual({ ok: true, kind: "jpg" });
    expect(checkUploadRequest("setup.exe", 10).ok).toBe(false);
    expect(checkUploadRequest("big.mp4", 50 * 1024 * 1024 + 1)).toEqual({ ok: false, error: "Files can be up to 50 MB." });
    expect(checkUploadRequest("empty.pdf", 0).ok).toBe(false);
    expect(kindFromName("no-extension")).toBeNull();
  });

  it("builds paths only inside the item's own folder", () => {
    const c = "11111111-1111-4111-8111-111111111111";
    const p = buildObjectPath(c, "pdf", "22222222-2222-4222-8222-222222222222");
    expect(p).toBe(`content/${c}/22222222-2222-4222-8222-222222222222.pdf`);
    expect(objectPathPattern(c).test(p)).toBe(true);
    expect(objectPathPattern(c).test(`content/${c}/../other/x.pdf`)).toBe(false);
    expect(objectPathPattern("33333333-3333-4333-8333-333333333333").test(p)).toBe(false);
  });

  it("keeps display names safe and readable", () => {
    expect(cleanFileName("C:\\Users\\me\\GTO <notes>.pdf")).toBe("GTO notes.pdf");
    expect(cleanFileName("../../etc/passwd")).toBe("passwd");
    expect(cleanFileName("")).toBe("file");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5 MB");
  });
});

// ---- Service, with Supabase mocked -------------------------------------------------

const sb = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  storage: { createSignedUploadUrl: vi.fn(), createSignedUrl: vi.fn(), info: vi.fn(), remove: vi.fn() },
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: sb.rpc, from: sb.from, storage: { from: () => sb.storage } }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { finishUpload, getFileLink, prepareUpload, removeFile } from "@/lib/server/content/file-service";

const C = "11111111-1111-4111-8111-111111111111";
const PATH = `content/${C}/22222222-2222-4222-8222-222222222222.pdf`;
const as = (role: string) => ({ id: "u1", email: null, profile: { id: "u1", role, fullName: "U", academyId: "a", status: "active" } });

describe("file service", () => {
  beforeEach(() => {
    vi.mocked(getActor).mockReset().mockResolvedValue(as("mentor") as never);
    sb.rpc.mockReset().mockResolvedValue({ data: true, error: null });
    sb.storage.createSignedUploadUrl.mockReset().mockResolvedValue({ data: { token: "tok", signedUrl: "u", path: PATH }, error: null });
    sb.storage.createSignedUrl.mockReset().mockResolvedValue({ data: { signedUrl: "https://storage.example/signed" }, error: null });
    sb.storage.info.mockReset().mockResolvedValue({ data: { size: 1234 }, error: null });
    sb.storage.remove.mockReset().mockResolvedValue({ data: [], error: null });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(bytes("%PDF-1.7\n"), { status: 206 })));
  });

  it("students never upload; managers get a one-time URL for a server-built path", async () => {
    vi.mocked(getActor).mockResolvedValue(as("student") as never);
    expect((await prepareUpload(C, "x.pdf", 10)).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    const r = await prepareUpload(C, "GTO notes.pdf", 10);
    expect(r.data?.token).toBe("tok");
    expect(r.data?.path).toMatch(objectPathPattern(C));
    sb.rpc.mockResolvedValueOnce({ data: false, error: null });
    expect((await prepareUpload(C, "x.pdf", 10)).error?.code).toBe("not_found");
  });

  it("attaches a real PDF and removes the file it replaced", async () => {
    sb.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: `content/${C}/33333333-3333-4333-8333-333333333333.pdf`, error: null });
    const r = await finishUpload(C, PATH, "GTO notes.pdf");
    expect(r).toEqual({ ok: true, data: { name: "GTO notes.pdf", size: 1234 } });
    expect(sb.rpc).toHaveBeenLastCalledWith("attach_content_file", { p_content: C, p_path: PATH, p_name: "GTO notes.pdf", p_type: "application/pdf", p_size: 1234 });
    expect(sb.storage.remove).toHaveBeenCalledWith([`content/${C}/33333333-3333-4333-8333-333333333333.pdf`]);
  });

  it("discards an upload whose bytes don't match its name", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(bytes("MZ", [0x90, 0]), { status: 206 })));
    const r = await finishUpload(C, PATH, "notes.pdf");
    expect(r.error?.message).toMatch(/isn't what its name says/);
    expect(sb.storage.remove).toHaveBeenCalledWith([PATH]);
    expect(sb.rpc).not.toHaveBeenCalledWith("attach_content_file", expect.anything());
  });

  it("refuses paths outside the item's folder", async () => {
    expect((await finishUpload(C, "content/44444444-4444-4444-8444-444444444444/22222222-2222-4222-8222-222222222222.pdf", "x.pdf")).error?.code).toBe("validation_error");
  });

  it("opens only through a short-lived link, for items the reader can see", async () => {
    const q = { select: vi.fn(() => q), eq: vi.fn(() => q), maybeSingle: vi.fn(async (): Promise<{ data: { file_path: string } | null; error: null }> => ({ data: { file_path: PATH }, error: null })) };
    sb.from.mockReturnValue(q);
    expect((await getFileLink(C)).data?.url).toBe("https://storage.example/signed");
    expect(sb.storage.createSignedUrl).toHaveBeenCalledWith(PATH, 300);
    q.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect((await getFileLink(C)).error?.code).toBe("not_found");
  });

  it("only a super admin deletes a file", async () => {
    expect((await removeFile(C)).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(as("super_admin") as never);
    sb.rpc.mockResolvedValueOnce({ data: PATH, error: null });
    expect((await removeFile(C)).ok).toBe(true);
    expect(sb.storage.remove).toHaveBeenCalledWith([PATH]);
  });
});
