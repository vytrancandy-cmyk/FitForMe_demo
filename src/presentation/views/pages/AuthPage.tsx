import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Circle, Inbox, Loader2, MailCheck, MailWarning } from 'lucide-react';
import { CompactHeader } from '../components/navigation/Header';
import { MinimalFooter } from '../components/navigation/Footer';
import { PasswordField, TextField } from '../components/forms/PasswordField';
import { DemoBadge, Notice } from '../components/common/States';
import { Modal } from '../components/common/Modal';
import { useAuth } from '../../model/AuthContext';
import { useUI } from '../context/UIContext';
import { getPendingAdd, setPendingAdd } from '../../model/DesignContext';
import { useDemoInbox } from '../../model/serverData';
import { EMAIL_RE, passwordRules } from '../../../shared/rules/validation';
import { expireEmail, login, register, resendCooldownLeft, resendVerification, verifyToken, type VerifyResult } from '../../controllers/authController';
import { DEMO_ACCOUNTS } from '../../../shared/reference/demoAccounts';
import { formatDateTime } from '../../utils/format';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { t } from '../../../shared/i18n';

type Tab = 'login' | 'register' | 'verify';

function safeRedirect(r: string | null) {
  return r && r.startsWith('/') && !r.startsWith('//') && !r.startsWith('/auth') ? r : null;
}

export default function AuthPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'login';
  const redirect = safeRedirect(params.get('redirect'));
  const verifyParam = params.get('verify');
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const { toast } = useUI();
  useDocumentTitle(tab === 'register' ? t('Register') : tab === 'verify' ? t('Verify email') : t('Sign in'));
  const pending = getPendingAdd();

  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const handledToken = useRef<string | null>(null);
  useEffect(() => {
    if (!verifyParam || handledToken.current === verifyParam) return;
    handledToken.current = verifyParam;
    setVerifyResult(verifyToken(verifyParam));
    const next = new URLSearchParams(params);
    next.delete('verify');
    next.set('tab', 'verify');
    setParams(next, { replace: true });
  }, [verifyParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const setTab = (tb: Tab) => {
    const next = new URLSearchParams(params);
    next.set('tab', tb);
    setParams(next, { replace: true });
  };

  const finish = (role: string) => {
    refresh();
    // FR-35 / FR-09: a pending design goes back to the preview, which adds it to the cart once
    const target = redirect ?? (pending ? safeRedirect(pending.returnTo) : null);
    if (target) navigate(target);
    else navigate(role === 'admin' ? '/admin/catalogue' : '/');
  };

  const cancel = () => {
    // AF1 / FR-09: cancelling keeps the design and leaves the cart unchanged
    if (pending) {
      setPendingAdd(null);
      navigate(pending.returnTo);
    } else navigate(redirect ?? '/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <CompactHeader
        right={
          <button type="button" className="btn-text text-on-surface" onClick={cancel}>
            <ArrowLeft size={14} aria-hidden /> {pending ? t('Cancel & return to design') : redirect ? t('Go back') : t('Back to home')}
          </button>
        }
      />
      <main id="main" className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md">
          {pending && tab !== 'verify' && (
            <Notice className="mb-4">
              <Check size={16} className="mt-0.5 shrink-0" aria-hidden />
              {t('Your design has been kept and will be added to your cart as soon as you sign in or register.')}
            </Notice>
          )}
          <div className="card">
            {tab !== 'verify' && (
              <div role="tablist" aria-label={t('Account access')} className="grid grid-cols-2 border-b border-outline-variant">
                {(['login', 'register'] as const).map((tb) => (
                  <button
                    key={tb}
                    id={`tab-${tb}`}
                    role="tab"
                    type="button"
                    aria-selected={tab === tb}
                    aria-controls={`panel-${tb}`}
                    onClick={() => setTab(tb)}
                    className={`label-caps min-h-12 border-b-2 transition-colors ${tab === tb ? 'border-primary text-on-surface' : 'border-transparent text-secondary hover:text-on-surface'}`}
                  >
                    {tb === 'login' ? t('Sign in') : t('Register')}
                  </button>
                ))}
              </div>
            )}
            <div className="p-6 sm:p-8">
              {tab === 'login' && <LoginPanel onSuccess={finish} onSwitch={() => setTab('register')} />}
              {tab === 'register' && <RegisterPanel onSwitchLogin={() => setTab('login')} onContinue={() => finish('customer')} pendingAdd={!!pending} />}
              {tab === 'verify' && <VerifyPanel result={verifyResult} />}
            </div>
          </div>
          {(tab === 'verify' || (user && !user.verified)) && <DemoInbox />}
          {tab === 'login' && (
            <div className="mt-4 border border-dashed border-outline-variant p-4 text-body-sm">
              <div className="mb-2 flex items-center justify-between">
                <span className="label-caps">{t('Demo accounts')}</span>
                <DemoBadge />
              </div>
              <ul className="space-y-1 text-secondary">
                {DEMO_ACCOUNTS.map((a) => (
                  <li key={a.email}>
                    {t(a.label)}: <span className="text-on-surface">{a.email}</span> / <span className="text-on-surface">{a.password}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {user && tab !== 'verify' && (
            <p className="mt-4 text-center text-body-sm text-secondary">
              {t('You’re signed in as {email}.', { email: user.email })}{' '}
              <button type="button" className="underline" onClick={() => { toast(t('Returned to the previous page.'), 'info'); navigate(redirect ?? '/'); }}>
                {t('Continue')}
              </button>
            </p>
          )}
        </div>
      </main>
      <MinimalFooter />
    </div>
  );
}

function LoginPanel({ onSuccess, onSwitch }: { onSuccess: (role: string) => void; onSwitch: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const { toast } = useUI();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!EMAIL_RE.test(email.trim())) errs.email = t('Please enter a valid email address.');
    if (!password) errs.password = t('Please enter your password.');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const res = await login(email, password);
    setBusy(false);
    if (res.ok) {
      toast(t('Welcome back, {name}!', { name: res.user.fullName }));
      onSuccess(res.user.role);
    } else {
      setPassword('');
      setErrors({ form: res.error });
    }
  };

  return (
    <section id="panel-login" role="tabpanel" aria-labelledby="tab-login">
      <h1 className="text-headline-md">{t('Sign in to FitForMe')}</h1>
      <p className="mt-1 text-body-sm text-secondary">{t('Access your design session and cart, and complete your order.')}</p>
      <form className="mt-6 flex flex-col gap-4" onSubmit={submit} noValidate>
        {errors.form && <Notice kind="error">{errors.form}</Notice>}
        <TextField id="login-email" label={t('Email address')} type="email" value={email} onChange={setEmail} autoComplete="email" error={errors.email} placeholder="name@email.com" inputMode="email" />
        <div>
          <PasswordField id="login-password" label={t('Password')} value={password} onChange={setPassword} autoComplete="current-password" error={errors.password} placeholder={t('Enter your password')} />
          <button type="button" className="mt-2 text-body-sm text-secondary underline hover:text-on-surface" onClick={() => setForgotOpen(true)}>
            {t('Forgot password?')}
          </button>
        </div>
        <button type="submit" className="btn-primary mt-2 w-full" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden />} {t('Sign in')}
        </button>
        <p className="text-center text-body-sm text-secondary">
          {t('Don’t have an account?')}{' '}
          <button type="button" className="text-on-surface underline" onClick={onSwitch}>
            {t('Register')}
          </button>
        </p>
      </form>
      <ForgotPasswordDialog open={forgotOpen} onClose={() => setForgotOpen(false)} initialEmail={email} />
    </section>
  );
}

function ForgotPasswordDialog({ open, onClose, initialEmail }: { open: boolean; onClose: () => void; initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (open) {
      setEmail(initialEmail);
      setSent(false);
      setErr('');
    }
  }, [open, initialEmail]);
  return (
    <Modal open={open} onClose={onClose} title={t('Reset password')} size="sm">
      {sent ? (
        <div className="flex flex-col gap-4 text-body-sm text-on-surface-variant">
          <p>{t('If {email} is registered, password reset instructions have been sent to that inbox.', { email })}</p>
          <DemoBadge>{t('Simulated — no email service connected')}</DemoBadge>
          <button type="button" className="btn-primary" onClick={onClose}>{t('Close')}</button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!EMAIL_RE.test(email.trim())) return setErr(t('Please enter a valid email address.'));
            setSent(true);
          }}
        >
          <TextField id="forgot-email" label={t('Email address')} type="email" value={email} onChange={setEmail} error={err} autoComplete="email" />
          <button type="submit" className="btn-primary">{t('Send instructions')}</button>
        </form>
      )}
    </Modal>
  );
}

function RuleItem({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? 'text-on-surface' : 'text-secondary'}`}>
      {ok ? <CheckCircle2 size={14} aria-hidden /> : <Circle size={14} aria-hidden />}
      {children}
      <span className="sr-only">{ok ? t('(met)') : t('(not met)')}</span>
    </li>
  );
}

function RegisterPanel({ onSwitchLogin, onContinue, pendingAdd }: { onSwitchLogin: () => void; onContinue: () => void; pendingAdd: boolean }) {
  const { refresh } = useAuth();
  const { toast } = useUI();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '', consent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [emailTaken, setEmailTaken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; email: string } | null>(null);
  const rules = passwordRules(form.password);
  const set = (k: keyof typeof form) => (v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const res = await register(form);
    setBusy(false);
    if (res.ok) {
      refresh();
      if (pendingAdd) {
        // W5 / FR-35 / UC-01 step 7: no extra click. Go straight back to the preview, which adds the
        // design to the cart and shows "Added to cart".
        toast(t('Account created. We’ve sent a verification email to {email}.', { email: res.user.email }));
        onContinue();
        return;
      }
      setDone({ name: res.user.fullName, email: res.user.email });
      return;
    }
    setErrors(res.fieldErrors ?? {});
    setEmailTaken(!!res.emailTaken);
    if (res.error) {
      // FR-10: keep name and e-mail, clear both password fields
      setFormError(res.error);
      setForm((f) => ({ ...f, password: '', confirm: '' }));
    }
  };

  if (done) {
    return (
      <section id="panel-register" role="tabpanel" aria-labelledby="tab-register" className="flex flex-col gap-5">
        <MailCheck size={32} aria-hidden />
        <h1 className="text-headline-md">{t('Welcome, {name}!', { name: done.name })}</h1>
        <p className="text-body-sm text-on-surface-variant">
          {t('Your account has been created and you’re signed in. We’ve sent a verification email to {email}. The link is valid for 24 hours.', { email: done.email })}
        </p>
        <Notice>{t('You can use your cart right away, but you need to verify your email before placing an order.')}</Notice>
        <button type="button" className="btn-primary" onClick={onContinue} autoFocus>
          {t('Continue')}
        </button>
      </section>
    );
  }

  return (
    <section id="panel-register" role="tabpanel" aria-labelledby="tab-register">
      <h1 className="text-headline-md">{t('Create an account')}</h1>
      <p className="mt-1 text-body-sm text-secondary">{t('Your current design will be kept after you register.')}</p>
      <form className="mt-6 flex flex-col gap-4" onSubmit={submit} noValidate>
        {formError && <Notice kind="error">{formError}</Notice>}
        <TextField id="reg-name" label={t('Full name')} value={form.fullName} onChange={set('fullName')} autoComplete="name" error={errors.fullName} placeholder="Nguyễn Văn A" />
        <div>
          <TextField id="reg-email" label={t('Email address')} type="email" value={form.email} onChange={set('email')} autoComplete="email" error={errors.email} placeholder="name@email.com" inputMode="email" />
          {emailTaken && (
            <p className="mt-2 text-body-sm">
              <button type="button" className="underline" onClick={onSwitchLogin}>{t('Sign in')}</button> {t('or use “Forgot password?” on the sign-in page.')}
            </p>
          )}
        </div>
        <div>
          <PasswordField id="reg-password" label={t('Password')} value={form.password} onChange={set('password')} autoComplete="new-password" error={errors.password} describedBy="pw-rules" placeholder={t('At least 8 characters')} />
          <ul id="pw-rules" className="mt-2 space-y-1 text-body-sm" aria-live="polite">
            <RuleItem ok={rules.length}>{t('At least 8 characters')}</RuleItem>
            <RuleItem ok={rules.letter}>{t('At least one letter')}</RuleItem>
            <RuleItem ok={rules.digit}>{t('At least one number')}</RuleItem>
          </ul>
        </div>
        <PasswordField id="reg-confirm" label={t('Confirm password')} value={form.confirm} onChange={set('confirm')} autoComplete="new-password" error={errors.confirm} placeholder={t('Re-enter your password')} />
        <div>
          <label className="flex items-start gap-3 text-body-sm">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={form.consent} onChange={(e) => set('consent')(e.target.checked)} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'consent-err' : undefined} />
            <span>{t('I agree to FitForMe’s Terms & Conditions and Privacy Policy, including the processing of my personal data under Law No. 91/2025/QH15.')}</span>
          </label>
          {errors.consent && <p id="consent-err" className="field-error">{errors.consent}</p>}
        </div>
        <button type="submit" className="btn-primary mt-2 w-full" disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden />} {t('Create account')}
        </button>
      </form>
    </section>
  );
}

function VerifyPanel({ result }: { result: VerifyResult | null }) {
  const { user } = useAuth();
  if (!result) {
    return (
      <section className="flex flex-col gap-4">
        <MailWarning size={32} aria-hidden />
        <h1 className="text-headline-md">{t('Verify your email')}</h1>
        {user ? (
          user.verified ? (
            <p className="text-body-sm text-on-surface-variant">{t('{email} has been verified.', { email: user.email })}</p>
          ) : (
            <p className="text-body-sm text-on-surface-variant">{t('Open the link in the verification email sent to {email}. You can resend the email below.', { email: user.email })}</p>
          )
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            <Link className="underline" to="/auth">{t('Sign in')}</Link> {t('to manage email verification.')}
          </p>
        )}
      </section>
    );
  }
  const map = {
    verified: { title: t('Email verified'), text: t('Thank you! You can now place orders.'), icon: <MailCheck size={32} aria-hidden /> },
    expired: { title: t('Link expired'), text: t('Verification links are only valid for 24 hours. Send a new link below.'), icon: <MailWarning size={32} className="text-error" aria-hidden /> },
    used: { title: t('Link already used'), text: t('Each link can only be used once. If your email isn’t verified yet, send a new link.'), icon: <MailWarning size={32} className="text-error" aria-hidden /> },
    invalid: { title: t('Invalid link'), text: t('We couldn’t find this verification link. Send a new link.'), icon: <MailWarning size={32} className="text-error" aria-hidden /> },
  }[result.status];
  return (
    <section className="flex flex-col gap-4" role="status">
      {map.icon}
      <h1 className="text-headline-md">{map.title}</h1>
      <p className="text-body-sm text-on-surface-variant">{map.text}</p>
      <div className="flex flex-wrap gap-2">
        <Link to="/catalogue" className="btn-primary">{t('Go to catalogue')}</Link>
        <Link to="/cart" className="btn-secondary">{t('View cart')}</Link>
      </div>
    </section>
  );
}

/** Simulated mailbox so the e-mail verification flow can be tried without a real Email Service. */
export function DemoInbox() {
  const { user } = useAuth();
  const emails = useDemoInbox();
  const { toast } = useUI();
  const navigate = useNavigate();
  const [, force] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => force((x) => x + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  if (!user) return null;
  const mine = emails.filter((m) => m.userId === user.id);
  const cooldown = resendCooldownLeft(user.id);

  return (
    <section className="mt-4 border border-outline-variant bg-surface-container-lowest p-5" aria-labelledby="inbox-title">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="inbox-title" className="label-caps flex items-center gap-2">
          <Inbox size={14} aria-hidden /> {t('Demo inbox · {email}', { email: user.email })}
        </h2>
        <DemoBadge />
      </div>
      {mine.length === 0 ? (
        <p className="text-body-sm text-secondary">{t('No verification emails yet.')}</p>
      ) : (
        <ul className="divide-y divide-outline-variant border-y border-outline-variant">
          {mine.map((m) => {
            const expired = Date.now() > +new Date(m.expiresAt);
            const state = m.used ? t('Used') : expired ? t('Expired') : t('Expires {time}', { time: formatDateTime(m.expiresAt) });
            return (
              <li key={m.id} className="flex flex-col gap-2 py-3 text-body-sm">
                <p>
                  <span className="font-medium">{t('FitForMe — Verify your email')}</span>
                  <span className="block text-secondary">{t('Sent {time}', { time: formatDateTime(m.sentAt) })} · {state}</span>
                </p>
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="btn-text min-h-8 text-on-surface underline" onClick={() => navigate(`/auth?verify=${m.token}`)}>
                    {t('Open verification link')}
                  </button>
                  {!m.used && !expired && (
                    <button type="button" className="btn-text min-h-8" onClick={() => expireEmail(m.id)}>
                      {t('Simulate expiry')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {!user.verified && (
        <button
          type="button"
          className="btn-secondary mt-4 w-full"
          disabled={cooldown > 0}
          onClick={() => {
            const r = resendVerification(user.id);
            toast(r.message, r.ok ? 'success' : 'error');
          }}
        >
          {cooldown > 0 ? t('Resend in {s} s', { s: Math.ceil(cooldown / 1000) }) : t('Resend verification email')}
        </button>
      )}
    </section>
  );
}
