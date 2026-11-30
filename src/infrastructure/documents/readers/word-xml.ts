import { DOMParser } from "@xmldom/xmldom";
import { FileReadError } from "@/core/domain/errors";

const WORD_NAMESPACES = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
]);

export function elements(node: Element): Element[] {
  return Array.from(node.childNodes).filter(
    (child): child is Element => child.nodeType === 1,
  );
}

export function wordName(node: Element): string | null {
  return WORD_NAMESPACES.has(node.namespaceURI ?? "") ? node.localName : null;
}

export function child(node: Element | undefined, name: string): Element | undefined {
  return node && elements(node).find((element) => wordName(element) === name);
}

export function attribute(node: Element | undefined, name = "val"): string | undefined {
  return node?.getAttributeNS(node.namespaceURI, name) || undefined;
}

export function wordRoot(xml: string, name: string): Element {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new FileReadError();
  const invalid = () => {
    throw new FileReadError();
  };
  const document = new DOMParser({
    errorHandler: { warning: invalid, error: invalid, fatalError: invalid },
  }).parseFromString(xml, "application/xml");
  if (!document.documentElement || wordName(document.documentElement) !== name)
    throw new FileReadError();
  return document.documentElement;
}
