import './styles.css'
import './public.css'
import './member.css'
import './admin.css'
import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api } from './api'
import Constellation from './Constellation'
import MemberLayout, { MenuPage } from './MemberLayout'
import PublicLayout from './PublicLayout'
import Admin from './pages/Admin'
import AuthPage from './pages/AuthPage'
import Contact from './pages/Contact'
import Dashboard from './pages/Dashboard'
import Home from './pages/Home'
import { BankDetails, DailyPayouts, Help, MyProfile, MyReferrals, Notifications, SelectPackage, TreeView } from './pages/Member'
import Register from './pages/Register'
import { About, Faq, HowItWorks, Packages, Privacy, Product, Referrals, Risk, Terms } from './pages/InfoPages'

function App() {
  const [user, setUser] = useState(undefined) // undefined = still checking
  const [error, setError] = useState('')
  const clearUser = useCallback(() => setUser(null), [])

  useEffect(() => {
    api('/auth/me').then(setUser).catch((err) => {
      if (err.status === 401) setUser(null)
      else setError(err.message)
    })
  }, [])

  // Account pages wait for the login check. Public pages show straight away.
  const whenChecked = (page) => {
    if (error) return <p className="page-message" role="alert">{error}</p>
    if (user === undefined) return <p className="page-message">Loading…</p>
    return page
  }
  const guest = (page) => whenChecked(user ? <Navigate to="/dashboard" replace /> : page)

  return (
    <Routes>
      <Route element={<PublicLayout user={user} />}>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/product" element={<Product />} />
        <Route path="/packages" element={<Packages />} />
        <Route path="/referrals" element={<Referrals />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/about" element={<About />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/risk" element={<Risk />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
      </Route>
      <Route path="/login" element={guest(<AuthPage onLogin={setUser} />)} />
      <Route path="/register" element={guest(<Register onLogin={setUser} />)} />
      <Route element={whenChecked(user ? <MemberLayout onLogout={clearUser} /> : <Navigate to="/login" replace />)}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/account" element={<MenuPage />} />
        <Route path="/account/profile" element={<MyProfile />} />
        <Route path="/account/package" element={<SelectPackage />} />
        <Route path="/account/payouts" element={<DailyPayouts />} />
        <Route path="/account/bank" element={<BankDetails />} />
        <Route path="/account/notifications" element={<Notifications />} />
        <Route path="/account/help" element={<Help />} />
        <Route path="/my-referrals" element={<MyReferrals />} />
        <Route path="/tree" element={<TreeView />} />
      </Route>
      <Route path="/admin/:page?" element={<Admin />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Constellation />
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
