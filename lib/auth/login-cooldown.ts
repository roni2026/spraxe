// Extra feedback for repeated attempts on this device. Supabase enforces the
// authoritative limits on its own hosted Auth endpoints.
export function checkLoginCooldown(channel: 'password' | 'sms' | 'code') {
  const key = 'spraxe.auth.' + channel;
  const now = Date.now();
  const duration = channel === 'sms' ? 60_000 : 5 * 60_000;
  const max = channel === 'sms' ? 1 : 8;
  let attempts: number[];
  try {
    attempts = JSON.parse(localStorage.getItem(key) || '[]')
      .filter((time:number) => Number.isFinite(time) && time <= now && now - time < duration);
    if (attempts.length < max) localStorage.setItem(key, JSON.stringify([...attempts, now]));
  } catch { return; }
  if (attempts.length >= max) {
    throw new Error('Please wait ' + Math.ceil((duration - now + attempts[0])/1000) + ' seconds before trying again.');
  }
}

export function clearLoginCooldown(channel: 'password' | 'code') {
  try { localStorage.removeItem('spraxe.auth.' + channel); } catch {}
}
