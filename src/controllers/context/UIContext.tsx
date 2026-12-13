import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Modal } from '../../views/components/common/Modal';

type ToastKind = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ConfirmOptions {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface UIValue {
  toast: (message: string, kind?: ToastKind) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const UIContext = createContext<UIValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const counter = useRef(0);

  const toast = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = ++counter.current;
    setToasts((t) => [...t, { id, kind, message }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    setConfirmState(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setConfirmState(null);
  };

  const Icon = { success: CheckCircle2, error: XCircle, info: Info };

  return (
    <UIContext.Provider value={{ toast, confirm }}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6">
        {toasts.map((t) => {
          const I = Icon[t.kind];
          return (
            <div
              key={t.id}
              className={`animate-fade-in pointer-events-auto flex w-full max-w-sm items-start gap-3 border px-4 py-3 text-body-sm ${
                t.kind === 'error' ? 'border-error bg-error-container text-on-error-container' : 'border-primary bg-primary text-on-primary'
              }`}
            >
              <I size={18} aria-hidden className="mt-0.5 shrink-0" />
              <span className="flex-1">{t.message}</span>
              <button type="button" aria-label="Dismiss notification" className="opacity-70 hover:opacity-100" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
      <Modal open={!!confirmState} onClose={() => close(false)} title={confirmState?.title ?? ''} size="sm">
        {confirmState && (
          <div className="flex flex-col gap-6">
            <div className="flex gap-3 text-body-sm text-on-surface-variant">
              {confirmState.danger && <AlertTriangle size={20} className="shrink-0 text-error" aria-hidden />}
              <div>{confirmState.message}</div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary" onClick={() => close(false)}>
                {confirmState.cancelLabel ?? 'Cancel'}
              </button>
              <button type="button" className={confirmState.danger ? 'btn-danger' : 'btn-primary'} onClick={() => close(true)} autoFocus>
                {confirmState.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside UIProvider');
  return ctx;
}
