'use client';
import { useEffect, useRef, useState } from 'react';

export function CameraButton({ onPhoto }: { onPhoto: (file: File) => void }) {
  const video = useRef<HTMLVideoElement>(null); const [stream, setStream] = useState<MediaStream>(); const [error, setError] = useState('');
  useEffect(() => { if (video.current && stream) video.current.srcObject = stream; return () => stream?.getTracks().forEach((track) => track.stop()); }, [stream]);
  async function open() {
    setError('');
    try { setStream(await navigator.mediaDevices.getUserMedia({ video: true })); }
    catch (reason) {
      const name = (reason as Error).name;
      setError(name === 'NotAllowedError' ? 'Camera is blocked. Click the icon left of the address bar, allow the camera, then retry.' : name === 'NotFoundError' ? 'No camera was found on this device. Upload a photo instead.' : name === 'NotReadableError' ? 'Another app is using the camera. Close it and retry.' : 'Camera could not start (' + name + '). Open the site as http://localhost:3000 or over HTTPS, or upload a photo.');
    }
  }
  function capture() {
    const view = video.current; if (!view?.videoWidth) return;
    const scale = Math.min(1, 1600 / view.videoWidth); const canvas = document.createElement('canvas'); canvas.width = view.videoWidth * scale; canvas.height = view.videoHeight * scale;
    canvas.getContext('2d')!.drawImage(view, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => { if (blob) { onPhoto(new File([blob], 'camera.jpg', { type: 'image/jpeg' })); setStream(undefined); } }, 'image/jpeg', 0.85);
  }
  return <div className="space-y-2"><button type="button" className="btn-primary w-full" onClick={open}>Take live photo</button>
    {stream && <><video ref={video} autoPlay playsInline muted className="w-full rounded-xl"/><button type="button" className="btn-secondary w-full" onClick={capture}>Capture</button></>}
    {error && <p className="text-sm text-red-700" role="alert">{error}</p>}</div>;
}
