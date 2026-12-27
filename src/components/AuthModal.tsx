import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LoaderCircle, Lock, Mail, Sparkles, User, X } from 'lucide-react';
import { DEMO_ACCOUNT } from '../../shared/catalog';
import type { AuthResponse } from '../../shared/types';
import { useEscapeKey, useFocusTrap, useLockBodyScroll } from '../hooks/useOverlay';
import { api, ApiError } from '../lib/api';
import type { AuthModalState, AuthReason, AuthTab } from '../types';
import { Portal } from './Portal';

interface AuthModalProps {
  state: AuthModalState | null;
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function reasonCopy(reason: AuthReason | undefined): string | null {
  switch (reason) {
    case 'checkout':
      return 'Sign in to claim the finds in your bag — they’ll be waiting right where you left them.';
    case 'sell':
      return 'Sign in to put your find on the ring. It only takes a minute.';
    case 'account':
      return 'Sign in to visit your stall, manage listings and revisit your purchases.';
    case 'session':
      return 'Your session timed out. Sign in again to pick up where you left off.';
    default:
      return null;
  }
}

export function AuthModal({ state, onClose, onSuccess }: AuthModalProps) {
  if (!state) return null;
  return <AuthDialog key={`${state.tab}-${state.reason ?? 'open'}`} state={state} onClose={onClose} onSuccess={onSuccess} />;
}

function AuthDialog({
  state,
  onClose,
  onSuccess,
}: {
  state: AuthModalState;
  onClose: () => void;
  onSuccess: (auth: AuthResponse) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<AuthTab>(state.tab);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'form' | 'demo' | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useLockBodyScroll(true);
  useFocusTrap(panelRef, true);
  useEscapeKey(
    () => {
      if (!busy) onClose();
    },
    true,
    true,
  );

  const banner = reasonCopy(state.reason);
  const isSignup = tab === 'signup';

  const switchTab = (next: AuthTab) => {
    if (busy || next === tab) return;
    setTab(next);
    setFields({});
    setFormError(null);
    setPassword('');
    setShowPassword(false);
  };

  const runAuth = async (kind: 'form' | 'demo', request: Promise<AuthResponse>) => {
    setBusy(kind);
    setFormError(null);
    setFields({});
    try {
      const auth = await request;
      onSuccess(auth);
    } catch (error) {
      if (!alive.current) return;
      if (error instanceof ApiError) {
        if (error.fields && Object.keys(error.fields).length > 0) {
          setFields(error.fields);
          setFormError(null);
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError('Something went wrong. Please try again.');
      }
      setBusy(null);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const errors: Record<string, string> = {};
    if (isSignup && name.trim().length < 2) errors.name = 'Tell us what to call you (at least 2 characters).';
    if (!email.trim()) errors.email = 'Enter your email address.';
    else if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Enter a valid email address.';
    if (!password) errors.password = 'Enter your password.';
    else if (isSignup && password.length < 8) errors.password = 'Passwords need at least 8 characters.';

    if (Object.keys(errors).length > 0) {
      setFields(errors);
      setFormError(null);
      return;
    }

    const request = isSignup ? api.register(name.trim(), email.trim(), password) : api.login(email.trim(), password);
    void runAuth('form', request);
  };

  const handleDemo = () => {
    if (busy) return;
    setTab('signin');
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    void runAuth('demo', api.login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password));
  };

  return (
    <Portal>
      <div className="overlay-layer modal-layer auth-layer">
        <div className="scrim scrim-strong" onClick={() => !busy && onClose()} aria-hidden="true" />
        <div
          ref={panelRef}
          className="modal auth-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-title"
          tabIndex={-1}
        >
          <button
            type="button"
            className="icon-button modal-close"
            onClick={() => !busy && onClose()}
            aria-label="Close sign in dialog"
          >
            <X size={20} aria-hidden="true" />
          </button>

          <div className="auth-head">
            <span className="eyebrow">Second Spin account</span>
            <h2 id="auth-title" className="auth-title">
              {isSignup ? 'Join the market' : 'Welcome back'}
            </h2>
            <p className="auth-sub">
              {isSignup
                ? 'Save your finds, list your own pieces and keep track of every second spin.'
                : 'Sign in to check out, list a find or manage your stall.'}
            </p>
          </div>

          {banner && (
            <p className="auth-banner" role="note">
              <Sparkles size={15} aria-hidden="true" />
              {banner}
            </p>
          )}

          <div className="auth-tabs" role="group" aria-label="Account access">
            <button
              type="button"
              className={`auth-tab${!isSignup ? ' is-active' : ''}`}
              aria-pressed={!isSignup}
              onClick={() => switchTab('signin')}
              disabled={busy !== null}
            >
              Sign in
            </button>
            <button
              type="button"
              className={`auth-tab${isSignup ? ' is-active' : ''}`}
              aria-pressed={isSignup}
              onClick={() => switchTab('signup')}
              disabled={busy !== null}
            >
              Create account
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {isSignup && (
              <div className="field">
                <label className="field-label" htmlFor="auth-name">
                  Your name
                </label>
                <div className={`input-wrap${fields.name ? ' has-error' : ''}`}>
                  <User size={17} aria-hidden="true" />
                  <input
                    id="auth-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Maya Chen"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-invalid={fields.name ? true : undefined}
                    aria-describedby={fields.name ? 'auth-name-error' : undefined}
                    data-autofocus={isSignup ? true : undefined}
                    disabled={busy !== null}
                    maxLength={50}
                  />
                </div>
                {fields.name && (
                  <p className="field-error" id="auth-name-error" role="alert">
                    {fields.name}
                  </p>
                )}
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="auth-email">
                Email address
              </label>
              <div className={`input-wrap${fields.email ? ' has-error' : ''}`}>
                <Mail size={17} aria-hidden="true" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={fields.email ? true : undefined}
                  aria-describedby={fields.email ? 'auth-email-error' : undefined}
                  data-autofocus={!isSignup ? true : undefined}
                  disabled={busy !== null}
                  maxLength={254}
                />
              </div>
              {fields.email && (
                <p className="field-error" id="auth-email-error" role="alert">
                  {fields.email}
                </p>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <div className={`input-wrap${fields.password ? ' has-error' : ''}`}>
                <Lock size={17} aria-hidden="true" />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={fields.password ? true : undefined}
                  aria-describedby={fields.password ? 'auth-password-error' : isSignup ? 'auth-password-hint' : undefined}
                  disabled={busy !== null}
                  maxLength={128}
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
              {isSignup && !fields.password && (
                <p className="field-hint" id="auth-password-hint">
                  Use 8 characters or more.
                </p>
              )}
              {fields.password && (
                <p className="field-error" id="auth-password-error" role="alert">
                  {fields.password}
                </p>
              )}
            </div>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy !== null}>
              {busy === 'form' ? (
                <>
                  <LoaderCircle size={18} className="spin" aria-hidden="true" />
                  {isSignup ? 'Creating your account…' : 'Signing in…'}
                </>
              ) : isSignup ? (
                'Create my account'
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <div className="auth-demo">
            <div className="auth-demo-copy">
              <span className="auth-demo-title">
                <Sparkles size={14} aria-hidden="true" />
                Just exploring? Use the demo account.
              </span>
              <code>
                {DEMO_ACCOUNT.email} · {DEMO_ACCOUNT.password}
              </code>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleDemo} disabled={busy !== null}>
              {busy === 'demo' ? (
                <>
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  Opening…
                </>
              ) : (
                'Sign in as demo'
              )}
            </button>
          </div>

          <p className="auth-fineprint">
            This is a demo market. Accounts are stored locally for the showcase and no real payments are ever taken.
          </p>
        </div>
      </div>
    </Portal>
  );
}
