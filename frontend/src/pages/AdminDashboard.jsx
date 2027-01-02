import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money, recent as shortDate } from '../api'
import { Icon } from '../MemberLayout'
import { PackageApprovals, PayoutApprovals } from './AdminPackages'
import { Avatar, PackageStatus, Panel } from './AdminParts'
import { EarningsChart, PackageDonut } from './Charts'

const PERIODS = [[7, '7D', 'Last 7 Days'], [30, '30D', 'Last 30 Days'], [90, '90D', 'Last 90 Days'], [365, '1Y', 'Last Year']]
const rupees = (value) => money(value).replace(/\.00$/, '')
const count = (value) => Number(value).toLocaleString('en-IN')

// Solid icons for the four figures.
const SOLID = {
  users: <><circle cx="12" cy="7" r="3.6" /><path d="M5.6 19.500c0-4.300 2.700-7 6.400-7s6.400 2.700 6.400 7Z" /><circle cx="4.300" cy="8.800" r="2.500" /><circle cx="19.700" cy="8.800" r="2.500" /><path d="M.300 17.300c0-3 1.600-5 4-5 .900 0 1.600.200 2.300.700-1.500 1.200-2.400 2.700-2.600 4.300ZM23.700 17.300c0-3-1.600-5-4-5-.900 0-1.600.200-2.300.700 1.500 1.200 2.400 2.700 2.600 4.300Z" /></>,
  coins: <><rect x="10" y="3" width="12.500" height="4" rx="2" /><rect x="11" y="8" width="12.500" height="4" rx="2" /><rect x="10" y="13" width="12.500" height="4" rx="2" /><rect x="11" y="18" width="12.500" height="4" rx="2" /><rect x=".500" y="13" width="8.500" height="4" rx="2" /><rect x="1.300" y="18" width="8.500" height="4" rx="2" /></>,
  share: <><path d="M17.500 5.500 6.500 12l11 6.500" fill="none" stroke="currentColor" strokeWidth="2.200" /><circle cx="18" cy="5" r="4" /><circle cx="5.500" cy="12" r="4" /><circle cx="18" cy="19" r="4" /></>,
  wallet: <path fillRule="evenodd" d="M4 7.500 17 2.800c1-.400 2 .300 2 1.400v2.300h1.500A2.500 2.500 0 0 1 23 9v2.500h-5.500a3 3 0 0 0 0 6H23V19a2.500 2.500 0 0 1-2.500 2.500h-17A2.500 2.500 0 0 1 1 19V9.500c0-.900 1.500-1.500 3-2ZM17.500 13H23v3h-5.500a1.500 1.500 0 0 1 0-3Z" />,
}

function Change({ total, before }) {
  const [now, then] = [Number(total), Number(before)]
  if (now === then) return <small className="change">No change</small>
  if (then === 0) return <small className="change up">↑ New</small>
  return <small className="change up">↑ +{(((now - then) / then) * 100).toFixed(1)}%</small>
}

export default function AdminDashboard({ overview, load, refresh }) {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [recent, setRecent] = useState([])

  const update = useCallback(() => load(async () => {
    const [figures, users] = await Promise.all([
      api(`/admin/dashboard?days=${days}`), api('/admin/users?limit=5'),
    ])
    setData(figures)
    setRecent(users)
  }), [load, days])
  useEffect(() => { update() }, [update])
  const changed = () => { refresh(); update() }

  if (!data) return <p>Loading…</p>
  const tiles = [
    ['/admin/users', 'users', 'Total Users', count(data.users.total), data.users],
    ['/admin/transactions', 'coins', 'Total Earnings', rupees(data.earnings.total), data.earnings],
    ['/admin/tree', 'share', 'Active Referrals', count(data.referrals.total), data.referrals],
    ['/admin/payouts', 'wallet', 'Total Payouts', rupees(data.payouts.total), data.payouts],
  ]
  return (
    <>
      <header className="admin-head">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Welcome back! Here’s what’s happening today.</p>
        </div>
        <label className="period">
          <span className="sr-only">Period</span><Icon name="calendar" />
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {PERIODS.map(([value, , label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </header>

      <div className="tiles">
        {tiles.map(([to, icon, label, value, figure]) => (
          <Link key={label} to={to}>
            <svg className="solid" viewBox="0 0 24 24" aria-hidden="true">{SOLID[icon]}</svg>
            <span className="tile-label">{label}</span>
            <strong>{value}</strong>
            <Change {...figure} />
          </Link>
        ))}
      </div>

      {overview.package_requests + overview.payouts_to_approve > 0 && (
        <div className="admin-row halves">
          <Panel icon="package" title="Package Approvals" link="/admin/packages">
            <PackageApprovals load={load} onChange={changed} />
          </Panel>
          <Panel icon="earnings" title="Payout Approvals" link="/admin/payouts">
            <PayoutApprovals load={load} onChange={changed} />
          </Panel>
        </div>
      )}

      <div className="admin-row">
        <Panel
          icon="reports" title="Earnings Overview" note="Value of approved packages"
          action={(
            <div className="switch" role="group" aria-label="Period">
              {PERIODS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)}>{label}</button>
              ))}
            </div>
          )}
        >
          <EarningsChart days={data.days} />
        </Panel>
        <Panel icon="package" title="Package Distribution"><PackageDonut packages={data.packages} /></Panel>
      </div>

      <div className="admin-row">
        <Panel icon="referral" title="Recent Users" link="/admin/users">
          <div className="table-wrap">
            <table className="recent">
              <thead><tr><th>Name</th><th>Phone</th><th>Package</th><th>Joined On</th><th>Status</th></tr></thead>
              <tbody>
                {recent.map((u) => (
                  <tr key={u.id}>
                    <td><span className="person"><Avatar name={u.full_name} />{u.full_name}</span></td>
                    <td>{u.phone ?? 'Not added'}</td><td>{u.package ?? u.requested_package ?? 'None'}</td>
                    <td>{shortDate(u.created_at)}</td><td><PackageStatus user={u} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel icon="crown" title="Top Referers" link="/admin/tree">
          {data.referrers.length === 0 ? <p className="muted">Nobody has referred anyone yet.</p> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>User</th><th className="num">Referrals</th><th className="num">Earnings</th></tr></thead>
                <tbody>
                  {data.referrers.map((r) => (
                    <tr key={r.id}>
                      <td><span className="person"><Icon name="crown" />{r.full_name}</span></td>
                      <td className="num">{r.referrals}</td><td className="num">{money(r.earnings)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
