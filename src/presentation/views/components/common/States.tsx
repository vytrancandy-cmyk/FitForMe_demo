import type { ReactNode } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { t } from '../../../../shared/i18n';

export function Spinner({ label }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-body-sm text-secondary">
      <Loader2 size={16} className="animate-spin" aria-hidden /> {label ?? t('Loading…')}
    </span>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 border border-dashed border-outline-variant px-6 py-16 text-center">
      {icon && <div className="text-secondary">{icon}</div>}
      <h2 className="text-headline-md">{title}</h2>
      {children && <div className="max-w-md text-body-sm text-secondary">{children}</div>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 border border-error bg-error-container/40 px-6 py-14 text-center">
      <AlertCircle className="text-error" aria-hidden />
      <p className="text-body-sm text-on-error-container">{message}</p>
      <button type="button" className="btn-primary" onClick={onRetry}>
        {t('Try again')}
      </button>
    </div>
  );
}

export function Notice({ kind = 'info', children, className = '' }: { kind?: 'info' | 'error' | 'success'; children: ReactNode; className?: string }) {
  const cls =
    kind === 'error'
      ? 'border-error bg-error-container text-on-error-container'
      : kind === 'success'
        ? 'border-primary bg-surface-container-lowest text-on-surface'
        : 'border-outline-variant bg-surface-container-low text-on-surface-variant';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 border px-4 py-3 text-body-sm ${cls} ${className}`}>
      {children}
    </div>
  );
}

export function DemoBadge({ children }: { children?: ReactNode }) {
  return <span className="chip border border-dashed border-outline bg-surface-container-low text-on-surface-variant">{children ?? t('Demo simulation')}</span>;
}
