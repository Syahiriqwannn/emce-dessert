'use client';
import { useActionState, useState } from 'react';
import { loginAction, type LoginState } from '@/app/(admin)/admin/actions';

export default function LoginForm({ notice }: { notice: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(loginAction, { error: notice, email: '' });
  const [show, setShow] = useState(false);

  return (
    <form className="login-card" action={formAction} autoComplete="off">
      <div className="login-logo"><span>Emcè</span><small>Dessert</small></div>
      <h1>Admin Login</h1>

      <div className="login-note" role="note">
        <span className="ln-icon" aria-hidden="true">🔒</span>
        <p>
          <strong>For admin only.</strong> This login page is for authorised EMCÈ DESSERT staff to manage products.
          Customers do not need to log in &ndash; just browse our menu and order via WhatsApp.<br />
          <em>Halaman ini untuk admin sahaja. Pelanggan tidak perlu log masuk.</em>
        </p>
      </div>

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
          defaultValue={state.email}
          key={state.email}
        />
      </label>
      <label>
        Password
        <span className="pw-wrap">
          <input type={show ? 'text' : 'password'} name="password" id="pw" required />
          <button
            type="button"
            className="pw-toggle"
            id="pwToggle"
            aria-label={show ? 'Hide password' : 'Show password'}
            aria-pressed={show}
            onClick={() => setShow((s) => !s)}
          >
            {show ? 'Hide' : 'Show'}
          </button>
        </span>
      </label>
      <a className="forgot-link" href="/admin/forgot-password">Forgot password? / Lupa password?</a>
      <button className="btn btn-primary btn-block" type="submit" disabled={pending}>
        {pending ? 'Logging in…' : 'Login'}
      </button>
      {/* plain <a>: the website has its own root layout + stylesheet */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="back-link" href="/">← Back to website</a>
    </form>
  );
}
