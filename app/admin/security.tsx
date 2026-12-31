'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';

export function AdminSecurity({challenge=false}:{challenge?:boolean}) {
  const [factor,setFactor]=useState('');
  const [qr,setQr]=useState('');
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    supabase.auth.mfa.listFactors().then(({data,error}:{data:{totp:{id:string}[]}|null;error:unknown})=>{
      if (!active) return;
      const id=data?.totp[0]?.id;
      if (error || (challenge && !id)) setError('Unable to load your authenticator. Refresh to retry.');
      else setFactor(id || '');
      setBusy(false);
    });
    return ()=>{active=false};
  },[challenge]);
  async function submit(){
    setBusy(true); setError('');
    try {
      if (!factor) {
        const result=await supabase.auth.mfa.enroll({factorType:'totp',issuer:'Spraxe',friendlyName:'Spraxe '+Date.now()});
        if (result.error) throw result.error;
        setFactor(result.data.id); setQr(result.data.totp.qr_code);
      } else {
        const result=await supabase.auth.mfa.challengeAndVerify({factorId:factor,code});
        if (result.error) throw result.error;
        window.location.replace('/admin');
      }
    } catch {
      setError(factor?'Check your six-digit code and try again.':'Could not start setup. Check that authenticator apps are enabled in Supabase.');
    } finally {setBusy(false)}
  }
  const enabled=factor && !qr && !challenge;
  return <main className="mx-auto max-w-md space-y-5 p-6 pt-16">
    <Link href={challenge?'/':'/admin'} className="underline">{challenge?'Back to store':'Dashboard'}</Link>
    <h1 className="text-2xl font-bold">Two-step verification</h1>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {enabled?<p>Your authenticator is connected.</p>:<form className="space-y-4" onSubmit={e=>{e.preventDefault();void submit()}}>
      {qr && <><p>Scan this private code with your authenticator app. Keep a secure backup of your authenticator.</p>
        <img alt="Authenticator setup QR" src={qr} width={240} height={240}/></>}
      {factor?<label className="block">Authenticator code
        <input className="mt-2 block w-full rounded border p-3" autoComplete="one-time-code" inputMode="numeric"
          pattern="[0-9]{6}" required maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/></label>:
        !challenge && <p>Use a time-based code from an authenticator app to confirm admin sign-ins.</p>}
      <button className="rounded bg-blue-900 px-4 py-3 text-white disabled:opacity-50" disabled={busy||(!factor&&(challenge||!!error))}>
        {busy?'Please wait…':factor?'Verify code':'Connect authenticator'}</button>
    </form>}
  </main>
}
