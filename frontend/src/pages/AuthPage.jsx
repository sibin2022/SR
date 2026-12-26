import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import Brand from '../Brand'

export default function AuthPage({ onLogin }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    try {
      onLogin(await api('/auth/login', values))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <section className="auth-intro">
        <Brand />
        <h1>Trade smarter. Think smarter. Grow together.</h1>
        <p className="lead">AI trading indicators, strategies and education.</p>
        <p>This is a demo. Dashboard balances and income are not real money.</p>
      </section>

      <main className="auth-form">
        <form onSubmit={submit}>
          <h2>Log in</h2>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={busy}>Log in</button>
          <p>New here? <Link to="/register">Create an account</Link></p>
        </form>
      </main>
    </div>
  )
}
