'use client';
import { useActionState, useState } from 'react';
import {
  forgotPasswordAction,
  resetPasswordAction,
  type ForgotState,
  type ResetState,
} from '@/app/(admin)/admin/actions';

function Logo() {
  return <div className="login-logo"><span>Emcè</span><small>Dessert</small></div>;
}

/** Step 1: enter email -> reset link is emailed. */
export function ForgotPasswordForm({ linkError }: { linkError: boolean }) {
  const [state, action, pending] = useActionState<ForgotState, FormData>(forgotPasswordAction, {
    sent: false,
    error: linkError ? 'That reset link is invalid or has expired. Please request a new one.' : '',
    email: '',
  });

  if (state.sent) {
    return (
      <div className="login-card">
        <Logo />
        <h1>Check your email</h1>
        <div className="alert alert-success">
          If <strong>{state.email}</strong> is an admin account, a password reset link has been sent.
        </div>
        <p className="hint">
          Open the email and tap <strong>Reset Password</strong>. The link works once and expires after 1 hour.
          Not there? Check your Spam folder.
          <br /><em>Semak emel anda dan tekan pautan untuk tetapkan password baru.</em>
        </p>
        <a className="btn btn-outline btn-block" href="/admin/login">← Back to login</a>
      </div>
    );
  }

  return (
    <form className="login-card" action={action}>
      <Logo />
      <h1>Forgot Password</h1>
      <p className="hint center-text">
        Enter your admin email and we will send you a link to set a new password.
        <br /><em>Masukkan emel admin untuk terima pautan tukar password.</em>
      </p>
      {state.error && <div className="alert alert-error">{state.error}</div>}
      <label>
        Email
        <input
          type="text"
          inputMode="email"
          name="email"
          required
          autoFocus
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="email"
          defaultValue={state.email}
          key={state.email}
        />
      </label>
      <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
        {pending ? 'Sending…' : 'Send reset link'}
      </button>
      <a className="back-link" href="/admin/login">← Back to login</a>
    </form>
  );
}

function PasswordInput({
  name, label, autoFocus, onValue,
}: { name: string; label: string; autoFocus?: boolean; onValue?: (v: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <span className="pw-wrap">
        <input
          type={show ? 'text' : 'password'}
          name={name}
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          autoFocus={autoFocus}
          onChange={(e) => onValue?.(e.target.value)}
        />
        <button
          type="button"
          className="pw-toggle"
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          onClick={() => setShow((s) => !s)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            {show ? (
              <>
                <path d="M3 3l18 18" />
                <path d="M10.6 10.6a2 2 0 002.8 2.8" />
                <path d="M9.9 5.2A10.7 10.7 0 0112 5c5.2 0 8.6 4.2 9.5 6-.4.8-1.3 2.1-2.7 3.3M6.2 6.2C4.3 7.4 3 9.2 2.5 11c.9 1.8 4.3 6 9.5 6 1 0 2-.2 2.8-.5" />
              </>
            ) : (
              <>
                <path d="M2.5 12s3.4-7 9.5-7 9.5 7 9.5 7-3.4 7-9.5 7-9.5-7-9.5-7z" />
                <circle cx="12" cy="12" r="2.5" />
              </>
            )}
          </svg>
        </button>
      </span>
    </label>
  );
}

/** Step 2: set the new password (also used for "Change password" while logged in). */
export function ResetPasswordForm({ email, done }: { email: string; done: boolean }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPasswordAction, { error: '' });
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');

  if (done) {
    return (
      <div className="login-card">
        <Logo />
        <h1>Password updated</h1>
        <div className="alert alert-success">Your new password is saved. Use it next time you log in.</div>
        <a className="btn btn-primary btn-block" href="/admin">Go to Dashboard</a>
      </div>
    );
  }

  return (
    <form className="login-card" action={action}>
      <Logo />
      <h1>Set New Password</h1>
      <p className="hint center-text">For <strong>{email}</strong></p>
      {state.error && <div className="alert alert-error">{state.error}</div>}
      <PasswordInput name="password" label="New password (min. 8 characters)" autoFocus onValue={setPw} />
      <PasswordInput name="confirm" label="Type it again" onValue={setPw2} />
      {pw2 !== '' && (
        <p className={`pw-match ${pw === pw2 && pw.length >= 8 ? 'ok' : 'bad'}`} aria-live="polite">
          {pw !== pw2 ? 'Passwords do not match yet.' : pw.length < 8 ? 'Use at least 8 characters.' : '✓ Passwords match.'}
        </p>
      )}
      <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Save new password'}
      </button>
      <a className="back-link" href="/admin">← Back to dashboard</a>
    </form>
  );
}
