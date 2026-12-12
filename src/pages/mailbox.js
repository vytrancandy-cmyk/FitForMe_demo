// Mock inbox for the simulated Email Service (opened in a new tab, like a real mail client).
import { esc, fmtDateTime } from '../core/util.js';
import { EmailService } from '../services/emailService.js';
import { expireVerificationLink } from '../services/backend.js';
import { toast } from '../core/ui.js';

export function mailboxPage({ root, query }) {
  document.title = 'Mock inbox – Email Service (simulated)';
  let selected = query.get('id');
  const draw = () => {
    const mails = EmailService.list();
    if (!selected && mails[0]) selected = mails[0].id;
    const m = mails.find((x) => x.id === selected);
    root.innerHTML = `
      <header class="site-header slim"><div class="container hdr"><span class="brand">Mailbox</span><span class="label-caps muted hdr-title">Simulated Email Service · not real email</span><div class="hdr-actions"><a class="nav-link" href="#/">Open FitForMe</a></div></div></header>
      <div class="mail">
        <div class="mail-list" role="list">
          ${mails.length ? mails.map((x) => `<button role="listitem" data-id="${x.id}" aria-pressed="${x.id === selected}" class="${x.read ? '' : 'unread'}"><div class="label-micro muted">${esc(x.to)} · ${fmtDateTime(x.sentAt)}</div><div class="subj body-sm">${esc(x.subject)}</div></button>`).join('') : '<p class="body-sm muted" style="padding:20px">No emails yet. Register an account to receive a verification email.</p>'}
        </div>
        <div class="mail-view">${
          m
            ? `<div class="label-micro muted">From: FitForMe &lt;no-reply@fitforme.vn&gt; · To: ${esc(m.to)}</div><h1 class="headline-lg" style="margin-top:12px">${esc(m.subject)}</h1><div class="label-micro muted" style="margin-top:8px">${fmtDateTime(m.sentAt)}</div>
               <div class="mail-body body-lg">${esc(m.text)}</div>
               ${m.link ? `<p style="margin-top:32px"><a class="btn" href="${esc(m.link)}" data-open>${esc(m.linkLabel || 'Open link')}</a></p>` : ''}
               ${m.link?.includes('verify') ? `<p style="margin-top:24px"><button class="btn-text muted" data-expire>Demo: make this link expired (25 hours old)</button></p>` : ''}`
            : '<p class="muted">Select a message.</p>'
        }</div>
      </div>`;
    if (m && !m.read) EmailService.markRead(m.id);
    root.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => ((selected = b.dataset.id), draw())));
    root.querySelector('[data-expire]')?.addEventListener('click', () => {
      expireVerificationLink(new URLSearchParams(m.link.split('?')[1]).get('token'));
      toast('Link is now expired.');
    });
  };
  draw();
  const onMail = () => draw();
  const onStorage = (e) => e.key === 'ffm.ext.email' && draw();
  window.addEventListener('ffm:email', onMail);
  window.addEventListener('storage', onStorage);
  return {
    cleanup() {
      window.removeEventListener('ffm:email', onMail);
      window.removeEventListener('storage', onStorage);
    },
  };
}
