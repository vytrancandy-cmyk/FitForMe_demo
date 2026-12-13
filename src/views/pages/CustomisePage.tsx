import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate } from 'react-router-dom';
import { Camera, CheckCircle2, Eye, Image as ImageIcon, LayoutGrid, LogOut, Redo2, Shapes, ShoppingBag, Trash2, Type, Undo2 } from 'lucide-react';
import { CompactHeader, CartButton } from '../components/navigation/Header';
import { MinimalFooter } from '../components/navigation/Footer';
import { DesignCanvas } from '../components/customisation/DesignCanvas';
import { PropertiesPanel, placeWithin } from '../components/customisation/PropertiesPanel';
import { EmptyState, Notice } from '../components/common/States';
import { Modal } from '../components/common/Modal';
import { useDesign, getPendingAdd, setPendingAdd } from '../../controllers/context/DesignContext';
import { useAuth } from '../../controllers/context/AuthContext';
import { useUI } from '../../controllers/context/UIContext';
import { useDb } from '../../models/db';
import { addDesignToCart, designPrice } from '../../controllers/cartController';
import { comboStock } from '../../controllers/catalogController';
import { SIDE_LABEL } from '../../models/data/silhouettes';
import type { DesignElement, Patch, Side } from '../../models/types';
import { fileToDataUrl, fitSize, measureText, loadImage, luminance } from '../../utils/design';
import { uid } from '../../utils/hash';
import { formatVND, cm } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { t } from '../../i18n';

const MAX_UPLOAD = 10 * 1024 * 1024; // FR-21
/** FR-21 / AC-19: only PNG and JPG files can be picked. */
const UPLOAD_ACCEPT = '.png,.jpg,.jpeg';
/** Routes that continue the design flow instead of leaving it (UC-03 step 6). */
const DESIGN_FLOW = ['/customise', '/preview'];

export default function CustomisePage() {
  useDocumentTitle(t('Design studio'));
  const { design, commit, undo, redo, canUndo, canRedo, discard } = useDesign();
  const garment = useDb((s) => (design ? s.garments.find((g) => g.id === design.garmentId) : undefined));
  const patches = useDb((s) => s.patches);
  const { toast, confirm } = useUI();
  const navigate = useNavigate();
  const [side, setSide] = useState<Side>('front');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const patchLibraryRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const [authPrompt, setAuthPrompt] = useState(false);
  // the elements as they were when this design was last added to the cart
  const [addedElements, setAddedElements] = useState<DesignElement[] | null>(null);
  // set just before sending a guest to sign in, so the leave guard lets that navigation through
  const toAuth = useRef(false);

  // FR-28 / UC-03 AF5: every exit from the studio (header links, back link, cart, logo, browser Back)
  // goes through the same confirmation. Confirming really discards the design, so the warning is true.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (toAuth.current && nextLocation.pathname === '/auth') return false;
    return !!design && currentLocation.pathname !== nextLocation.pathname && !DESIGN_FLOW.includes(nextLocation.pathname);
  });
  const inCart = !!design && addedElements === design.elements;
  const hasUnsaved = !!design && design.elements.length > 0 && !inCart;
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (!hasUnsaved) {
      // nothing to lose (empty, or already in the cart as it is): leave without asking
      blocker.proceed();
      discard();
      return;
    }
    let active = true;
    confirm({
      title: t('Leave the design studio?'),
      message: t('Your design hasn’t been saved and will be lost.'),
      confirmLabel: t('Discard design & leave'),
      cancelLabel: t('Keep editing'),
      danger: true,
    }).then((ok) => {
      if (!active) return;
      if (ok) {
        blocker.proceed();
        discard();
      } else blocker.reset();
    });
    return () => {
      active = false;
    };
  }, [blocker.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // keyboard shortcuts for undo / redo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const doAdd = useCallback(() => {
    if (!design || !garment || !user) return;
    if (comboStock(garment, design.colourId, design.size) <= 0 || !garment.active) {
      toast(t('This size–colour combination is out of stock.'), 'error');
      return;
    }
    addDesignToCart(user.id, garment, design);
    setAddedElements(design.elements);
    toast(t('Added to cart'));
  }, [design, garment, user, toast]);

  // a guest who signed in from the studio gets the pending "Add to cart" completed once
  useEffect(() => {
    const pending = getPendingAdd();
    if (!pending || pending.returnTo !== '/customise') return;
    setPendingAdd(null);
    if (user) doAdd();
  }, [user, doAdd]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  if (!design || !garment) {
    return (
      <div className="flex min-h-screen flex-col">
        <CompactHeader back={{ to: '/catalogue', label: t('Catalogue') }} right={<CartButton />} />
        <main id="main" className="container-page flex-1 py-16">
          <EmptyState icon={<LayoutGrid size={32} />} title={t('No garment selected to design')} action={<Link to="/catalogue" className="btn-primary">{t('Choose a garment')}</Link>}>
            {t('Pick a garment, colour and in-stock size from the catalogue to open the design studio.')}
          </EmptyState>
        </main>
        <MinimalFooter />
      </div>
    );
  }

  const colour = garment.colours.find((c) => c.id === design.colourId) ?? garment.colours[0];
  const area = garment.printAreas[side];
  const selected = design.elements.find((e) => e.id === selectedId) ?? null;
  const reject = (text: string) => setMessage({ kind: 'error', text });

  const replaceEl = (el: DesignElement, key?: string) => commit(design.elements.map((e) => (e.id === el.id ? el : e)), key);

  const addElement = (el: DesignElement) => {
    const placed = placeWithin(el, area);
    if (!placed) return reject(t('The element is larger than the print area.'));
    commit([...design.elements, placed]);
    setSelectedId(placed.id);
  };

  const addText = () => {
    const text = t('Your text');
    const sizePt = 60;
    addElement({ id: uid('e'), type: 'text', side, x: area.widthCm / 2, y: area.heightCm / 2, rotation: 0, text, font: 'Inter', color: luminance(colour.hex) < 0.4 ? '#FFFFFF' : '#000000', sizePt, ...measureText(text, 'Inter', sizePt) });
    setTimeout(() => document.getElementById('text-content')?.focus(), 50);
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    // The accept filter is only a hint (the picker can switch to "All files"), so check again here.
    const okType = ['image/png', 'image/jpeg'].includes(file.type) && /\.(png|jpe?g)$/i.test(file.name);
    if (!okType) {
      reject(t('Only PNG or JPG files are accepted.'));
      return;
    }
    if (file.size > MAX_UPLOAD) {
      reject(t('The file exceeds the 10 MB limit.'));
      return;
    }
    try {
      const src = await fileToDataUrl(file);
      const img = await loadImage(src);
      const { w, h } = fitSize(img.width / 40, img.height / 40, area, 0.6);
      addElement({ id: uid('e'), type: 'image', side, x: area.widthCm / 2, y: area.heightCm / 2, w, h, rotation: 0, src, name: file.name });
      toast(t('Image uploaded to the print area.'));
    } catch {
      reject(t('Upload failed. Please try again.'));
    }
  };

  const addPatch = (p: Patch) => {
    const { w, h } = fitSize(p.widthCm, p.heightCm, area, 0.9);
    addElement({ id: uid('e'), type: 'patch', side, x: area.widthCm / 2, y: area.heightCm / 2, w, h, rotation: 0, src: p.image, name: p.name, patchId: p.id, patchPrice: p.price });
  };

  const deleteEl = (id: string) => {
    commit(design.elements.filter((e) => e.id !== id));
    setSelectedId(null);
  };

  // The leave guard above asks for confirmation.
  const leave = () => navigate('/catalogue');
  const goPreview = () => navigate('/preview'); // FR-27: allowed even with no elements
  // opens the preview straight on the camera consent step (FR-38: consent is still asked first)
  const goCamera = () => navigate('/preview?try=camera');
  // add straight from the studio, without opening the preview first
  const onAddToCart = () => {
    if (!user) setAuthPrompt(true);
    else doAdd();
  };
  const goAuth = (tab: 'login' | 'register') => {
    setPendingAdd({ returnTo: '/customise', createdAt: Date.now() });
    toAuth.current = true;
    navigate(`/auth?${tab === 'register' ? 'tab=register&' : ''}redirect=/customise`);
  };

  const tools = [
    { label: t('Add text'), icon: Type, onClick: addText },
    { label: t('Upload image'), icon: ImageIcon, onClick: () => fileRef.current?.click() },
    {
      label: t('Add patch'),
      icon: Shapes,
      onClick: () => {
        patchLibraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        patchLibraryRef.current?.querySelector('button')?.focus();
      },
    },
    { label: t('Delete'), icon: Trash2, onClick: () => selected && deleteEl(selected.id), disabled: !selected },
    { label: t('Undo'), icon: Undo2, onClick: undo, disabled: !canUndo },
    { label: t('Redo'), icon: Redo2, onClick: redo, disabled: !canRedo },
  ];

  const price = designPrice(garment, design);
  const onSide = design.elements.filter((e) => e.side === side).length;

  return (
    // bottom padding keeps the footer clear of the mobile action bar
    <div className="flex min-h-screen flex-col pb-36 lg:pb-0">
      <CompactHeader
        back={{ to: `/garments/${garment.id}`, label: t('Back to details') }}
        title={
          <>
            {t(garment.name)} · {design.size} · {t(colour.name)}
          </>
        }
        right={
          <>
            <button type="button" className="btn-text mr-2 hidden lg:inline-flex" onClick={leave}>
              <LayoutGrid size={14} aria-hidden /> {t('Catalogue')}
            </button>
            <span className="label-micro mr-3 hidden items-center gap-1.5 text-secondary xl:inline-flex">
              <span className="inline-block h-1.5 w-1.5 bg-primary" aria-hidden /> {t('Design session active')}
            </span>
            <CartButton />
          </>
        }
      />
      <main id="main" className="flex-1">
        <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:gap-8 lg:py-8">
          {/* Tools */}
          <aside aria-label={t('Design tools')} className="lg:col-span-2">
            <div className="lg:sticky lg:top-24">
              <h2 className="label-caps mb-3 text-on-surface-variant">{t('Tools')}</h2>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-1">
                {tools.map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={tool.onClick}
                    disabled={tool.disabled}
                    className="flex min-h-11 flex-col items-center justify-center gap-1 border border-outline-variant bg-surface-container-lowest px-2 py-2 text-label-micro uppercase transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-outline-variant lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-label-caps"
                  >
                    <tool.icon size={18} aria-hidden /> {tool.label}
                  </button>
                ))}
              </div>
              <input ref={fileRef} type="file" accept={UPLOAD_ACCEPT} className="sr-only" tabIndex={-1} aria-label={t('Choose a PNG or JPG image')} onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ''; }} />
              <p className="mt-3 text-body-sm text-secondary">{t('PNG/JPG up to 10 MB. Undo up to 20 steps.')}</p>
              <button type="button" className="btn-primary mt-4 hidden w-full lg:inline-flex" onClick={goPreview}>
                <Eye size={16} aria-hidden /> {t('Preview design')}
              </button>
              <button type="button" className="btn-primary mt-2 hidden w-full lg:inline-flex" onClick={goCamera}>
                <Camera size={16} aria-hidden /> {t('Camera try-on')}
              </button>
              <button type="button" className="btn-secondary mt-2 hidden w-full lg:inline-flex" onClick={onAddToCart}>
                <ShoppingBag size={16} aria-hidden /> {t('Add to cart')}
              </button>
              {inCart && (
                <div className="mt-3">
                  <Notice kind="success">
                    <CheckCircle2 size={18} aria-hidden className="shrink-0" />
                    <span className="flex-1">{t('Added to cart.')}</span>
                    <Link to="/cart" className="label-caps underline">{t('View cart')}</Link>
                  </Notice>
                </div>
              )}
            </div>
          </aside>

          {/* Canvas */}
          <section aria-label={t('Garment design canvas')} className="flex flex-col gap-4 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2" role="group" aria-label={t('Choose print side')}>
                {(['front', 'back'] as Side[]).map((s, i) => (
                  <span key={s} className="flex items-center gap-2">
                    {i > 0 && <span className="text-outline-variant" aria-hidden>|</span>}
                    <button
                      type="button"
                      aria-pressed={side === s}
                      onClick={() => {
                        setSide(s);
                        setSelectedId(null);
                      }}
                      className={`label-caps min-h-11 transition-colors ${side === s ? 'text-on-surface' : 'text-secondary hover:text-on-surface'}`}
                    >
                      {t(SIDE_LABEL[s])} ({design.elements.filter((e) => e.side === s).length})
                    </button>
                  </span>
                ))}
              </div>
              <span className="label-caps text-secondary">
                {t('Print area: {w} × {h} cm', { w: cm(area.widthCm), h: cm(area.heightCm) })}
              </span>
            </div>
            <div className="border border-outline-variant bg-surface-container-low px-6 py-10 sm:px-10">
              <DesignCanvas
                category={garment.category}
                colourHex={colour.hex}
                colourName={t(colour.name)}
                garmentName={t(garment.name)}
                side={side}
                area={area}
                elements={design.elements}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onChange={(el) => replaceEl(el)}
                onReject={reject}
                onDelete={deleteEl}
              />
            </div>
            <div aria-live="assertive" className="min-h-0">
              {message && <Notice kind={message.kind}>{message.text}</Notice>}
            </div>
            <p className="text-body-sm text-secondary">
              {t('Keep all text, images and patches inside the dashed print area.')} {onSide === 0 && t('This side has no elements yet.')}
            </p>
          </section>

          {/* Properties */}
          <aside aria-label={t('Element properties')} className="lg:col-span-4">
            <div className="border border-outline-variant bg-surface-container-lowest p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
              <div className="mb-5 flex items-baseline justify-between gap-3 border-b border-outline-variant pb-4" aria-live="polite">
                <span className="label-caps text-on-surface-variant">{t('Subtotal')}</span>
                <span className="text-headline-md font-semibold">{formatVND(price)}</span>
              </div>
              <PropertiesPanel
                element={selected}
                area={garment.printAreas[selected?.side ?? side]}
                patches={patches}
                onUpdate={(el, key) => replaceEl(el, key)}
                onReject={reject}
                onDelete={deleteEl}
                onAddPatch={addPatch}
                patchLibraryRef={patchLibraryRef}
              />
            </div>
          </aside>
        </div>
      </main>
      <MinimalFooter />

      {/* W1 / NFR-13: on narrow screens the flow actions stay reachable in a sticky bottom bar. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" role="region" aria-label={t('Design actions')}>
        <div className="container-page grid grid-cols-2 gap-2 py-3">
          <button type="button" className="btn-primary px-3" onClick={goPreview}>
            <Eye size={16} aria-hidden /> {t('Preview design')}
          </button>
          <button type="button" className="btn-primary px-3" onClick={goCamera}>
            <Camera size={16} aria-hidden /> {t('Camera try-on')}
          </button>
          <button type="button" className="btn-secondary px-3" onClick={leave}>
            <LogOut size={16} aria-hidden /> {t('Leave')}
          </button>
          <button type="button" className="btn-secondary px-3" onClick={onAddToCart}>
            <ShoppingBag size={16} aria-hidden /> {t('Add to cart')}
          </button>
        </div>
      </div>

      {/* FR-35: guests must sign in or register; the design is kept and added after sign-in */}
      <Modal open={authPrompt} onClose={() => setAuthPrompt(false)} title={t('Sign in to add to cart')} size="sm">
        <div className="flex flex-col gap-5 text-body-sm text-on-surface-variant">
          <p>{t('You need to sign in or create an account to add your design to the cart. Your current design will be kept and added to your cart automatically after you sign in.')}</p>
          <div className="flex flex-col gap-2">
            <button type="button" className="btn-primary" onClick={() => goAuth('login')} autoFocus>{t('Sign in')}</button>
            <button type="button" className="btn-secondary" onClick={() => goAuth('register')}>{t('Create account')}</button>
            <button type="button" className="btn-text justify-center" onClick={() => setAuthPrompt(false)}>{t('Cancel — back to the studio')}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
