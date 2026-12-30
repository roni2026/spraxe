import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createServerSupabase } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// Mint a short-lived signature so the browser can upload directly to Cloudinary.
// Gated to authenticated users (admins/sellers uploading catalog images, and
// customers attaching images to support tickets). The API secret stays server-side.
export async function POST(req: Request) {
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!apiKey || !apiSecret || !cloudName) {
    return NextResponse.json(
      { error: 'Cloudinary env vars missing (CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET / NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME).' },
      { status: 500 },
    );
  }

  const authorization = req.headers.get('authorization') || '';
  const token = authorization.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: { user } } = await createServerSupabase().auth.getUser(token);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const body = await req.json().catch(() => null);
  const clean = String(body?.folder || '');
  let allowed = false;
  if (/^support\/[a-zA-Z0-9_-]+$/.test(clean)) {
    const ticket = await client.from('support_tickets').select('id').eq('id', clean.split('/')[1]).eq('user_id', user.id).maybeSingle();
    allowed = !!ticket.data;
  } else {
    const { data } = await client.rpc('my_admin_features');
    const keys: string[] = Array.isArray(data) ? data : [];
    if (clean === 'feature-image') allowed = keys.includes('featured');
    if (/^blog-images\/blog\/[a-zA-Z0-9_-]+\/(cover|inline)$/.test(clean)) allowed = keys.includes('blogs');
    if (clean === 'product-images') {
      allowed = keys.includes('inventory') || keys.includes('products');
      if (!allowed) {
        const profile = await client.from('profiles').select('role,seller_status').eq('id', user.id).maybeSingle();
        allowed = profile.data?.role === 'seller' && profile.data.seller_status !== 'rejected';
      }
    }
  }
  if (!allowed) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  const folder = `spraxe/${clean}`;
  const timestamp = Math.floor(Date.now() / 1000);

  // Cloudinary signs the sorted, &-joined params (excluding file/api_key).
  const toSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');

  return NextResponse.json({ signature, timestamp, apiKey, cloudName, folder });
}
