import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { panelAccess } from '../lib/auth/panel-access';

function check(email: string, code = 'PGRST202', confirmed = true, id = 'manager') {
  const client = {
    rpc: async () => ({ data: [], error: code ? { code } : null }),
    auth: { getUser: async () => ({
      data: { user: { email, id, email_confirmed_at: confirmed ? '2025-01-01' : null } },
    }) },
  } as unknown as SupabaseClient;
  return panelAccess(client, 'manager');
}

test('missing function permits limited navigation for confirmed managers', async () => {
  for (const email of ['roni@spraxe.com', 'yeamin@spraxe.com']) {
    const { keys } = await check(email);
    assert(keys.includes('legacy-dashboard'));
    assert(!keys.includes('access'));
    assert(!keys.includes('sql-runner'));
  }
});

test('other users, unconfirmed accounts and changed sessions receive no permissions', async () => {
  assert.deepEqual((await check('staff@example.org')).keys, []);
  assert.deepEqual((await check('roni@spraxe.com', 'PGRST202', false)).keys, []);
  assert.deepEqual((await check('roni@spraxe.com', 'PGRST202', true, 'other')).keys, []);
});

test('empty grants and permission errors never activate recovery', async () => {
  assert.deepEqual(await check('roni@spraxe.com', ''), { keys: [], unavailable: false });
  assert.deepEqual(await check('roni@spraxe.com', '42501'), { keys: [], unavailable: true });
});
