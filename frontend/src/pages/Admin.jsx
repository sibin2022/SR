import { useCallback, useEffect, useState } from 'react'
import { api, date, money } from '../api'
import Brand from '../Brand'
import CopyLink from '../CopyLink'

const TABS = [['users', 'Users'], ['messages', 'Messages'], ['plans', 'Practice plans']]

function Login({ onDone }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/admin/login', Object.fromEntries(new FormData(event.currentTarget)))
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="admin-login auth-form">
      <form onSubmit={submit}>
        <Brand />
        <h1>Admin login</h1>
        <label>Username<input name="username" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>Log in</button>
      </form>
    </main>
  )
}

function Users({ load }) {
  const [rows, setRows] = useState(null)
  const [query, setQuery] = useState('')

  const search = useCallback(
    (q) => load(async () => setRows(await api(`/admin/users?q=${encodeURIComponent(q)}`))), [load],
  )
  useEffect(() => { search('') }, [search])

  return (
    <section>
      <h2>Users</h2>
      <form className="admin-search" onSubmit={(e) => { e.preventDefault(); search(query) }}>
        <label>
          Name, email, phone or code
          <input type="search" maxLength={100} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="quiet">Search</button>
      </form>
      {rows?.length === 0 && <p>No users found.</p>}
      {rows?.length > 0 && (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Phone</th><th>Package</th><th>Code</th><th>Referred by</th><th className="num">Balance</th><th className="num">Invested</th><th>Joined</th></tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td>{u.full_name}</td><td>{u.email}</td><td>{u.phone ?? 'Not added'}</td><td>{u.package ?? 'None'}</td>
                    <td>{u.referral_code}</td><td>{u.referred_by ?? 'Company'}</td>
                    <td className="num">{money(u.balance)}</td><td className="num">{money(u.invested)}</td>
                    <td>{date(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">
            All amounts are pretend money. Balances update when a user opens their dashboard.
            {rows.length === 200 && ' Showing the newest 200 matches.'}
          </p>
        </>
      )}
    </section>
  )
}

function Messages({ load, onChange }) {
  const [rows, setRows] = useState(null)
  const refresh = useCallback(() => load(async () => setRows(await api('/admin/messages'))), [load])
  useEffect(() => { refresh() }, [refresh])

  function remove(row) {
    if (!window.confirm(`Delete the message from ${row.name}? This cannot be undone.`)) return
    load(async () => {
      await api(`/admin/messages/${row.id}`, undefined, 'DELETE')
      await refresh()
      onChange()
    })
  }

  return (
    <section>
      <h2>Messages</h2>
      {rows?.length === 0 && <p>No messages yet. Messages from the contact page will appear here.</p>}
      <ul className="admin-messages">
        {rows?.map((m) => (
          <li key={m.id}>
            <h3>{m.name}</h3>
            <p><a href={`mailto:${m.email}`}>{m.email}</a>, {date(m.created_at)}</p>
            <p className="message-text">{m.message}</p>
            <button className="quiet" onClick={() => remove(m)}>Delete message</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function PlanForm({ plan, load }) {
  const [saved, setSaved] = useState(false)

  function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSaved(false)
    load(async () => {
      await api(`/admin/plans/${plan.id}`, { ...values, active: values.active === 'on' }, 'PUT')
      setSaved(true)
    })
  }

  return (
    <form className="admin-plan" onSubmit={submit} onChange={() => setSaved(false)}>
      <label>Name<input name="name" required minLength={2} maxLength={50} defaultValue={plan.name} /></label>
      <label>Daily rate (%)<input name="daily_rate" type="number" required min="0.0001" max="100" step="0.0001" defaultValue={Number(plan.daily_rate)} /></label>
      <label>Days<input name="duration_days" type="number" required min="1" max="365" defaultValue={plan.duration_days} /></label>
      <label>Minimum (₹)<input name="min_amount" type="number" required min="0.01" max="1000000" step="0.01" defaultValue={Number(plan.min_amount)} /></label>
      <label>Maximum (₹)<input name="max_amount" type="number" required min="0.01" max="1000000" step="0.01" defaultValue={Number(plan.max_amount)} /></label>
      <label className="check"><input name="active" type="checkbox" defaultChecked={plan.active} />Available to users</label>
      <button>Save plan</button>
      {saved && <p className="success" role="status">Plan saved.</p>}
    </form>
  )
}

function Plans({ load }) {
  const [rows, setRows] = useState([])
  useEffect(() => { load(async () => setRows(await api('/admin/plans'))) }, [load])

  return (
    <section>
      <h2>Practice plans</h2>
      <p>These sample plans are no longer shown on the member dashboard. Changes apply to new practice investments only.</p>
      {rows.map((plan) => <PlanForm key={plan.id} plan={plan} load={load} />)}
    </section>
  )
}

export default function Admin() {
  const [status, setStatus] = useState('checking') // checking, login, ready
  const [overview, setOverview] = useState(null)
  const [tab, setTab] = useState('users')
  const [error, setError] = useState('')

  // Runs a request, shows its error, and returns to login if the session has ended.
  const load = useCallback(async (action) => {
    setError('')
    try {
      await action()
    } catch (err) {
      if (err.status === 401 || err.status === 503) setStatus('login')
      else setError(err.message)
    }
  }, [])

  const refresh = useCallback(() => load(async () => {
    setOverview(await api('/admin/overview'))
    setStatus('ready')
  }), [load])

  useEffect(() => {
    document.title = 'Admin | AI RICH MAKER'
    refresh()
    return () => { document.title = 'AI RICH MAKER' }
  }, [refresh])

  if (status === 'login') return <Login onDone={refresh} />
  if (status === 'checking') {
    return <p className="page-message" role={error ? 'alert' : undefined}>{error || 'Loading…'}</p>
  }

  return (
    <>
      <header className="top">
        <Brand />
        <p>Admin panel</p>
        <button
          className="quiet who"
          onClick={() => load(async () => { await api('/admin/logout', {}); setStatus('login') })}
        >
          Log out
        </button>
      </header>
      <main className="dash admin">
        <h1>Admin panel</h1>
        <dl>
          <div><dt>Users</dt><dd>{overview.users}</dd></div>
          <div><dt>Active practice investments</dt><dd>{overview.active_investments}</dd></div>
          <div><dt>Pretend money invested</dt><dd>{money(overview.invested)}</dd></div>
          <div><dt>Messages</dt><dd>{overview.messages}</dd></div>
        </dl>
        <div>
          <CopyLink label="Company referral link" code={overview.company_code} />
          <p className="muted">Use this for your first member, or anyone nobody referred. Members have their own links in their profiles.</p>
        </div>
        <nav className="admin-tabs" aria-label="Admin sections">
          {TABS.map(([id, label]) => (
            <button
              key={id} className={tab === id ? undefined : 'quiet'} aria-current={tab === id ? 'page' : undefined}
              onClick={() => { setTab(id); setError('') }}
            >
              {label}
            </button>
          ))}
        </nav>
        {error && <p className="error" role="alert">{error}</p>}
        {tab === 'users' && <Users load={load} />}
        {tab === 'messages' && <Messages load={load} onChange={refresh} />}
        {tab === 'plans' && <Plans load={load} />}
      </main>
    </>
  )
}
