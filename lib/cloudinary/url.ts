// Shared Cloudinary delivery helpers (safe for client + server).
// Used by SafeImage and by gallery preloaders so we never re-download full originals.

const CLOUDINARY_CLOUD = (process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '').trim();

export function isCloudinaryEnabled(): boolean {
  return CLOUDINARY_CLOUD.length > 0;
}

export function isCloudinaryUploadUrl(src: string): boolean {
  try {
    const u = new URL(src);
    return u.hostname === 'res.cloudinary.com' && u.pathname.includes('/image/upload/');
  } catch {
    return false;
  }
}

/**
 * Build a delivery URL with f_auto/q_auto/c_limit (and optional width).
 * - Native upload URLs: inject transform after /image/upload/
 * - Other remote URLs: Cloudinary Fetch
 * - If Cloudinary is not configured: return the original URL unchanged
 */
export function buildCloudinaryUrl(originalUrl: string, width?: number): string {
  return deliveryUrl(originalUrl, isCloudinaryUploadUrl(originalUrl), width);
}

function deliveryUrl(originalUrl: string, upload: boolean, width?: number): string {
  if (!originalUrl || (!CLOUDINARY_CLOUD && !upload)) return originalUrl;

  const transforms = ['f_auto', 'q_auto', 'c_limit'];
  if (width && Number.isFinite(width)) transforms.push(`w_${Math.round(width)}`);
  const t = transforms.join(',');

  if (upload) {
    // Avoid double-injecting transforms if a caller already transformed the URL.
    if (/\/image\/upload\/[^/]*f_auto/.test(originalUrl)) {
      if (width && !/\/w_\d+/.test(originalUrl)) {
        return originalUrl.replace(/\/image\/upload\/([^/]+)\//, (m, existing) => {
          if (String(existing).includes(`w_${Math.round(width)}`)) return m;
          return `/image/upload/${existing},w_${Math.round(width)}/`;
        });
      }
      return originalUrl;
    }
    return originalUrl.replace('/image/upload/', `/image/upload/${t}/`);
  }

  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/image/fetch/${t}/${encodeURIComponent(originalUrl)}`;
}

export function buildCloudinarySrcSet(originalUrl: string, widths: number[]): string {
  const upload = isCloudinaryUploadUrl(originalUrl);
  return widths.map((w) => `${deliveryUrl(originalUrl, upload, w)} ${w}w`).join(', ');
}

// Warm one display-size image only on thumbnail intent.
export function preloadImages(urls: string[], width = 828): void {
  if (typeof window === 'undefined') return;
  const seen = new Set<string>();

  const warm = (src: string) => {
    if (!src || seen.has(src)) return;
    seen.add(src);
    try {
      const img = new window.Image();
      img.decoding = 'async';
      // fetchPriority is supported in modern browsers; ignore if not.
      try {
        (img as any).fetchPriority = 'low';
      } catch {}
      img.src = src;
    } catch {
      // ignore
    }
  };

  if ((navigator as any).connection?.saveData) return;
  for (const raw of urls) if (raw) warm(buildCloudinaryUrl(raw, width));
}

// Match the product gallery's responsive request on hover or touch intent.
// Only warm transformed CDN assets, never a potentially large raw upload.
export const gallerySizes = '(max-width: 1024px) 100vw, 50vw';
export const responsiveWidths = [96, 256, 512, 828, 1280, 1920];
export function warmGalleryImage(src?: string) {
  if (!src || typeof window === 'undefined' || (navigator as any).connection?.saveData) return;
  if (!isCloudinaryUploadUrl(src) && !(isCloudinaryEnabled() && /^https?:\/\//.test(src))) return;
  const image = new Image();
  image.sizes = gallerySizes;
  image.srcset = buildCloudinarySrcSet(src, responsiveWidths);
}
