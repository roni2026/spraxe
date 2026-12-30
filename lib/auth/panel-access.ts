import type { SupabaseClient } from '@supabase/supabase-js';
import { features } from './admin';

type PanelAccess = { keys: string[]; unavailable: boolean };
const unavailable = { keys: [], unavailable: true };

// Navigation only. Never use this fallback for server/API authorization.
// All data requests still use the signed-in user's ordinary RLS policies.
export async function panelAccess(client: SupabaseClient, userId: string): Promise<PanelAccess> {
  try {
    const { data, error } = await client.rpc('my_admin_features');
    if (!error) {
      return Array.isArray(data) && data.every(key => typeof key === 'string')
        ? { keys: data, unavailable: false }
        : unavailable;
    }
    if (error.code !== 'PGRST202') return unavailable;

    // Only a missing function enables compatibility with pre-migration stores.
    // Query Auth directly instead of trusting local session or profile fields.
    const result = await client.auth.getUser();
    const user = result.data.user;
    if (result.error || !user || user.id !== userId) return unavailable;
    const manager = user.email_confirmed_at && !user.is_anonymous &&
      ['roni@spraxe.com', 'yeamin@spraxe.com'].includes(user.email?.toLowerCase() ?? '');
    return { keys: manager ? ['legacy-dashboard', ...Object.keys(features)] : [], unavailable: false };
  } catch {
    return unavailable;
  }
}
