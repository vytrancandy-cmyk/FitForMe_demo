import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, Image as ImageIcon, LayoutGrid, Redo2, Shapes, Trash2, Type, Undo2 } from 'lucide-react';
import { CompactHeader, CartButton } from '../components/navigation/Header';
import { MinimalFooter } from '../components/navigation/Footer';
import { DesignCanvas } from '../components/customisation/DesignCanvas';
import { PropertiesPanel, placeWithin } from '../components/customisation/PropertiesPanel';
import { EmptyState, Notice } from '../components/common/States';
import { useDesign } from '../context/DesignContext';
import { useUI } from '../context/UIContext';
import { useDb } from '../services/db';
import { designPrice } from '../services/cartService';
import { SIDE_LABEL } from '../data/silhouettes';
import type { DesignElement, Patch, Side } from '../types';
import { fileToDataUrl, fitSize, measureText, loadImage, luminance } from '../utils/design';
import { uid } from '../utils/hash';
import { formatVND, cm } from '../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

const MAX_UPLOAD = 10 * 1024 * 1024; // FR-21

export default function CustomisePage() {
  useDocumentTitle('Design studio');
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

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(null), 5000);
    return () => window.clearTimeout(t);
  }, [message]);

  if (!design || !garment) {
    return (
      <div className="flex min-h-screen flex-col">
        <CompactHeader back={{ to: '/catalogue', label: 'Catalogue' }} right={<CartButton />} />
        <main id="main" className="container-page flex-1 py-16">
          <EmptyState icon={<LayoutGrid size={32} />} title="No product selected to design" action={<Link to="/catalogue" className="btn-primary">Choose a product</Link>}>
            Pick a product, colour and in-stock size from the catalogue to open the design studio.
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
    if (!placed) return reject('The element is larger than the print area.');
    commit([...design.elements, placed]);
    setSelectedId(placed.id);
  };

  const addText = () => {
    const text = 'Your text';
    const sizePt = 60;
    addElement({ id: uid('e'), type: 'text', side, x: area.widthCm / 2, y: area.heightCm / 2, rotation: 0, text, font: 'Inter', color: luminance(colour.hex) < 0.4 ? '#FFFFFF' : '#000000', sizePt, ...measureText(text, 'Inter', sizePt) });
    setTimeout(() => document.getElementById('text-content')?.focus(), 50);
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    const okType = ['image/png', 'image/jpeg'].includes(file.type) && /\.(png|jpe?g)$/i.test(file.name);
    if (!okType || file.size > MAX_UPLOAD) {
      reject('Only PNG or JPG files up to 10 MB are accepted.');
      return;
    }
    try {
      const src = await fileToDataUrl(file);
      const img = await loadImage(src);
      const { w, h } = fitSize(img.width / 40, img.height / 40, area, 0.6);
      addElement({ id: uid('e'), type: 'image', side, x: area.widthCm / 2, y: area.heightCm / 2, w, h, rotation: 0, src, name: file.name });
      toast('Image uploaded to the print area.');
    } catch {
      reject('Upload failed. Please try again.');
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

  const leaveToCatalogue = async () => {
    // FR-28 — warn before discarding
    const ok = await confirm({
      title: 'Leave the design studio?',
      message: 'Your design hasn’t been saved and will be lost.',
      confirmLabel: 'Discard design & leave',
      cancelLabel: 'Stay',
      danger: true,
    });
    if (ok) {
      discard();
      navigate('/catalogue');
    }
  };

  const tools = [
    { label: 'Add text', icon: Type, onClick: addText },
    { label: 'Upload image', icon: ImageIcon, onClick: () => fileRef.current?.click() },
    {
      label: 'Add patch',
      icon: Shapes,
      onClick: () => {
        patchLibraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        patchLibraryRef.current?.querySelector('button')?.focus();
      },
    },
    { label: 'Delete', icon: Trash2, onClick: () => selected && deleteEl(selected.id), disabled: !selected },
    { label: 'Undo', icon: Undo2, onClick: undo, disabled: !canUndo },
    { label: 'Redo', icon: Redo2, onClick: redo, disabled: !canRedo },
  ];

  const price = designPrice(garment, design);
  const onSide = design.elements.filter((e) => e.side === side).length;

  return (
    <div className="flex min-h-screen flex-col">
      <CompactHeader
        back={{ to: `/garments/${garment.id}`, label: 'Back to details' }}
        title={
          <>
            {garment.name} · {design.size} · {colour.name}
          </>
        }
        right={
          <>
            <button type="button" className="btn-text mr-2 hidden sm:inline-flex" onClick={leaveToCatalogue}>
              <LayoutGrid size={14} aria-hidden /> Catalogue
            </button>
            <span className="label-micro mr-3 hidden items-center gap-1.5 text-secondary lg:inline-flex">
              <span className="inline-block h-1.5 w-1.5 bg-primary" aria-hidden /> Design session active
            </span>
            <CartButton />
          </>
        }
      />
      <main id="main" className="flex-1">
        <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-12 lg:gap-8 lg:py-8">
          {/* Tools */}
          <aside aria-label="Design tools" className="lg:col-span-2">
            <div className="lg:sticky lg:top-24">
              <h2 className="label-caps mb-3 text-on-surface-variant">Tools</h2>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-1">
                {tools.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={t.onClick}
                    disabled={t.disabled}
                    className="flex min-h-11 flex-col items-center justify-center gap-1 border border-outline-variant bg-surface-container-lowest px-2 py-2 text-label-micro uppercase transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-outline-variant lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-label-caps"
                  >
                    <t.icon size={18} aria-hidden /> {t.label}
                  </button>
                ))}
              </div>
              <input ref={fileRef} type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-label="Choose a PNG or JPG image" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ''; }} />
              <p className="mt-3 text-body-sm text-secondary">PNG/JPG up to 10 MB. Undo up to 20 steps.</p>
              <button type="button" className="btn-primary mt-4 hidden w-full lg:inline-flex" onClick={() => navigate('/preview')}>
                <Eye size={16} aria-hidden /> Preview design
              </button>
            </div>
          </aside>

          {/* Canvas */}
          <section aria-label="Product design canvas" className="flex flex-col gap-4 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
              <div className="flex items-center gap-2" role="group" aria-label="Choose print side">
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
                      {SIDE_LABEL[s]} ({design.elements.filter((e) => e.side === s).length})
                    </button>
                  </span>
                ))}
              </div>
              <span className="label-caps text-secondary">
                Print area: {cm(area.widthCm)} × {cm(area.heightCm)} cm
              </span>
            </div>
            <div className="border border-outline-variant bg-surface-container-low px-6 py-10 sm:px-10">
              <DesignCanvas
                category={garment.category}
                colourHex={colour.hex}
                colourName={colour.name}
                garmentName={garment.name}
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
              Keep all text, images and patches inside the dashed print area. {onSide === 0 && 'This side has no elements yet.'}
            </p>
          </section>

          {/* Properties */}
          <aside aria-label="Element properties" className="lg:col-span-4">
            <div className="border border-outline-variant bg-surface-container-lowest p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
              <div className="mb-5 flex items-baseline justify-between gap-3 border-b border-outline-variant pb-4" aria-live="polite">
                <span className="label-caps text-on-surface-variant">Subtotal</span>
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
    </div>
  );
}
