import { DOCX_MIME_TYPE } from "@/core/domain/document-type";
import {
  FileReadError,
  UnsupportedFileError,
  ValidationError,
} from "@/core/domain/errors";

const MAX_XML_BYTES = 2 * 1024 * 1024;
const XML_PARTS = new Set([
  "[Content_Types].xml",
  "word/document.xml",
  "word/numbering.xml",
  "word/styles.xml",
]);

async function inflatePart(data: Uint8Array, size: number) {
  const source = new Blob([Uint8Array.from(data)]);
  const reader = source
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"))
    .getReader();
  const output = new Uint8Array(size);
  let offset = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.byteLength > size) throw new FileReadError();
      output.set(value, offset);
      offset += value.byteLength;
    }
    if (offset !== size) throw new FileReadError();
    return output;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

export async function readDocxParts(bytes: Uint8Array): Promise<Map<string, string>> {
  const zip = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const read32 = (offset: number) => zip.getUint32(offset, true);
  const read16 = (offset: number) => zip.getUint16(offset, true);
  const parts = new Map<string, string>();
  let end = zip.byteLength - 22;
  const firstPossibleEnd = Math.max(0, end - 65535);
  while (end >= firstPossibleEnd) {
    if (read32(end) === 0x06054b50 && end + 22 + read16(end + 20) === zip.byteLength)
      break;
    end--;
  }
  if (end < firstPossibleEnd || read32(end + 4) !== 0) throw new FileReadError();

  const entries = read16(end + 10);
  const start = read32(end + 16);
  if (entries > 2_000 || start + read32(end + 12) > end) throw new FileReadError();
  let offset = start;
  for (let entry = 0; entry < entries; entry++) {
    if (offset + 46 > end || read32(offset) !== 0x02014b50) throw new FileReadError();
    const flags = read16(offset + 8);
    const method = read16(offset + 10);
    const compressedSize = read32(offset + 20);
    const size = read32(offset + 24);
    const nameLength = read16(offset + 28);
    const local = read32(offset + 42);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + read16(offset + 30) + read16(offset + 32);
    if (offset > end) throw new FileReadError();
    if (!XML_PARTS.has(name)) continue;
    if (flags & 1)
      throw new ValidationError(
        "O documento está protegido por senha. Envie uma cópia desbloqueada.",
      );
    if (size > MAX_XML_BYTES)
      throw new ValidationError(
        "A estrutura do Word é grande demais. Envie apenas o trecho da atividade.",
      );
    if (parts.has(name) || local + 30 > start || read32(local) !== 0x04034b50)
      throw new FileReadError();

    const dataStart = local + 30 + read16(local + 26) + read16(local + 28);
    if (dataStart + compressedSize > start || (method !== 0 && method !== 8))
      throw new FileReadError();
    const data = bytes.subarray(dataStart, dataStart + compressedSize);
    const xml = method === 0 ? data : await inflatePart(data, size);
    if (xml.length !== size) throw new FileReadError();
    parts.set(name, decoder.decode(xml));
  }

  const documentType = DOCX_MIME_TYPE.replace(/\.document$/, ".document.main+xml");
  if (
    !parts.has("word/document.xml") ||
    !parts.get("[Content_Types].xml")?.includes(documentType)
  ) {
    throw new UnsupportedFileError("o conteúdo do arquivo não é um documento .docx");
  }
  return parts;
}
