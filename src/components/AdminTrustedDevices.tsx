import {useEffect,useState,type FormEvent} from 'react';
import {apiAdminTrustedDevices,apiRevokeAdminDevice,type AdminTrustedDevice} from '../services/api';

export default function AdminTrustedDevices({onCurrentRevoked}:{onCurrentRevoked:()=>void}){
  const [devices,setDevices]=useState<AdminTrustedDevice[]>([]);
  const [enabled,setEnabled]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[selected,setSelected]=useState<AdminTrustedDevice|null>(null);
  const [password,setPassword]=useState(''),[otp,setOtp]=useState(''),[pin,setPin]=useState('');
  async function refresh(){
    setLoading(true);setError('');
    try{const data=await apiAdminTrustedDevices();setDevices(data.devices);setEnabled(data.enabled);}
    catch{setError('Could not load trusted devices.');}finally{setLoading(false);}
  }
  useEffect(()=>{void refresh();},[]);
  function reset(){setSelected(null);setPassword('');setOtp('');setPin('');setError('');}
  async function revoke(e:FormEvent){
    e.preventDefault();if(!selected||busy)return;setBusy(true);setError('');
    try{const result=await apiRevokeAdminDevice(selected.id,password,otp,pin);reset();if(result.currentRevoked){onCurrentRevoked();return;}await refresh();}
    catch(e){setError(e instanceof Error?e.message:'Could not revoke device.');setOtp('');setPin('');}
    finally{setBusy(false);}
  }
  return <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
    <h3 className="text-xl font-semibold">Security · Trusted devices</h3>
    <p className="text-sm text-slate-600">Trusted devices can sign in with your admin password for up to 30 days. Revoking one also ends its active admin sessions.</p>
    {loading?<p role="status">Loading devices…</p>:!enabled?<p>Configure the Authenticator and security PIN on the server to enable device trust.</p>:devices.length===0?<p>No trusted devices yet.</p>:<ul className="space-y-3">{devices.map(d=><li key={d.id} className="rounded-xl border border-slate-200 p-3 space-y-2"><p className="break-words text-sm font-medium">{d.userAgent} {d.current?'· This browser':''}</p><p className="text-xs text-slate-500">Last used: {new Date(d.lastUsedAt).toLocaleString()} · Expires: {new Date(d.expiresAt).toLocaleString()}</p><button type="button" disabled={busy} onClick={()=>{reset();setSelected(d);}} className="text-sm font-semibold text-red-700">Revoke access</button></li>)}</ul>}
    {selected&&<form onSubmit={revoke} className="space-y-3 rounded-xl border border-slate-200 p-4">
      <p className="font-medium">Confirm removal{selected.current?' of this browser (you will be signed out)':''}</p>
      <label className="block text-sm">Admin password<input className="block w-full border rounded p-2 mt-1" required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label className="block text-sm">Fresh Authenticator code<input className="block w-full border rounded p-2 mt-1" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/></label>
      <label className="block text-sm">Admin PIN<input className="block w-full border rounded p-2 mt-1" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric" type="password" autoComplete="off" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/></label>
      <button type="submit" disabled={busy} className="bg-red-700 text-white rounded px-3 py-2">{busy?'Revoking…':'Confirm revoke'}</button><button type="button" disabled={busy} onClick={reset} className="ml-3">Cancel</button>
    </form>}
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
