'use client';
import { useState } from 'react';
import { CameraButton } from './camera-button';
import { api } from '../lib/api';

type Spot = { lat: number; lng: number; accuracy?: number };
function locate(): Promise<Spot> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('This browser cannot read your location.'));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }), () => reject(new Error('Allow location access to add proof.')), { enableHighAccuracy: true, timeout: 20000 });
  });
}

export function ProofPanel({ communityId, act, pending }: { communityId: string; act: (action: string, extra?: any) => void; pending: boolean }) {
  const [photo, setPhoto] = useState<{ file: Blob; url: string; source: 'CAMERA' | 'UPLOAD'; spot: Spot }>();
  const [note, setNote] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function keep(file: Blob, source: 'CAMERA' | 'UPLOAD') {
    setError(''); setBusy(true);
    try { const spot = await locate(); setPhoto({ file, url: URL.createObjectURL(file), source, spot }); }
    catch (reason) { setError((reason as Error).message); } finally { setBusy(false); }
  }
  async function send() {
    if (!photo) return; setError(''); setBusy(true);
    try {
      const body = new FormData(); body.append('file', photo.file, 'after.jpg'); body.append('kind', 'AFTER');
      const media = await api<{ data: { id: string } }>(`/communities/${communityId}/media`, { method: 'POST', body });
      act('submit', { note: note.trim(), afterMediaId: media.data.id, proofLocation: photo.spot, photoSource: photo.source });
    } catch (reason) { setError((reason as Error).message); } finally { setBusy(false); }
  }
  return <div className="card space-y-3 p-5"><h2 className="font-bold">Proof of work</h2>
    <CameraButton onPhoto={(file) => void keep(file, 'CAMERA')}/>
    <label className="block text-sm font-bold">Or upload a photo<input type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(event) => { const file = event.target.files?.[0]; if (file) void keep(file, 'UPLOAD'); }}/></label>
    {photo && <><img src={photo.url} alt="Proof preview" className="w-full rounded-xl"/><p className="text-xs text-muted">Location: {photo.spot.lat.toFixed(5)}, {photo.spot.lng.toFixed(5)}</p></>}
    <textarea className="field min-h-20" aria-label="Work note" placeholder="What did you fix? (at least 10 characters)" value={note} onChange={(event) => setNote(event.target.value)}/>
    {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
    <button type="button" className="btn-primary w-full" disabled={busy || pending || !photo || note.trim().length < 10} onClick={send}>Submit for verification</button></div>;
}
