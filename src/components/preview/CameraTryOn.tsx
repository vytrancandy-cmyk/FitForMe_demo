import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Gauge, Loader2, ScanLine, SunDim, X } from 'lucide-react';
import type { Category, DesignElement, PrintArea, Size } from '../../types';
import { GarmentView } from '../products/GarmentView';
import { BODY_AREA_HINT } from '../../data/silhouettes';
import { DemoBadge } from '../common/States';
import { t } from '../../i18n';

const SIZE_SCALE: Record<Size, number> = { XS: 0.88, S: 0.94, M: 1, L: 1.06, XL: 1.12, XXL: 1.18 };

/** Where the overlay sits inside the body guide frame, per garment type (FR-39/40). */
const PLACEMENT: Record<Category, { top: number; height: number }> = {
  tshirt: { top: 22, height: 62 },
  hoodie: { top: 16, height: 72 },
  trousers: { top: 40, height: 60 },
  jumpsuit: { top: 18, height: 82 },
};

/** UC-05 AF1 (permission denied), AF3 (camera or AR unavailable). */
export type CameraFailure = 'denied' | 'unavailable' | 'ar';

const MIN_FPS = 15; // UC-05 AF5
const LOW_FPS_SECONDS = 3; // consecutive seconds below MIN_FPS before offering the 3D preview
const FIRST_FRAME_TIMEOUT_MS = 6000; // no video frames after the stream opened → AR failure
const DARK_LEVEL = 40; // average brightness (0–255) that counts as low light
const BRIGHT_LEVEL = 55; // brightness that clears the warning (hysteresis avoids flicker)
const DARK_SECONDS = 3;

interface Props {
  category: Category;
  colourHex: string;
  garmentName: string;
  elements: DesignElement[];
  printArea: PrintArea;
  size: Size;
  onFailure: (kind: CameraFailure) => void;
  /** Leave try-on and return to the unchanged 3D preview. */
  onBackToPreview: () => void;
}

type Tracking = 'starting' | 'searching' | 'tracking' | 'lost' | 'hidden';
type VideoWithFrameCallback = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number; cancelVideoFrameCallback?: (id: number) => void };

/**
 * Live camera try-on. The camera stream stays on the device: frames are only drawn to the
 * <video> element and sampled locally for brightness — nothing is recorded, stored or uploaded (NFR-16).
 * Body tracking would come from the AR SDK (Snap Camera Kit); here it is simulated with a body guide frame.
 */
export function CameraTryOn({ category, colourHex, garmentName, elements, printArea, size, onFailure, onBackToPreview }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [tracking, setTracking] = useState<Tracking>('starting');
  const [lowLight, setLowLight] = useState(false);
  const [lowLightDismissed, setLowLightDismissed] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const [lowFps, setLowFps] = useState(false);
  const simulateLowFps = useRef(false);
  const simulateDark = useRef(false);
  const lostTimer = useRef<number | null>(null);
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;

  const fail = (kind: CameraFailure) => onFailureRef.current(kind);

  // open camera; always release it on unmount (FR-45)
  useEffect(() => {
    let cancelled = false;
    let firstFrameTimer = 0;
    if (!navigator.mediaDevices?.getUserMedia) {
      fail('unavailable');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        // camera unplugged or taken by another app while trying on
        stream.getVideoTracks().forEach((tr) => tr.addEventListener('ended', () => !cancelled && fail('unavailable')));
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          v.play().catch(() => !cancelled && fail('ar'));
        }
        // AR failure: the stream opened but no frame ever reached the view
        firstFrameTimer = window.setTimeout(() => {
          if (!cancelled && (videoRef.current?.readyState ?? 0) < 2) fail('ar');
        }, FIRST_FRAME_TIMEOUT_MS);
        setTracking('searching');
        window.setTimeout(() => !cancelled && setTracking((s) => (s === 'searching' ? 'tracking' : s)), 1500);
      })
      .catch((err: DOMException) => {
        if (cancelled) return;
        fail(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'unavailable');
      });
    return () => {
      cancelled = true;
      window.clearTimeout(firstFrameTimer);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      if (lostTimer.current) window.clearTimeout(lostTimer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // On-device brightness sampling (low-light guidance, FR-43) and the camera's real frame rate (UC-05 AF5).
  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 18;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const v = videoRef.current as VideoWithFrameCallback | null;
    let frames = 0;
    let lowSeconds = 0;
    let darkSeconds = 0;
    let brightSeconds = 0;
    let handle = 0;
    // Count frames the camera actually delivers; fall back to repaints where the API is missing.
    const useVideoFrames = !!v?.requestVideoFrameCallback;
    const onFrame = () => {
      frames++;
      handle = useVideoFrames && v ? v.requestVideoFrameCallback!(onFrame) : requestAnimationFrame(onFrame);
    };
    handle = useVideoFrames && v ? v.requestVideoFrameCallback!(onFrame) : requestAnimationFrame(onFrame);

    const sampler = window.setInterval(() => {
      const video = videoRef.current;
      const playing = !!video && video.readyState >= 2;
      if (playing && ctx) {
        ctx.drawImage(video, 0, 0, 32, 18);
        const d = ctx.getImageData(0, 0, 32, 18).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        const level = simulateDark.current ? 10 : sum / (d.length / 4);
        darkSeconds = level < DARK_LEVEL ? darkSeconds + 1 : 0;
        brightSeconds = level > BRIGHT_LEVEL ? brightSeconds + 1 : 0;
        if (darkSeconds >= DARK_SECONDS) setLowLight(true);
        if (brightSeconds >= 2) setLowLight(false);
      }
      const f = simulateLowFps.current ? Math.min(frames, 9) : frames;
      frames = 0;
      if (!playing) return; // nothing to measure until the first frame arrives
      setFps(f);
      if (f < MIN_FPS && document.visibilityState === 'visible') {
        lowSeconds++;
        if (lowSeconds >= LOW_FPS_SECONDS) setLowFps(true);
      } else {
        lowSeconds = 0;
        setLowFps(false);
      }
    }, 1000);
    return () => {
      if (useVideoFrames && v) v.cancelVideoFrameCallback?.(handle);
      else cancelAnimationFrame(handle);
      window.clearInterval(sampler);
    };
  }, []);

  const simulateLoss = () => {
    setTracking('lost');
    // FR-43: hide the overlay after 2 seconds without tracking
    lostTimer.current = window.setTimeout(() => setTracking((s) => (s === 'lost' ? 'hidden' : s)), 2000);
  };
  const resume = () => {
    if (lostTimer.current) window.clearTimeout(lostTimer.current);
    setTracking('tracking');
  };

  const place = PLACEMENT[category];
  const scale = SIZE_SCALE[size];
  const overlayVisible = tracking === 'tracking' || tracking === 'lost';
  const area = t(BODY_AREA_HINT[category]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-inverse-surface sm:aspect-video">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" aria-label={t('Live camera feed (shown on this device only)')} />
        {/* body guide frame */}
        <div className="pointer-events-none absolute inset-y-[4%] left-1/2 aspect-[1/2] -translate-x-1/2 border border-dashed border-white/40">
          {overlayVisible && (
            <div
              className="absolute left-1/2 -translate-x-1/2 transition-all duration-300"
              style={{ top: `${place.top - ((scale - 1) * place.height) / 2}%`, height: `${place.height * scale}%`, opacity: tracking === 'lost' ? 0.5 : 0.92 }}
            >
              <GarmentView category={category} colourHex={colourHex} elements={elements} printArea={printArea} title={t('{name} overlay, size {size}', { name: garmentName, size })} className="h-full w-auto" />
            </div>
          )}
        </div>
        {tracking === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-body-sm text-white">
            <span className="flex items-center gap-2">
              <Loader2 className="animate-spin" size={18} aria-hidden /> {t('Starting camera…')}
            </span>
            <span className="text-white/70">{t('If your browser asks, allow camera access to try on your design.')}</span>
          </div>
        )}
        <div className="absolute inset-x-4 top-4 flex flex-col gap-2">
          {(tracking === 'searching' || tracking === 'hidden') && (
            <div role="status" className="flex items-center gap-2 bg-black/70 px-3 py-2 text-body-sm text-white">
              <ScanLine size={16} aria-hidden />
              {tracking === 'hidden' ? t('Tracking lost — bring your {area} back into the frame.', { area }) : t('Keep your {area} inside the dashed frame.', { area })}
            </div>
          )}
          {lowLight && !lowLightDismissed && tracking !== 'starting' && (
            <div role="status" className="flex items-center gap-2 bg-black/70 px-3 py-2 text-body-sm text-white">
              <SunDim size={16} aria-hidden className="shrink-0" />
              <span className="flex-1">{t('Low light — move somewhere brighter for accurate tracking.')}</span>
              <button type="button" className="opacity-70 hover:opacity-100" aria-label={t('Dismiss low-light warning')} onClick={() => setLowLightDismissed(true)}>
                <X size={16} />
              </button>
            </div>
          )}
          {/* UC-05 AF5: frame rate below 15 fps → offer the 3D preview */}
          {lowFps && (
            <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-white px-3 py-2 text-body-sm text-on-surface">
              <Gauge size={16} aria-hidden className="shrink-0" />
              <span className="flex-1">{t('The update rate has dropped below {n} fps, so try-on may lag.', { n: MIN_FPS })}</span>
              <button type="button" className="btn-primary min-h-9 px-3 py-1.5" onClick={onBackToPreview}>
                {t('Back to preview')}
              </button>
            </div>
          )}
        </div>
        <p className="label-caps absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/75 px-3 py-2 text-center text-white">
          <AlertTriangle size={14} aria-hidden /> {t('Preview only. Actual fit may differ.')}
        </p>
        {fps !== null && (
          <span className={`label-micro absolute right-3 top-3 px-2 py-1 ${lowFps ? 'bg-error text-on-error' : 'bg-black/60 text-white'}`} aria-hidden>
            {fps} fps
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-body-sm text-secondary">
        <DemoBadge>{t('Simulated body tracking')}</DemoBadge>
        <span>{t('Real body tracking requires an AR SDK (Snap Camera Kit).')}</span>
      </div>
      {/* Demo controls so the alternative flows of UC-05 can be shown without special hardware. */}
      <details className="border border-dashed border-outline-variant text-body-sm">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-secondary">
          <DemoBadge /> {t('Simulate camera problems')}
        </summary>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-outline-variant px-3 py-2">
          {tracking === 'tracking' && (
            <button type="button" className="btn-text min-h-9" onClick={simulateLoss}>
              {t('Tracking loss')}
            </button>
          )}
          {(tracking === 'lost' || tracking === 'hidden') && (
            <button type="button" className="btn-text min-h-9" onClick={resume}>
              {t('Tracking regained')}
            </button>
          )}
          <button type="button" className="btn-text min-h-9" onClick={() => (simulateLowFps.current = !simulateLowFps.current)}>
            {t('Low frame rate (on/off)')}
          </button>
          <button type="button" className="btn-text min-h-9" onClick={() => {
              simulateDark.current = !simulateDark.current;
              setLowLightDismissed(false);
            }}>
            {t('Low light (on/off)')}
          </button>
          <button type="button" className="btn-text min-h-9" onClick={() => fail('denied')}>
            {t('Permission denied')}
          </button>
          <button type="button" className="btn-text min-h-9" onClick={() => fail('unavailable')}>
            {t('Camera unavailable')}
          </button>
          <button type="button" className="btn-text min-h-9" onClick={() => fail('ar')}>
            {t('AR failure')}
          </button>
        </div>
      </details>
    </div>
  );
}
