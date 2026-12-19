import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Modal } from '../common/Modal';
import { INFO, InfoBody, type InfoKey } from '../../content/infoContent';
import { t } from '../../../../shared/i18n';

function useInfo() {
  const [key, setKey] = useState<InfoKey | null>(null);
  const dialog = (
    <Modal open={!!key} onClose={() => setKey(null)} title={key ? t(INFO[key].title) : ''}>
      <div className="space-y-3 text-body-sm text-on-surface-variant">{key && <InfoBody k={key} />}</div>
    </Modal>
  );
  return { open: setKey, dialog };
}

const linkCls = 'text-body-sm text-secondary transition-colors hover:text-on-surface text-left';

/** Standard customer footer: About, Quick links, Help / FAQ, Social + legal row. */
export function Footer() {
  const { open, dialog } = useInfo();
  return (
    <footer className="mt-auto border-t border-outline-variant bg-surface-container-lowest">
      <div className="container-page grid grid-cols-1 gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <h2 className="label-caps text-on-surface">{t('About FitForMe')}</h2>
          <p className="max-w-xs text-body-sm text-secondary">
            {t('A personalised clothing studio for Vietnam’s Gen Z — design online, preview in 3D and try on with your camera before you order.')}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="label-caps text-on-surface">{t('Quick links')}</h2>
          <Link to="/" className={linkCls}>{t('Home')}</Link>
          <Link to="/catalogue" className={linkCls}>{t('Catalogue')}</Link>
          <Link to="/customise" className={linkCls}>{t('Design studio')}</Link>
          <Link to="/#about" className={linkCls}>{t('How it works')}</Link>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="label-caps text-on-surface">{t('Help / FAQ')}</h2>
          <button type="button" className={linkCls} onClick={() => open('sizing')}>{t('Sizes & specs')}</button>
          <button type="button" className={linkCls} onClick={() => open('artwork')}>{t('Print & patch guidelines')}</button>
          <button type="button" className={linkCls} onClick={() => open('shipping')}>{t('Delivery & production')}</button>
          <button type="button" className={linkCls} onClick={() => open('camera')}>{t('Camera privacy')}</button>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="label-caps text-on-surface">{t('Social')}</h2>
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" className={linkCls}>Instagram <span className="sr-only">{t('(opens in a new tab)')}</span></a>
          <a href="https://www.tiktok.com/" target="_blank" rel="noreferrer" className={linkCls}>TikTok <span className="sr-only">{t('(opens in a new tab)')}</span></a>
          <a href="https://www.pinterest.com/" target="_blank" rel="noreferrer" className={linkCls}>Pinterest <span className="sr-only">{t('(opens in a new tab)')}</span></a>
        </div>
      </div>
      <div className="border-t border-outline-variant">
        <div className="container-page flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="label-micro text-secondary">{t('© 2026 FitForMe Studio. All rights reserved.')}</p>
          <div className="flex gap-6">
            <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('privacy')}>{t('Privacy Policy')}</button>
            <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('terms')}>{t('Terms & Conditions')}</button>
          </div>
        </div>
      </div>
      {dialog}
    </footer>
  );
}

/** Minimal footer for focused flows (auth, editor, preview, checkout). */
export function MinimalFooter({ secure, camera }: { secure?: boolean; camera?: boolean }) {
  const { open, dialog } = useInfo();
  return (
    <footer className="mt-auto border-t border-outline-variant bg-surface-container-lowest">
      <div className="container-page flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="label-micro flex items-center gap-2 text-secondary">
          {secure && <Lock size={12} aria-hidden />}
          {secure ? t('Secure payment via an external gateway · FitForMe never stores card details') : '© 2026 FitForMe Studio'}
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {camera && (
            <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('camera')}>{t('Camera privacy')}</button>
          )}
          <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('artwork')}>{t('Help')}</button>
          <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('privacy')}>{t('Privacy Policy')}</button>
          <button type="button" className="label-micro text-secondary hover:text-on-surface" onClick={() => open('terms')}>{t('Terms')}</button>
        </div>
      </div>
      {dialog}
    </footer>
  );
}
