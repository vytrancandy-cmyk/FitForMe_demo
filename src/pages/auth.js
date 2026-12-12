// 3.2 Register / Login (UC-01) + email verification (FR-07) + password reset.
import { shell } from '../layout.js';
import { esc, qs } from '../core/util.js';
import { toast, modal, arrow } from '../core/ui.js';
import { navigate } from '../core/router.js';
import { PendingAdd, refreshUser, session } from '../core/state.js';
import { garmentSVG } from '../garments.js';
import * as api from '../services/backend.js';

const pwField = (id, label, auto) => `
  <label class="field" for="${id}"><span class="label-caps">${label}</span>
    <span class="input-group"><input class="input" id="${id}" name="${id}" type="password" autocomplete="${auto}" required/>
    <button type="button" class="btn-addon" data-toggle="${id}" aria-label="Show ${label.toLowerCase()}" aria-pressed="false">Show</button></span>
    <span class="err-text" data-err="${id}" hidden></span></label>`;

const textField = (id, label, type = 'text', auto = '', value = '') => `
  <label class="field" for="${id}"><span class="label-caps">${label}</span>
    <input class="input" id="${id}" name="${id}" type="${type}" autocomplete="${auto}" value="${esc(value)}" required/>
    <span class="err-text" data-err="${id}" hidden></span></label>`;

function setErr(form, name, msg) {
  const el = qs(`[data-err="${name}"]`, form);
  const input = form.elements[name];
  if (el) {
    el.hidden = !msg;
    el.innerHTML = msg || '';
  }
  input?.setAttribute('aria-invalid', msg ? 'true' : 'false');
}

export function authPage({ root, query }) {
  refreshUser();
  if (session.user && !PendingAdd.get()) {
    navigate(`#${query.get('next') || '/'}`, { replace: true });
    return;
  }
  const main = shell(root, { header: 'minimal', footer: 'minimal', title: 'Sign in or register' });
  let tab = query.get('tab') === 'register' ? 'register' : 'login';
  const next = query.get('next') || '/';
  const pending = PendingAdd.get();

  const contextNote = pending
    ? `<div class="context-note">${garmentSVG({ garment: pending.garmentSnapshot, color: pending.color, elements: pending.design.elements })}
        <div><div class="label-caps">Your design is saved</div><div class="body-sm muted">Sign in or create an account and we'll add <strong>${esc(pending.name)}</strong> (size ${esc(pending.size)}) to your cart.</div></div></div>`
    : '';

  const draw = (keep = {}) => {
    main.innerHTML = `<div class="auth-wrap"><div class="auth-card">
      ${contextNote}
      <div class="tabs" role="tablist">
        <button role="tab" id="t-login" aria-selected="${tab === 'login'}" aria-controls="p-auth" data-tab="login">Login</button>
        <button role="tab" id="t-register" aria-selected="${tab === 'register'}" aria-controls="p-auth" data-tab="register">Register</button>
      </div>
      <div id="p-auth" role="tabpanel" aria-labelledby="t-${tab}">
      ${
        tab === 'login'
          ? `<form novalidate data-form="login">
              <div class="form-error" data-formerr hidden></div>
              ${textField('email', 'Email address', 'email', 'username', keep.email)}
              ${pwField('password', 'Password', 'current-password')}
              <div class="row-between" style="margin-top:12px"><span></span><button type="button" class="btn-text muted" data-forgot>Forgot password?</button></div>
              <button class="btn btn-block" style="margin-top:28px" type="submit">Sign in ${arrow}</button>
            </form>`
          : `<form novalidate data-form="register">
              <div class="form-error" data-formerr hidden></div>
              ${textField('name', 'Full name', 'text', 'name', keep.name)}
              ${textField('email', 'Email address', 'email', 'email', keep.email)}
              ${pwField('password', 'Password', 'new-password')}
              <ul class="rules" aria-live="polite" data-rules><li data-r="length">8+ characters</li><li data-r="letter">A letter</li><li data-r="digit">A digit</li></ul>
              ${pwField('confirm', 'Confirm password', 'new-password')}
              <div class="field"><label class="check"><input type="checkbox" name="consent" id="consent"/><span>I agree to the <a href="#/info/terms" target="_blank" class="link-btn">Terms</a> and <a href="#/info/privacy" target="_blank" class="link-btn">Privacy Policy</a>, and consent to FitForMe processing my account data.</span></label>
                <span class="err-text" data-err="consent" hidden></span></div>
              <button class="btn btn-block" style="margin-top:28px" type="submit">Create account ${arrow}</button>
            </form>`
      }
      </div>
      <button class="btn-text muted" style="margin-top:24px" data-cancel>Cancel</button>
    </div></div>`;
    bind();
  };

  const finish = (user, registered) => {
    refreshUser();
    const go = () => {
      const p = PendingAdd.get();
      navigate(p ? p.returnTo : `#${next}`, { force: true });
    };
    if (!registered) {
      toast(`Welcome back, ${user.name.split(' ').slice(-1)[0]}.`, 'success');
      return go();
    }
    main.innerHTML = `<div class="auth-wrap"><div class="auth-card">
      <div class="label-caps muted">Account created</div>
      <h1 class="display-md" style="margin:12px 0 16px">Welcome, ${esc(user.name.split(' ').slice(-1)[0])}.</h1>
      <p class="body-sm muted">You're signed in. We've sent a verification link to <strong>${esc(user.email)}</strong>. Verify your email to place orders — the link expires in 24 hours.</p>
      <div class="form-ok" style="margin-top:20px">This prototype delivers email to a simulated inbox. <a class="link-btn" href="#/mailbox" target="_blank" rel="noopener">Open mock inbox</a></div>
      <button class="btn btn-block" data-continue>${PendingAdd.get() ? 'Continue – add design to cart' : 'Continue'} ${arrow}</button>
    </div></div>`;
    qs('[data-continue]', main).addEventListener('click', go);
    qs('[data-continue]', main).focus();
  };

  function bind() {
    main.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        const form = qs('form', main);
        const keep = { email: form.elements.email?.value, name: form.elements.name?.value };
        tab = b.dataset.tab;
        draw(keep);
      })
    );
    main.querySelectorAll('[data-toggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const input = qs(`#${b.dataset.toggle}`, main);
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        b.textContent = show ? 'Hide' : 'Show';
        b.setAttribute('aria-pressed', String(show));
      })
    );
    qs('[data-cancel]', main).addEventListener('click', () => {
      const p = PendingAdd.get();
      if (p) {
        PendingAdd.clear(); // FR-35/46: cancel → cart unchanged, design kept
        toast('Sign-in cancelled. Your design is unchanged.');
        navigate(p.returnTo, { force: true });
      } else navigate(`#${next === '/cart' || next === '/checkout' ? '/' : next}`);
    });
    qs('[data-forgot]', main)?.addEventListener('click', forgot);
    const form = qs('form', main);
    const rules = qs('[data-rules]', main);
    if (rules) {
      form.elements.password.addEventListener('input', (e) => {
        const issues = api.passwordIssues(e.target.value);
        rules.querySelectorAll('li').forEach((li) => li.classList.toggle('ok', !issues.includes(li.dataset.r)));
      });
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = form.elements;
      const err = qs('[data-formerr]', form);
      err.hidden = true;
      ['name', 'email', 'password', 'confirm', 'consent'].forEach((n) => f[n] && setErr(form, n, ''));
      const btn = qs('button[type=submit]', form);
      btn.disabled = true;
      try {
        if (tab === 'login') {
          if (!f.email.value || !f.password.value) {
            if (!f.email.value) setErr(form, 'email', 'Enter your email address.');
            if (!f.password.value) setErr(form, 'password', 'Enter your password.');
            return;
          }
          finish(await api.login({ email: f.email.value, password: f.password.value }), false);
        } else {
          finish(await api.register({ name: f.name.value, email: f.email.value, password: f.password.value, confirm: f.confirm.value, consent: f.consent.checked }), true);
        }
      } catch (ex) {
        if (ex.details?.fields) {
          Object.entries(ex.details.fields).forEach(([k, v]) => setErr(form, k, esc(v)));
          if (ex.code === 'EMAIL_EXISTS' || ex.details.fields.email === 'This email is already registered.') {
            setErr(form, 'email', `This email is already registered. <button type="button" class="link-btn" data-signin>Sign in</button> or <button type="button" class="link-btn" data-reset>reset your password</button>.`);
            qs('[data-signin]', form).onclick = () => {
              const email = f.email.value;
              tab = 'login';
              draw({ email });
            };
            qs('[data-reset]', form).onclick = () => forgot(f.email.value);
          }
          form.querySelector('[aria-invalid=true]')?.focus();
        } else {
          err.textContent = ex.message;
          err.hidden = false;
        }
        // AF3 / FR-10: on failure keep name+email, clear both password fields.
        if (tab === 'register' && ex.code === 'CREATE_FAILED') {
          f.password.value = '';
          f.confirm.value = '';
          rules?.querySelectorAll('li').forEach((li) => li.classList.remove('ok'));
        }
        if (tab === 'login') f.password.value = '';
      } finally {
        btn.disabled = false;
      }
    });
  }

  async function forgot(prefill = '') {
    const email = typeof prefill === 'string' ? prefill : qs('#email', main)?.value || '';
    const v = await modal({
      title: 'Reset your password',
      body: `<p class="body-sm muted">Enter your account email and we'll send you a reset link.</p><label class="field" style="margin-top:16px"><span class="label-caps">Email address</span><input class="input" id="fp-email" type="email" value="${esc(email)}"/></label>`,
      actions: [
        { label: 'Cancel', value: null },
        { label: 'Send reset link', value: 'send', kind: 'primary' },
      ],
      onMount: (p) => setTimeout(() => qs('#fp-email', p).focus(), 50),
    });
    if (v !== 'send') return;
    const val = document.getElementById('fp-email')?.value || email;
    await api.forgotPassword(val);
    toast('If an account exists for that email, a reset link has been sent (see the mock inbox).', 'success', 5000);
  }

  draw();
}

export async function verifyPage({ root, query }) {
  const main = shell(root, { header: 'minimal', footer: 'minimal', title: 'Verify email' });
  main.innerHTML = `<div class="auth-wrap"><div class="auth-card" data-box><div class="loading"><span class="spin"></span><span class="label-caps">Verifying…</span></div></div></div>`;
  const box = qs('[data-box]', main);
  try {
    const user = await api.verifyEmail(query.get('token'));
    refreshUser();
    box.innerHTML = `<div class="label-caps muted">Email verified</div><h1 class="display-md" style="margin:12px 0 16px">You're all set.</h1>
      <p class="body-sm muted">${esc(user.email)} is verified. You can now place orders.</p>
      <div style="display:flex;gap:10px;margin-top:28px;flex-wrap:wrap"><a class="btn" href="#/cart">Go to cart</a><a class="btn btn-outline" href="#/shop">Continue shopping</a></div>`;
  } catch (e) {
    box.innerHTML = `<div class="label-caps warn">Verification failed</div><h1 class="headline-lg" style="margin:12px 0 16px">${esc(e.message)}</h1>
      <p class="body-sm muted">Your verification status hasn't changed. ${session.user ? 'Request a new link below.' : 'Sign in to request a new link.'}</p>
      <div style="margin-top:28px">${session.user ? '<button class="btn" data-resend-new>Send a new verification email</button>' : '<a class="btn" href="#/auth?tab=login&next=/">Sign in</a>'}</div>`;
    qs('[data-resend-new]', box)?.addEventListener('click', async () => {
      try {
        await api.resendVerification();
        toast('A new verification email has been sent.', 'success');
      } catch (ex) {
        toast(ex.message, 'error');
      }
    });
  }
}

export function resetPage({ root, query }) {
  const main = shell(root, { header: 'minimal', footer: 'minimal', title: 'Choose a new password' });
  main.innerHTML = `<div class="auth-wrap"><div class="auth-card"><h1 class="headline-lg" style="margin-bottom:24px">Choose a new password</h1>
    <form novalidate><div class="form-error" data-formerr hidden></div>${pwField('password', 'New password', 'new-password')}${pwField('confirm', 'Confirm password', 'new-password')}
    <button class="btn btn-block" style="margin-top:28px">Save password</button></form></div></div>`;
  main.querySelectorAll('[data-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = qs(`#${b.dataset.toggle}`, main);
      i.type = i.type === 'password' ? 'text' : 'password';
      b.textContent = i.type === 'password' ? 'Show' : 'Hide';
    })
  );
  qs('form', main).addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    try {
      await api.resetPassword(query.get('token'), f.password.value, f.confirm.value);
      toast('Password updated. Please sign in.', 'success');
      navigate('#/auth?tab=login', { force: true });
    } catch (ex) {
      const err = qs('[data-formerr]', main);
      err.textContent = ex.message;
      err.hidden = false;
    }
  });
}
