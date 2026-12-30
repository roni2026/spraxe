import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const maxBytes = 8 * 1024 * 1024;
const allowedHosts = new Set(['images.pexels.com', 'res.cloudinary.com', 'kybgrsqqvejbvjediowo.supabase.co']);
if (process.env.NEXT_PUBLIC_SUPABASE_URL) allowedHosts.add(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname);

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('url');
  if (!raw) {
    return NextResponse.json({ error: 'Missing url' }, { status: 400 });
  }

  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid url' }, { status: 400 });
  }

  if (u.protocol !== 'https:' || u.username || u.password || u.port || !allowedHosts.has(u.hostname)) {
    return NextResponse.json({ error: 'Unsupported image source' }, { status: 403 });
  }

  // Abort slow upstreams so the client-side fallback fires quickly instead of
  // hanging on a dead/expiring hotlink (e.g. gstatic thumbnails).
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const upstream = await fetch(u.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': u.origin + '/',
      },
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const contentType = upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (!contentType || !/^image\/(png|jpeg|gif|webp|avif)$/.test(contentType) || !upstream.body) {
      return NextResponse.json({ error: 'Not an image' }, { status: 415 });
    }
    const reader = upstream.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return NextResponse.json({ error: 'Image too large' }, { status: 413 });
      }
      chunks.push(value);
    }
    const bodyBuffer = Buffer.concat(chunks);

    // Reject the tiny 1x1 tracking/placeholder GIF that hosts like Google
    // gstatic return once a cached-thumbnail token has expired. Treating it as
    // a failure lets the component fall back / show its placeholder instead of
    // rendering an invisible pixel.
    if (bodyBuffer.byteLength <= 64) {
      return NextResponse.json({ error: 'Expired or empty image' }, { status: 404 });
    }

    return new NextResponse(bodyBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Upstream fetch failed' }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
