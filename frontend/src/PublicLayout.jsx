import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

const MENU = [
  ['/product', 'Product'],
  ['/packages', 'Packages'],
  ['/referrals', 'Referrals'],
  ['/how-it-works', 'How it works'],
  ['/about', 'About'],
  ['/faq', 'FAQ'],
  ['/contact', 'Contact'],
]
const LEGAL = [
  ['/risk', 'Risk disclosure'],
  ['/terms', 'Terms'],
  ['/privacy', 'Privacy'],
]

export default function PublicLayout({ user }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
    const name = [...MENU, ...LEGAL].find(([path]) => path === pathname)?.[1]
    document.title = name ? `${name} | AI RICH MAKER` : 'AI RICH MAKER'
    return () => { document.title = 'AI RICH MAKER' }
  }, [pathname])

  return (
    <>
      <header className="site-head">
        <Link to="/" className="brand">AI RICH MAKER</Link>
        <button
          className="quiet menu-button" aria-expanded={open} aria-controls="site-menu"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="site-menu" className={open ? 'open' : undefined} aria-label="Main">
          {MENU.map(([path, label]) => <NavLink key={path} to={path}>{label}</NavLink>)}
          <span className="account">
            {user ? <Link className="button" to="/dashboard">Dashboard</Link> : (
              <>
                <Link to="/login">Log in</Link>
                <Link className="button" to="/register">Create account</Link>
              </>
            )}
          </span>
        </nav>
      </header>

      <main><Outlet /></main>

      <footer className="site-foot">
        <div>
          <p className="brand">AI RICH MAKER</p>
          <p>
            AI Rich Maker is a proposed business and this is a demo site. Packages are not on
            sale, dashboard balances are not real, and trading can result in losses.
          </p>
          <nav aria-label="Footer">
            {[...MENU, ...LEGAL].map(([path, label]) => <Link key={path} to={path}>{label}</Link>)}
          </nav>
        </div>
      </footer>
    </>
  )
}
