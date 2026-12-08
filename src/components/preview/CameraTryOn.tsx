import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, ScanLine, SunDim } from 'lucide-react';
import type { Category, DesignElement, PrintArea, Size } from '../../types';
import { GarmentView } from '../products/GarmentView';
import { BODY_AREA_HINT } from '../../data/silhouettes';
import { DemoBadge } from '../common/States';

const SIZE_SCALE: Record<Size, number> = { XS: 0.88, S: 0.94, M: 1, L: 1.06, XL: 1.12, XXL: 1.18 };

/** Where the overlay sits inside the body guide frame, per garment type (FR-39/40). */
const PLACEMENT: Record<Category, { top: number; height: number }> = {
  tshirt: { top: 22, height: 62 },
  hoodie: { top: 16, height: 72 },
  trousers: { top: 40, height: 60 },
  jumpsuit: { top: 18, height: 82 },
};

export type CameraFailure = 'denied' | 'unavailable';

interface Props {
  category: Category;
  colourHex: string;
  garmentName: string;
  elements: DesignElement[];
  printArea: PrintArea;
  size: Size;
  onFailure: (kind: CameraFailure) => void;
  onLowFps: () => void;
}

type Tracking = 'starting' | 'searching' | 'tracking' | 'lost' | 'hidden';

/**
 * Live camera try-on. The camera stream stays on the device: frames are only drawn to the
 * <video> element and sampled locally for brightness — nothing is recorded, stored or uploaded (NFR-16).
 * Body tracking would come from the AR SDK (Snap Camera Kit); here it is simulated with a body guide frame.
 */
export function CameraTryOn({ category, colourHex, garmentName, elements, printArea, size, onFailure, onLowFps }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [tracking, setTracking] = useState<Tracking>('starting');
  const [lowLight, setLowLight] = useState(false);
  const [fps, setFps] = useState(0);
  const lostTimer = useRef<number | null>(null);
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;
  const onLowFpsRef = useRef(onLowFps);
  onLowFpsRef.current = onLowFps;

  // open camera; always release it on unmount (FR-45)
  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      onFailureRef.current('unavailable');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
        setTracking('searching');
        window.setTimeout(() => !cancelled && setTracking((t) => (t === 'searching' ? 'tracking' : t)), 1500);
      })
      .catch((err: DOMException) => {
        if (cancelled) return;
        onFailureRef.current(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'unavailable');
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (lostTimer.current) window.clearTimeout(lostTimer.current);
    };
  }, []);

  // on-device brightness sampling (low-light guidance, FR-43) + frame-rate monitor (AF5)
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 18;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let frames = 0;
    let lowSince: number | null = null;
    let raf = 0;
    const tick = () => {
      frames++;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const sampler = window.setInterval(() => {
      const v = videoRef.current;
      if (v && ctx && v.readyState >= 2) {
        ctx.drawImage(v, 0, 0, 32, 18);
        const d = ctx.getImageData(0, 0, 32, 18).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        setLowLight(sum / (d.length / 4) < 45);
      }
      const f = frames;
      frames = 0;
      setFps(f);
      if (f < 15 && document.visibilityState === 'visible') {
        lowSince = lowSince ?? Date.now();
        if (Date.now() - lowSince > 5000) {
          onLowFpsRef.current();
          lowSince = null;
        }
      } else lowSince = null;
    }, 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(sampler);
    };
  }, []);

  const simulateLoss = () => {
    setTracking('lost');
    // FR-43: hide the overlay after 2 seconds without tracking
    lostTimer.current = window.setTimeout(() => setTracking((t) => (t === 'lost' ? 'hidden' : t)), 2000);
  };
  const resume = () => {
    if (lostTimer.current) window.clearTimeout(lostTimer.current);
    setTracking('tracking');
  };

  const place = PLACEMENT[category];
  const scale = SIZE_SCALE[size];
  const overlayVisible = tracking === 'tracking' || tracking === 'lost';

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-inverse-surface sm:aspect-video">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" aria-label="Live camera feed (shown on this device only)" />
        {/* body guide frame */}
        <div className="pointer-events-none absolute inset-y-[4%] left-1/2 aspect-[1/2] -translate-x-1/2 border border-dashed border-white/40">
          {overlayVisible && (
            <div
              className="absolute left-1/2 -translate-x-1/2 transition-all duration-300"
              style={{ top: `${place.top - ((scale - 1) * place.height) / 2}%`, height: `${place.height * scale}%`, opacity: tracking === 'lost' ? 0.5 : 0.92 }}
            >
              <GarmentView category={category} colourHex={colourHex} elements={elements} printArea={printArea} title={`${garmentName} overlay, size ${size}`} className="h-full w-auto" />
            </div>
          )}
        </div>
        {tracking === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-body-sm text-white">
            <Loader2 className="animate-spin" size={18} aria-hidden /> Starting camera…
          </div>
        )}
        {(tracking === 'searching' || tracking === 'hidden') && (
          <div role="status" className="absolute inset-x-4 top-4 flex items-center gap-2 bg-black/70 px-3 py-2 text-body-sm text-white">
            <ScanLine size={16} aria-hidden />
            {tracking === 'hidden' ? `Tracking lost — bring your ${BODY_AREA_HINT[category]} back into the frame.` : `Keep your ${BODY_AREA_HINT[category]} inside the dashed frame.`}
          </div>
        )}
        {lowLight && tracking !== 'starting' && (
          <div role="status" className="absolute inset-x-4 top-16 flex items-center gap-2 bg-black/70 px-3 py-2 text-body-sm text-white">
            <SunDim size={16} aria-hidden /> Low light — move somewhere brighter for accurate tracking.
          </div>
        )}
        <p className="label-caps absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/75 px-3 py-2 text-center text-white">
          <AlertTriangle size={14} aria-hidden /> Preview only. Actual size may differ.
        </p>
        <span className="label-micro absolute right-3 top-3 bg-black/60 px-2 py-1 text-white" aria-hidden>
          {fps} fps
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-body-sm text-secondary">
        <DemoBadge>Simulated body tracking</DemoBadge>
        <span>Real body tracking requires an AR SDK (Snap Camera Kit).</span>
        {tracking === 'tracking' && (
          <button type="button" className="btn-text min-h-8" onClick={simulateLoss}>
            Simulate tracking loss
          </button>
        )}
        {(tracking === 'lost' || tracking === 'hidden') && (
          <button type="button" className="btn-text min-h-8" onClick={resume}>
            Simulate tracking regained
          </button>
        )}
      </div>
    </div>
  );
}
