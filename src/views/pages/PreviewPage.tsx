import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Camera, CameraOff, CheckCircle2, LayoutGrid, Move3d, ShieldCheck, ShoppingBag } from 'lucide-react';
import { CompactHeader, AccountMenu, CartButton } from '../components/navigation/Header';
import { MinimalFooter } from '../components/navigation/Footer';
import { Garment3D, LIGHTING, webglAvailable, type Lighting } from '../components/preview/Garment3D';
import { CameraTryOn, type CameraFailure } from '../components/preview/CameraTryOn';
import { EmptyState, ErrorState, Notice, Spinner } from '../components/common/States';
import { Modal } from '../components/common/Modal';
import { useDesign, getPendingAdd, setPendingAdd } from '../../controllers/context/DesignContext';
import { useAuth } from '../../controllers/context/AuthContext';
import { useUI } from '../../controllers/context/UIContext';
import { useDb } from '../../models/db';
import { addDesignToCart, designPrice } from '../../controllers/cartController';
import { comboStock } from '../../controllers/catalogController';
import { SIDE_LABEL } from '../../models/data/silhouettes';
import type { Size } from '../../models/types';
import { cm, formatVND, clamp } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { t } from '../../i18n';

const VIEWS = [
  { label: 'Front', rot: 0 },
  { label: 'Back', rot: 180 },
  { label: 'Left', rot: 90 },
  { label: 'Right', rot: 270 },
];

/** UC-05 AF1 / AF3: what went wrong, and what the customer can do about it. */
const FAILURE_TEXT: Record<CameraFailure, { title: string; body: string }> = {
  denied: {
    title: 'Camera permission denied',
    body: 'You denied camera access, so virtual try-on isn’t available. Your 3D preview is unchanged. To try on, allow camera access in your browser’s site settings, then try again.',
  },
  unavailable: {
    title: 'Camera unavailable',
    body: 'No camera was found, or it is being used by another app. Your 3D preview is unchanged. Connect or free the camera, then try again.',
  },
  ar: {
    title: 'Virtual try-on couldn’t start',
    body: 'The camera opened, but the AR try-on failed to start on this device. Your 3D preview is unchanged.',
  },
};

export default function PreviewPage() {
  useDocumentTitle(t('3D preview & virtual try-on'));
  const { design, setSize } = useDesign();
  const garment = useDb((s) => (design ? s.garments.find((g) => g.id === design.garmentId) : undefined));
  const { user } = useAuth();
  const { toast } = useUI();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [mode, setMode] = useState<'3d' | 'camera'>('3d');
  // AC-25: opens from the front under Normal lighting
  const [rotation, setRotation] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [lighting, setLighting] = useState<Lighting>('normal');
  const [renderKey, setRenderKey] = useState(0);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const [cameraFailure, setCameraFailure] = useState<CameraFailure | null>(null);
  const [added, setAdded] = useState(false);
  const drag = useRef<{ x: number; y: number; rot: number; tilt: number } | null>(null);

  const onError = useCallback(() => setFailed(true), []);

  // "Camera try-on" in the studio lands here with ?try=camera: go straight to the consent step
  useEffect(() => {
    if (params.get('try') !== 'camera') return;
    setParams({}, { replace: true });
    if (design) setConsentOpen(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setFailed(false);
    setReady(false);
    if (!webglAvailable()) {
      setFailed(true);
      return;
    }
    const timer = window.setTimeout(() => setReady(true), 250);
    return () => window.clearTimeout(timer);
  }, [renderKey]);

  const doAdd = useCallback(() => {
    if (!design || !garment || !user) return false;
    if (comboStock(garment, design.colourId, design.size) <= 0 || !garment.active) {
      toast(t('This size–colour combination is out of stock.'), 'error');
      return false;
    }
    addDesignToCart(user.id, garment, design);
    setAdded(true);
    toast(t('Added to cart'));
    return true;
  }, [design, garment, user, toast]);

  // FR-35/FR-46: complete a guest's pending "Add to cart" exactly once after sign-in / registration
  useEffect(() => {
    const pending = getPendingAdd();
    if (!pending) return;
    setPendingAdd(null);
    if (user) doAdd();
  }, [user, doAdd]);

  if (!design || !garment) {
    return (
      <div className="flex min-h-screen flex-col">
        <CompactHeader back={{ to: '/catalogue', label: t('Catalogue') }} right={<CartButton />} />
        <main id="main" className="container-page flex-1 py-16">
          <EmptyState icon={<LayoutGrid size={32} />} title={t('No design to preview yet')} action={<Link to="/catalogue" className="btn-primary">{t('Choose a garment')}</Link>}>
            {t('Choose a garment and open the design studio before previewing.')}
          </EmptyState>
        </main>
        <MinimalFooter />
      </div>
    );
  }

  const colour = garment.colours.find((c) => c.id === design.colourId) ?? garment.colours[0];
  const price = designPrice(garment, design);

  const onAddToCart = () => {
    if (mode === 'camera') setMode('3d'); // FR-45: camera released before continuing
    if (!user) {
      setAuthPrompt(true);
      return;
    }
    doAdd();
  };

  const goAuth = (tab: 'login' | 'register') => {
    setPendingAdd({ returnTo: '/preview', createdAt: Date.now() });
    navigate(`/auth?${tab === 'register' ? 'tab=register&' : ''}redirect=/preview`);
  };

  // Leaving camera mode unmounts the try-on, which stops the camera (FR-45). The 3D state is untouched.
  const onCameraFailure = (kind: CameraFailure) => {
    setMode('3d');
    setCameraFailure(kind);
  };

  const onPointerDown = (e: RPointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, rot: rotation, tilt };
  };
  const onPointerMove = (e: RPointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    setRotation(((Math.round(drag.current.rot + dx * 0.6) % 360) + 360) % 360);
    setTilt(clamp(Math.round(drag.current.tilt + dy * 0.3), 0, 45));
  };

  const inStockSizes = garment.sizes.filter((s) => comboStock(garment, colour.id, s) > 0);
  const lightingLabel = t(LIGHTING[lighting].label);

  return (
    <div className="flex min-h-screen flex-col">
      <CompactHeader
        back={{ label: t('Back to editing'), onClick: () => navigate('/customise') }}
        title={t('3D check & virtual try-on')}
        right={
          <>
            <AccountMenu />
            <CartButton />
          </>
        }
      />
      <main id="main" className="flex-1">
        <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:gap-10 lg:py-8">
          <section className="flex flex-col gap-4 lg:col-span-8" aria-label={t('Preview area')}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2" role="group" aria-label={t('Preview mode')}>
                <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')} className={`label-caps flex min-h-11 items-center gap-2 ${mode === '3d' ? 'text-on-surface' : 'text-secondary hover:text-on-surface'}`}>
                  <Move3d size={16} aria-hidden /> {t('3D preview')}
                </button>
                <span className="text-outline-variant" aria-hidden>|</span>
                <button
                  type="button"
                  aria-pressed={mode === 'camera'}
                  onClick={() => (mode === 'camera' ? null : setConsentOpen(true))}
                  className={`label-caps flex min-h-11 items-center gap-2 ${mode === 'camera' ? 'text-on-surface' : 'text-secondary hover:text-on-surface'}`}
                >
                  <Camera size={16} aria-hidden /> {t('Camera try-on')}
                </button>
              </div>
              <span className="label-micro flex items-center gap-1.5 text-secondary">
                <ShieldCheck size={12} aria-hidden /> {t('Camera video is processed on your device and never uploaded')}
              </span>
            </div>

            {/* UC-05 AF1 / AF3 / AC-37: explain the failure; the 3D preview below is unchanged. */}
            {cameraFailure && mode === '3d' && (
              <Notice kind="error">
                <CameraOff size={18} aria-hidden className="mt-0.5 shrink-0" />
                <div className="flex flex-1 flex-col gap-2">
                  <p className="font-medium">{t(FAILURE_TEXT[cameraFailure].title)}</p>
                  <p>{t(FAILURE_TEXT[cameraFailure].body)}</p>
                  <div className="flex flex-wrap gap-x-4">
                    <button type="button" className="btn-text min-h-9 text-on-error-container underline" onClick={() => setConsentOpen(true)}>
                      {t('Try the camera again')}
                    </button>
                    <button type="button" className="btn-text min-h-9 text-on-error-container" onClick={() => setCameraFailure(null)}>
                      {t('Close')}
                    </button>
                  </div>
                </div>
              </Notice>
            )}

            {mode === '3d' ? (
              <>
                <div
                  className="relative aspect-[4/5] w-full cursor-grab touch-none overflow-hidden border border-outline-variant active:cursor-grabbing sm:aspect-[4/3]"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={() => (drag.current = null)}
                  onWheel={(e) => setZoom((z) => clamp(Math.round((z - e.deltaY * 0.002) * 10) / 10, 1, 3))}
                  role="img"
                  aria-label={t('3D model of {name} in {colour}, rotation {rot}°, tilt {tilt}°, zoom {zoom}×, lighting {light}', { name: t(garment.name), colour: t(colour.name), rot: rotation, tilt, zoom: zoom.toFixed(1), light: lightingLabel })}
                >
                  {failed ? (
                    <div className="flex h-full items-center justify-center p-6">
                      <ErrorState message={t('We couldn’t load the preview. Please try again.')} onRetry={() => setRenderKey((k) => k + 1)} />
                    </div>
                  ) : ready ? (
                    <Garment3D
                      key={renderKey}
                      category={garment.category}
                      colourHex={colour.hex}
                      elements={design.elements}
                      printAreas={garment.printAreas}
                      rotation={rotation}
                      tilt={tilt}
                      zoom={zoom}
                      lighting={lighting}
                      onError={onError}
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-surface-container">
                      <Spinner label={t('Rendering 3D model…')} />
                    </div>
                  )}
                  <span className={`label-micro pointer-events-none absolute bottom-3 left-3 px-2 py-1 ${lighting === 'dim' ? 'bg-black/60 text-white' : 'bg-surface-container-lowest/90 text-secondary'}`}>
                    {t('Angle: {rot}° · Tilt: {tilt}° · Zoom: {zoom}×', { rot: rotation, tilt, zoom: zoom.toFixed(1) })}
                  </span>
                  <span className={`label-micro pointer-events-none absolute right-3 top-3 px-2 py-1 ${lighting === 'dim' ? 'bg-black/60 text-white' : 'bg-surface-container-lowest/90 text-secondary'}`}>
                    {t('Drag to rotate · scroll to zoom')}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-6 border border-outline-variant bg-surface-container-lowest p-5 md:grid-cols-3">
                  <div>
                    <div className="mb-2 flex justify-between">
                      <label htmlFor="rot" className="label-caps text-on-surface-variant">{t('Rotate 360°')}</label>
                      <span className="label-micro text-secondary">{rotation}°</span>
                    </div>
                    <input id="rot" type="range" min={0} max={359} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} className="w-full" />
                  </div>
                  <div className="flex flex-col gap-3">
                    <div>
                      <div className="mb-2 flex justify-between">
                        <label htmlFor="tilt" className="label-caps text-on-surface-variant">{t('Tilt (0–45°)')}</label>
                        <span className="label-micro text-secondary">{tilt}°</span>
                      </div>
                      <input id="tilt" type="range" min={0} max={45} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} className="w-full" />
                    </div>
                    <div>
                      <div className="mb-2 flex justify-between">
                        <label htmlFor="zoom" className="label-caps text-on-surface-variant">{t('Zoom (1–3×)')}</label>
                        <span className="label-micro text-secondary">{zoom.toFixed(1)}×</span>
                      </div>
                      <input id="zoom" type="range" min={1} max={3} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-4">
                    <div>
                      <p className="label-caps mb-2 text-on-surface-variant" id="views-label">{t('Views')}</p>
                      <div className="grid grid-cols-4 gap-1" role="group" aria-labelledby="views-label">
                        {VIEWS.map((v) => (
                          <button
                            key={v.label}
                            type="button"
                            aria-pressed={rotation === v.rot && tilt === 0}
                            onClick={() => {
                              setRotation(v.rot);
                              setTilt(0);
                            }}
                            className={`min-h-10 border text-body-sm ${rotation === v.rot && tilt === 0 ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant hover:border-primary'}`}
                          >
                            {t(v.label)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="label-caps mb-2 text-on-surface-variant" id="light-label">{t('Lighting')}</p>
                      <div className="grid grid-cols-3 gap-1" role="group" aria-labelledby="light-label">
                        {(Object.keys(LIGHTING) as Lighting[]).map((l) => {
                          const full = t(LIGHTING[l].label);
                          return (
                            <button
                              key={l}
                              type="button"
                              aria-pressed={lighting === l}
                              aria-label={full}
                              title={full}
                              onClick={() => setLighting(l)}
                              className={`min-h-10 border text-body-sm ${lighting === l ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant hover:border-primary'}`}
                            >
                              {full.split(' (')[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <CameraTryOn
                  category={garment.category}
                  colourHex={colour.hex}
                  garmentName={t(garment.name)}
                  elements={design.elements}
                  printArea={garment.printAreas.front}
                  size={design.size}
                  onFailure={onCameraFailure}
                  onBackToPreview={() => setMode('3d')}
                />
                <div className="flex flex-wrap items-end justify-between gap-4 border border-outline-variant bg-surface-container-lowest p-5">
                  <fieldset>
                    <legend className="label-caps mb-2 text-on-surface-variant">{t('Change size (in stock)')}</legend>
                    <div className="flex flex-wrap gap-1">
                      {inStockSizes.map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={design.size === s}
                          onClick={() => setSize(s as Size)}
                          className={`min-h-10 min-w-12 border px-3 text-body-sm ${design.size === s ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant hover:border-primary'}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <button type="button" className="btn-secondary" onClick={() => setMode('3d')}>
                    {t('Back to 3D preview')}
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Details panel */}
          <aside className="lg:col-span-4" aria-labelledby="spec-title">
            <div className="flex flex-col gap-6 border border-outline-variant bg-surface-container-lowest p-5 lg:sticky lg:top-24">
              <div>
                <p className="label-caps text-secondary">{t('Design summary')}</p>
                <h1 id="spec-title" className="mt-1 text-headline-md">{t(garment.name)}</h1>
              </div>
              <dl className="divide-y divide-outline-variant border-y border-outline-variant text-body-sm">
                <div className="flex justify-between py-3">
                  <dt className="text-secondary">{t('Size')}</dt>
                  <dd className="font-medium">{design.size}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-secondary">{t('Colour')}</dt>
                  <dd className="flex items-center gap-2 font-medium">
                    <span className="inline-block h-3 w-3 border border-outline-variant" style={{ background: colour.hex }} aria-hidden /> {t(colour.name)}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="mb-2 text-secondary">{t('Printed element sizes')}</dt>
                  <dd>
                    {design.elements.length === 0 ? (
                      <span className="text-secondary">{t('No elements (plain garment)')}</span>
                    ) : (
                      <ul className="space-y-1.5">
                        {design.elements.map((e) => (
                          <li key={e.id} className="flex justify-between gap-3">
                            <span className="min-w-0 truncate">
                              {e.type === 'text' ? `“${e.text}”` : e.type === 'patch' ? t(e.name ?? '') : e.name} <span className="text-secondary">· {t(SIDE_LABEL[e.side])}</span>
                            </span>
                            <span className="shrink-0 font-medium">
                              {cm(e.w)} × {cm(e.h)} cm
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-secondary">{t('Total price')}</dt>
                  <dd className="text-headline-md">{formatVND(price)}</dd>
                </div>
              </dl>
              {added && (
                <Notice kind="success">
                  <CheckCircle2 size={18} aria-hidden className="shrink-0" />
                  <span className="flex-1">{t('Added to cart.')}</span>
                  <Link to="/cart" className="label-caps underline">{t('View cart')}</Link>
                </Notice>
              )}
              <div className="flex flex-col gap-2">
                <button type="button" className="btn-primary w-full" onClick={onAddToCart}>
                  <ShoppingBag size={16} aria-hidden /> {t('Add to cart')}
                </button>
                <button type="button" className="btn-text justify-center" onClick={() => navigate('/customise')}>
                  {t('Back to editing')}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </main>
      <MinimalFooter camera />

      {/* FR-38: explain on-device processing and ask for consent before requesting camera access */}
      <Modal open={consentOpen} onClose={() => setConsentOpen(false)} title={t('Try on your design with the camera')} size="sm">
        <div className="flex flex-col gap-5 text-body-sm text-on-surface-variant">
          <ul className="list-disc space-y-2 pl-5">
            <li>{t('Camera video is processed right on your device.')}</li>
            <li>{t('FitForMe never records, stores or uploads any frames.')}</li>
            <li>{t('The camera turns off as soon as you leave try-on.')}</li>
            <li>{t('Keep the relevant part of your body (e.g. shoulders to hips for a T-shirt) in the frame.')}</li>
          </ul>
          <p className="border border-outline-variant bg-surface-container-low p-3 font-medium text-on-surface">{t('Preview only. Actual fit may differ.')}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setConsentOpen(false);
                toast(t('Your 3D preview is unchanged.'), 'info');
              }}
            >
              {t('Decline')}
            </button>
            <button
              type="button"
              className="btn-primary"
              autoFocus
              onClick={() => {
                setConsentOpen(false);
                setCameraFailure(null);
                setMode('camera');
              }}
            >
              {t('Agree & turn on camera')}
            </button>
          </div>
        </div>
      </Modal>

      {/* FR-35: guests must sign in or register; the design is kept either way */}
      <Modal open={authPrompt} onClose={() => setAuthPrompt(false)} title={t('Sign in to add to cart')} size="sm">
        <div className="flex flex-col gap-5 text-body-sm text-on-surface-variant">
          <p>{t('You need to sign in or create an account to add your design to the cart. Your current design will be kept and added to your cart automatically after you sign in.')}</p>
          <div className="flex flex-col gap-2">
            <button type="button" className="btn-primary" onClick={() => goAuth('login')} autoFocus>{t('Sign in')}</button>
            <button type="button" className="btn-secondary" onClick={() => goAuth('register')}>{t('Create account')}</button>
            <button type="button" className="btn-text justify-center" onClick={() => setAuthPrompt(false)}>{t('Cancel — back to preview')}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
