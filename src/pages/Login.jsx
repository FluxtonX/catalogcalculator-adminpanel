import { useState } from 'react'
import { supabase } from '../lib/supabase'

// Prefill credentials come from .env and exist ONLY in `npm run dev`.
// Vite strips this branch from production builds, so the password never
// ships to a deployed site.
const DEV_ADMIN = import.meta.env.DEV
  ? { email: import.meta.env.VITE_DEV_ADMIN_EMAIL, password: import.meta.env.VITE_DEV_ADMIN_PASSWORD }
  : null
const canPrefill = !!(DEV_ADMIN?.email && DEV_ADMIN?.password)

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })

  const signIn = async (creds) => {
    setState({ status: 'signing-in', message: '' })
    const { error } = await supabase.auth.signInWithPassword({ email: creds.email.trim(), password: creds.password })
    if (error) setState({ status: 'error', message: error.message })
    // On success the auth listener swaps this screen for the dashboard.
  }

  const onSubmit = (e) => {
    e.preventDefault()
    signIn({ email, password })
  }

  const prefillAndSignIn = () => {
    setEmail(DEV_ADMIN.email)
    setPassword(DEV_ADMIN.password)
    signIn(DEV_ADMIN)
  }

  const busy = state.status === 'signing-in'

  return (
    <div className="auth-screen">
      <div className="card auth-card">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">CC</span>
          <div>
            <div className="brand-name">Catalog Calculator</div>
            <div className="brand-sub">Admin panel</div>
          </div>
        </div>
        <h1>Sign in</h1>
        <p className="muted">Admins only.</p>

        <form onSubmit={onSubmit} className="stack">
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {canPrefill && (
          <>
            <div className="divider">
              <span>dev only</span>
            </div>
            <button type="button" className="btn btn-block" onClick={prefillAndSignIn} disabled={busy}>
              Fill admin login &amp; sign in
            </button>
          </>
        )}
        {state.message && (
          <p className={`notice ${state.status === 'error' ? 'notice-error' : 'notice-ok'}`} role="status">
            {state.message}
          </p>
        )}
      </div>
    </div>
  )
}

export function Splash({ text = 'Loading…' }) {
  return (
    <div className="auth-screen">
      <p className="muted">{text}</p>
    </div>
  )
}
