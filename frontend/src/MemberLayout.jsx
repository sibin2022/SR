import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { api } from './api'
import Brand from './Brand'

const ICONS = {
  home: 'M3 11 12 3l9 8M5.500 9.500V21h13V9.500M10 21v-6h4v6',
  profile: 'M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c0-4 3.500-6 7.500-6s7.500 2 7.500 6Z',
  package: 'M12 2.500 20.500 7v10L12 21.500 3.500 17V7ZM3.500 7 12 11.500 20.500 7M12 11.500v10',
  bank: 'M3 9.500 12 4l9 5.500ZM5.500 10v8M10 10v8M14 10v8M18.500 10v8M3 20.500h18',
  referral: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-3.500 3-5.500 6.500-5.500s6.500 2 6.500 5.500ZM16 4.500a3.500 3.500 0 0 1 0 6M18 14.800c2.200.700 3.500 2.500 3.500 5.200',
  tree: 'M9.500 3h5v5h-5ZM2.500 16h5v5h-5ZM16.500 16h5v5h-5ZM12 8v4M5 16v-4h14v4',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15ZM10 21h4',
  help: 'M12 21.500a9.500 9.500 0 1 0 0-19 9.500 9.500 0 0 0 0 19ZM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17v.100',
  earnings: 'M7 4.500h10M7 9h10M7 4.500h3.500a4.500 4.500 0 0 1 0 9H7l7.500 7',
  menu: 'M4 7h16M4 12h16M4 17h16',
  logout: 'M10 4H4v16h6M9 12h11.500M16.500 8l4 4-4 4',
}
const ITEMS = [
  ['/account/profile', 'My Profile', 'profile'],
  ['/account/package', 'Package', 'package'],
  ['/account/bank', 'Bank Details', 'bank'],
  ['/my-referrals', 'Referral & Earnings', 'referral'],
  ['/tree', 'Tree View', 'tree'],
  ['/account/notifications', 'Notifications', 'bell'],
  ['/account/help', 'Help & Support', 'help'],
]
const BAR = [
  ['/dashboard', 'Home', 'home'],
  ['/tree', 'Tree', 'tree'],
  ['/my-referrals', 'Referral', 'referral'],
  ['/account', 'Profile', 'profile'],
]

export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>

function Menu({ account, logout }) {
  return (
    <div className="member-menu">
      <div className="member-card">
        <span className="avatar" aria-hidden="true">{account.full_name[0].toUpperCase()}</span>
        <div>
          <strong>{account.full_name}</strong>
          <p>{account.referral_code}</p>
          <p>{account.package ? `${account.package} package` : 'No package chosen'}</p>
        </div>
      </div>
      <nav aria-label="Account">
        <NavLink to="/dashboard" className="menu-home"><Icon name="home" />Home</NavLink>
        {ITEMS.map(([path, label, icon]) => (
          <NavLink key={path} to={path}>
            <Icon name={icon} />{label}
            {icon === 'bell' && account.unread > 0 && (
              <span className="badge">{account.unread}<span className="sr-only"> unread</span></span>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={logout}><Icon name="logout" />Logout</button>
      </nav>
    </div>
  )
}

export const useMember = useOutletContext

// The menu on its own page, for phones. Wider screens show it beside every page.
export function MenuPage() {
  return <Menu {...useMember()} />
}

export default function MemberLayout({ onLogout }) {
  const { pathname } = useLocation()
  const [account, setAccount] = useState(null)
  const [error, setError] = useState('')

  // Runs a request. Shows its error, or returns to login if the session has ended.
  const load = useCallback(async (action) => {
    try {
      await action()
      setError('')
    } catch (err) {
      if (err.status === 401) onLogout()
      else setError(err.message)
    }
  }, [onLogout])
  const refresh = useCallback(() => load(async () => setAccount(await api('/account'))), [load])
  const logout = () => load(async () => { await api('/auth/logout', {}); onLogout() })

  useEffect(() => {
    window.scrollTo(0, 0)
    refresh()
    const name = [...ITEMS, ...BAR].find(([path]) => path === pathname)?.[1]
    document.title = `${name} | AI RICH MAKER`
    return () => { document.title = 'AI RICH MAKER' }
  }, [pathname, refresh])

  if (!account) return <p className="page-message" role={error ? 'alert' : undefined}>{error || 'Loading…'}</p>

  return (
    <>
      <header className="member-top">
        <div>
          <Link className="menu-link" to="/account" aria-label="Menu"><Icon name="menu" /></Link>
          <Brand />
          <Link className="bell" to="/account/notifications" aria-label={`Notifications, ${account.unread} unread`}>
            <Icon name="bell" />
            {account.unread > 0 && <span className="badge">{account.unread}</span>}
          </Link>
          <Link className="avatar" to="/account/profile" aria-label="My Profile">{account.full_name[0].toUpperCase()}</Link>
        </div>
      </header>
      <div className={pathname === '/account' ? 'member menu-only' : 'member'}>
        {pathname !== '/account' && <aside><Menu account={account} logout={logout} /></aside>}
        <main>
          {error && <p className="error" role="alert">{error}</p>}
          <Outlet context={{ account, refresh, load, logout, onLogout }} />
        </main>
      </div>
      <nav className="bottom-bar" aria-label="Main">
        {BAR.map(([path, label, icon]) => (
          <NavLink key={path} to={path}><Icon name={icon} />{label}</NavLink>
        ))}
      </nav>
    </>
  )
}

export function MemberPage({ title, intro, wide = false, children }) {
  return (
    <div className={wide ? 'member-page wide' : 'member-page'}>
      <header>
        <Link className="back" to="/account" aria-label="Back to menu">
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4M10 6l-6 6 6 6" /></svg>
        </Link>
        <h1>{title}</h1>
      </header>
      {intro && <p>{intro}</p>}
      {children}
    </div>
  )
}
