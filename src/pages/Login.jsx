import { useState } from 'react'
import { ADMIN_LOGIN as DEMO, useAuth } from '../lib/auth'

export function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [state, setState] = useState({ status: 'idle', message: '' })
  const busy = state.status === 'signing-in'

  const submit = async (creds) => {
    setState({ status: 'signing-in', message: '' })
    try {
      await signIn(creds)
    } catch (e) {
      setState({ status: 'error', message: e.message })
    }
  }

  const prefillAndSignIn = () => {
    setEmail(DEMO.email)
    setPassword(DEMO.password)
    submit(DEMO)
  }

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

        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            submit({ email, password })
          }}
        >
          <label className="field">
            <span>Email</span>
            <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={DEMO.email} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <button type="button" className="btn btn-block" onClick={prefillAndSignIn} disabled={busy}>
          Fill admin login &amp; sign in
        </button>

        {state.message && (
          <p className="notice notice-error" role="status">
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
