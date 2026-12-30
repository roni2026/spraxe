// Script elements are parsed as raw HTML even when their type is JSON-LD.
export function jsonLdText(data: unknown) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
