export const DOCUMENT_TYPES = ["pdf", "docx"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type DetectedDocument = DocumentType | "ole";

export function detectDocumentType(bytes: Uint8Array): DetectedDocument | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 4 && view.getUint32(0, true) === 0x04034b50) return "docx";
  if (
    bytes.length >= 8 &&
    view.getUint32(0) === 0xd0cf11e0 &&
    view.getUint32(4) === 0xa1b11ae1
  )
    return "ole";
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  return /%PDF-\d\.\d/.test(head) ? "pdf" : null;
}
