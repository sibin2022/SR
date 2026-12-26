import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

export default function AuthPage({ register = false, onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    try {
      onLogin(await api(register ? '/auth/register' : '/auth/login', values))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <section className="auth-intro">
        <Link to="/" className="brand">AI RICH MAKER</Link>
        <h1>Trade smarter. Think smarter. Grow together.</h1>
        <p className="lead">AI trading indicators, strategies and education.</p>
        <p>This is a demo. Dashboard balances and income are not real money.</p>
      </section>

      <main className="auth-form">
        <form onSubmit={submit}>
          <h2>{register ? 'Create your account' : 'Log in'}</h2>
          {register && (
            <label>
              Full name
              <input name="full_name" autoComplete="name" required minLength={2} maxLength={100} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password" type="password" required minLength={register ? 8 : undefined}
              autoComplete={register ? 'new-password' : 'current-password'}
              aria-describedby={register ? 'password-hint' : undefined}
            />
          </label>
          {register && <p id="password-hint" className="hint">Use at least 8 characters.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={busy}>{register ? 'Create account' : 'Log in'}</button>
          <p>
            {register ? 'Already have an account? ' : 'New here? '}
            <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link>
          </p>
        </form>
      </main>
    </div>
  )
}
