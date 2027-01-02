import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import Brand from '../Brand'
import { Icon } from '../MemberLayout'
import AdminDashboard from './AdminDashboard'
import { Packages, Payouts } from './AdminPackages'
import { AdminNotifications, ReferralTree, Reports, Settings, Support, Transactions, Users } from './AdminPages'

const PAGES = {
  '': ['Dashboard', 'home', AdminDashboard],
  users: ['Users', 'referral', Users],
  packages: ['Packages', 'package', Packages],
  transactions: ['Transactions', 'transactions', Transactions],
  payouts: ['Payouts', 'earnings', Payouts],
  tree: ['Referral Tree', 'tree', ReferralTree],
  notifications: ['Notifications', 'bell', AdminNotifications],
  settings: ['Settings', 'settings', Settings],
  reports: ['Reports', 'reports', Reports],
  support: ['Support', 'help', Support],
}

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

export default function Admin() {
  const { page = '' } = useParams()
  const { key } = useLocation()
  const navigate = useNavigate()
  const [status, setStatus] = useState('checking') // checking, login, ready
  const [overview, setOverview] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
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
  const logout = () => load(async () => { await api('/admin/logout', {}); setStatus('login') })

  const known = PAGES[page]
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
    document.title = `${known?.[0] ?? 'Dashboard'} | Admin`
    refresh()
    return () => { document.title = 'AI RICH MAKER' }
  }, [key, known, refresh])

  if (!known) return <Navigate to="/admin" replace />
  if (status === 'login') return <Login onDone={refresh} />
  if (status === 'checking') {
    return <div className="member-shell loading"><p className="page-message" role={error ? 'alert' : undefined}>{error || 'Loading…'}</p></div>
  }

  const Page = known[2]
  const badges = { packages: overview.package_requests, payouts: overview.payouts_to_approve }
  const waiting = overview.package_requests + overview.payouts_to_approve

  return (
    <div className="member-shell admin-shell">
      {menuOpen && <button type="button" className="menu-cover" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <aside className={menuOpen ? 'side open' : 'side'}>
        <Brand to="/admin" />
        <div className="member-menu">
          <nav aria-label="Admin">
            {Object.entries(PAGES).map(([path, [label, icon]]) => (
              <NavLink key={path} to={path ? `/admin/${path}` : '/admin'} end={path === ''}>
                <Icon name={icon} />{label}
                {badges[path] > 0 && <span className="badge">{badges[path]}<span className="sr-only"> waiting</span></span>}
              </NavLink>
            ))}
            <button type="button" onClick={logout}><Icon name="logout" />Logout</button>
          </nav>
          <div className="member-card premium">
            <Icon name="crown" /><strong>Premium Platform</strong><p>Grow. Refer. Earn.</p>
          </div>
        </div>
      </aside>

      <div className="member-main">
        <header className="member-top">
          <button type="button" className="menu-link" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Icon name="menu" /></button>
          <form
            className="top-search" role="search"
            onSubmit={(e) => { e.preventDefault(); navigate(`/admin/users?q=${encodeURIComponent(new FormData(e.currentTarget).get('q').trim())}`) }}
          >
            <Icon name="search" />
            <input type="search" name="q" maxLength={100} placeholder="Search users, referrals..." aria-label="Search users by name, email, phone or code" />
          </form>
          <Link className="bell" to="/admin/notifications" aria-label={`Notifications, ${waiting} waiting`}>
            <Icon name="bell" />
            {waiting > 0 && <span className="badge">{waiting}</span>}
          </Link>
          <details className="admin-user" key={key}>
            <summary className="who-am-i">
              <span className="avatar">A</span>
              <span><strong>Admin</strong><small>Super Admin</small></span>
              <Icon name="down" />
            </summary>
            <div><Link to="/admin/settings">Settings</Link><button type="button" onClick={logout}>Logout</button></div>
          </details>
        </header>
        <main>
          {error && <p className="error" role="alert">{error}</p>}
          <Page load={load} refresh={refresh} overview={overview} />
        </main>
      </div>
    </div>
  )
}
