// Keep only the selected URLs, leaving decoded pixel storage to the browser.
// The original asset (not the product ID) distinguishes colors and gallery slides.
const previews = new Map<string, string>();

export function rememberPreview(source: string, image: HTMLImageElement) {
  if (!image.naturalWidth || !image.currentSrc) return;
  const key = source.trim();
  previews.delete(key);
  previews.set(key, image.currentSrc);
  if (previews.size > 80) {
    const oldest = previews.keys().next().value;
    if (oldest !== undefined) previews.delete(oldest);
  }
}

export function galleryPreview(source: string) {
  return previews.get(source.trim());
}
