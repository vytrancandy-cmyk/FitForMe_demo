/**
 * PRESENTATION — AR adapter (C-07, NFR-16). Live try-on reaches the camera and the AR SDK only
 * through this interface. Frames stay on the device: they are shown in a <video> element and
 * never recorded, stored or uploaded.
 */

/** UC-05 AF1 (permission denied), AF3 (camera or AR unavailable). */
export type CameraFailure = 'denied' | 'unavailable' | 'ar';

export type TrackingUpdate = 'searching' | 'tracking';

export interface BodyTrackerHandlers {
  onTracking: (state: TrackingUpdate) => void;
  onFailure: (kind: CameraFailure) => void;
}

export interface BodyTracker {
  /** Open the camera into the video element and start tracking the body. */
  start(getVideo: () => HTMLVideoElement | null, handlers: BodyTrackerHandlers): void;
  /** Release the camera (FR-45). */
  stop(): void;
}

const FIRST_FRAME_TIMEOUT_MS = 6000; // no video frames after the stream opened → AR failure
const SIMULATED_LOCK_MS = 1500; // time the simulated tracker takes to find the body

/**
 * Demo adapter. Body tracking would come from the AR SDK (Snap Camera Kit); here the camera is
 * real and tracking is simulated with a body guide frame. A real adapter replaces only this class.
 */
export class SimulatedBodyTracker implements BodyTracker {
  private stream: MediaStream | null = null;
  private cancelled = false;
  private firstFrameTimer = 0;

  start(getVideo: () => HTMLVideoElement | null, { onTracking, onFailure }: BodyTrackerHandlers): void {
    this.cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      onFailure('unavailable');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then((stream) => {
        if (this.cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        this.stream = stream;
        // camera unplugged or taken by another app while trying on
        stream.getVideoTracks().forEach((tr) => tr.addEventListener('ended', () => !this.cancelled && onFailure('unavailable')));
        const v = getVideo();
        if (v) {
          v.srcObject = stream;
          v.play().catch(() => !this.cancelled && onFailure('ar'));
        }
        // AR failure: the stream opened but no frame ever reached the view
        this.firstFrameTimer = window.setTimeout(() => {
          if (!this.cancelled && (getVideo()?.readyState ?? 0) < 2) onFailure('ar');
        }, FIRST_FRAME_TIMEOUT_MS);
        onTracking('searching');
        window.setTimeout(() => !this.cancelled && onTracking('tracking'), SIMULATED_LOCK_MS);
      })
      .catch((err: DOMException) => {
        if (this.cancelled) return;
        onFailure(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'unavailable');
      });
  }

  stop(): void {
    this.cancelled = true;
    window.clearTimeout(this.firstFrameTimer);
    this.stream?.getTracks().forEach((tr) => tr.stop());
    this.stream = null;
  }
}

export function createBodyTracker(): BodyTracker {
  return new SimulatedBodyTracker();
}
