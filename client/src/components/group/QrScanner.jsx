import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import jsQR from 'jsqr';
import { Button } from '../ui';

/** Phone camera. Uses BarcodeDetector when the browser has it, otherwise jsQR. */
export default function QrScanner({ onScan, onClose }) {
  const { t } = useTranslation();
  const videoRef = useRef(null);
  const scanRef = useRef(onScan);
  const [problem, setProblem] = useState('');
  scanRef.current = onScan;

  useEffect(() => {
    const video = videoRef.current;
    let stream;
    let timer;
    let stopped = false;
    const canvas = document.createElement('canvas');
    let detector = null;
    try {
      if (typeof window.BarcodeDetector === 'function') detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    } catch {
      detector = null;
    }

    const stopTracks = () => {
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
    };

    const readFrame = async () => {
      if (stopped || !video || video.readyState < 2) return;
      if (detector) {
        const codes = await detector.detect(video);
        if (codes[0]?.rawValue) scanRef.current(codes[0].rawValue);
        return;
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(video, 0, 0);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(image.data, image.width, image.height);
      if (code?.data) scanRef.current(code.data);
    };

    const loop = async () => {
      if (stopped) return;
      if (!document.hidden && stream) {
        try {
          await readFrame();
        } catch {
          /* a single frame can fail while the camera is starting */
        }
      }
      timer = setTimeout(loop, 200);
    };

    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setProblem('none');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        video.srcObject = stream;
        await video.play();
        setProblem('');
        loop();
      } catch (err) {
        setProblem(err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' ? 'denied' : 'none');
      }
    };

    const onHide = () => {
      if (document.hidden) stopTracks();
      else if (!stopped) open();
    };

    open();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
      stopTracks();
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} className="aspect-[3/4] w-full object-cover sm:aspect-video" playsInline muted />
      </div>
      {problem && <p className="text-sm text-red-800">{t(problem === 'denied' ? 'groups.dashboard.cameraDenied' : 'groups.dashboard.noCamera')}</p>}
      <Button type="button" className="btn-secondary w-full" onClick={onClose}>{t('groups.dashboard.closeScanner')}</Button>
    </div>
  );
}
