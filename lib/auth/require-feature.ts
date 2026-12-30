import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { features } from './admin';

// Execute the permissions RPC with the caller's token so Supabase verifies the
// session and resolves grants for auth.uid(), independent of client state.
export async function requireFeature(request: Request, feature: keyof typeof features | 'sql-runner') {
  const authorization = request.headers.get('authorization');
  if (!authorization?.match(/^Bearer \S+$/i)) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authorization } },
  });
  const { data, error } = await client.rpc('my_admin_features');
  if (error || !Array.isArray(data) || !data.includes(feature)) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }
}
