export const consentVersion = "private-storage-v1";

export class UploadError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const signatures: Record<string, number[]> = {
  "image/png": [137, 80, 78, 71, 13, 10, 26, 10],
  "image/jpeg": [255, 216, 255],
  "application/pdf": [37, 80, 68, 70, 45],
};

export async function parseSubmission(req: Request, limitMiB: number) {
  const contentType = req.headers.get("content-type") || "";
  if (!req.body || !contentType.toLowerCase().startsWith("multipart/form-data;")) {
    throw new UploadError("Файлтай хүсэлт илгээнэ үү.", 415);
  }
  const maxBytes = limitMiB * 1024 * 1024;
  const maxBody = maxBytes + 64 * 1024;
  const tooLarge = () => new UploadError(`Файлын нийт хэмжээ ${limitMiB} MiB-ээс их байна.`, 413);
  if (Number(req.headers.get("content-length")) > maxBody) throw tooLarge();

  const reader = req.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBody) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(new Uint8Array(value));
  }
  let form: FormData;
  try {
    form = await new Response(new Blob(chunks), { headers: { "Content-Type": contentType } }).formData();
  } catch {
    throw new UploadError("Файлтай хүсэлтийг уншиж чадсангүй.");
  }
  const id = form.get("id");
  const type = form.get("type");
  const question = form.get("question") ?? "";
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
      (type !== "rental" && type !== "labor") || typeof question !== "string" || question.length > 500) {
    throw new UploadError("Гэрээний мэдээлэл буруу байна.");
  }
  if (form.get("consent") !== consentVersion) throw new UploadError("Хадгалах зөвшөөрөл шаардлагатай.");
  const entries = form.getAll("files");
  if (!entries.length || entries.length > 20) throw new UploadError("1–20 файл сонгоно уу.");
  const files = [];
  let fileBytes = 0;
  for (const entry of entries) {
    if (typeof entry === "string" || !entry.name.trim() || entry.name.length > 255 || !Object.hasOwn(signatures, entry.type)) {
      throw new UploadError("PDF, JPG эсвэл PNG файл сонгоно уу.");
    }
    fileBytes += entry.size;
    if (fileBytes > maxBytes) throw tooLarge();
    const bytes = Buffer.from(await entry.arrayBuffer());
    if (!signatures[entry.type].every((byte, index) => bytes[index] === byte)) {
      throw new UploadError("Файлын агуулга сонгосон төрөлтэй таарахгүй байна.");
    }
    files.push({ name: entry.name, type: entry.type, data: bytes.toString("base64") });
  }
  return { id, contract_type: type, question, consent_version: consentVersion, files };
}
