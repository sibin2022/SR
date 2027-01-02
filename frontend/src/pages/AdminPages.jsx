import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ago, api, date, day as showDay, money } from '../api'
import CopyLink from '../CopyLink'
import { Icon } from '../MemberLayout'
import TreeChart from '../TreeChart'
import { PackageStatus, Panel, Person } from './AdminParts'

function useRows(load, path) {
  const [rows, setRows] = useState(null)
  const fetchRows = useCallback(() => load(async () => setRows(await api(path))), [load, path])
  useEffect(() => { fetchRows() }, [fetchRows])
  return [rows, fetchRows]
}

export function Users({ load }) {
  const query = useSearchParams()[0].get('q') ?? ''
  const [rows] = useRows(load, `/admin/users?q=${encodeURIComponent(query)}`)
  return (
    <>
      <h1>Users</h1>
      {query && <p>Results for “{query}”. <Link to="/admin/users">Show all users</Link></p>}
      {rows?.length === 0 && <p>No users found. Search by name, email, phone or code.</p>}
      {rows?.length > 0 && (
        <Panel title={`${rows.length} ${rows.length === 1 ? 'user' : 'users'}`}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Package</th><th>Status</th><th>Referred by</th><th>Joined On</th></tr></thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td><Person row={u} /></td><td>{u.email}</td><td>{u.phone ?? 'Not added'}</td>
                    <td>{u.package ?? 'None'}{u.requested_package && <small>{u.requested_package} requested</small>}</td>
                    <td><PackageStatus user={u} /></td><td>{u.referred_by ?? 'Company'}</td><td>{date(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 200 && <p className="muted">Showing the newest 200. Use the search box to find others.</p>}
        </Panel>
      )}
    </>
  )
}

const KINDS = { package: 'Package approved', payout: 'Payout approved', commission: 'Referral commission' }

export function Transactions({ load }) {
  const [rows] = useRows(load, '/admin/transactions')
  return (
    <>
      <h1>Transactions</h1>
      <p>Money in is approved packages. Money out is approved payouts and the referral commission on them. The latest 200 are shown.</p>
      {rows?.length === 0 && <p className="muted">No transactions yet.</p>}
      {rows?.length > 0 && (
        <Panel title="Latest transactions">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Package</th><th className="num">Money in</th><th className="num">Money out</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{showDay(r.day)}</td><td><Person row={r} /></td>
                    <td>{KINDS[r.kind]}{r.source && <small>Level {r.level}, from {r.source}</small>}</td><td>{r.package}</td>
                    <td className="num">{r.kind === 'package' ? money(r.amount) : ''}</td>
                    <td className="num">{r.kind !== 'package' ? money(r.amount) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </>
  )
}

export function ReferralTree({ load, overview }) {
  const [tree] = useRows(load, '/admin/tree')
  return (
    <>
      <h1>Referral Tree</h1>
      {tree && (
        <>
          <p>{tree.total} {tree.total === 1 ? 'member' : 'members'} in total. Click anyone with a gold button to open or close their team.</p>
          <TreeChart rootId={0} name="Company" code={overview.company_code} members={tree.members} />
          {tree.total > tree.members.length && <p className="muted">Showing the first {tree.members.length}.</p>}
        </>
      )}
    </>
  )
}

const EVENT_ICONS = { user: 'profile', package: 'package', message: 'help' }

export function AdminNotifications({ load, overview }) {
  const [rows] = useRows(load, '/admin/notifications')
  const waiting = [
    [overview.package_requests, '/admin/packages', 'package requests to approve', 'package request to approve'],
    [overview.payouts_to_approve, '/admin/payouts', 'payouts to approve', 'payout to approve'],
  ].filter(([number]) => number > 0)
  return (
    <>
      <h1>Notifications</h1>
      <Panel title="Waiting for you">
        {waiting.length === 0 ? <p className="muted">Nothing is waiting for you.</p> : (
          <ul className="bullets">{waiting.map(([number, to, many, one]) => <li key={many}><Link to={to}>{number} {number === 1 ? one : many}</Link></li>)}</ul>
        )}
      </Panel>
      <h2>Recent activity</h2>
      {rows?.length === 0 && <p className="muted">Nothing yet.</p>}
      {rows?.length > 0 && (
        <ul className="activity">
          {rows.map((n, i) => (
            <li key={i}>
              <span className="round"><Icon name={EVENT_ICONS[n.kind]} /></span>
              <span>{n.text}</span><time dateTime={n.at}>{ago(n.at)}</time>
            </li>
          ))}
        </ul>
      )}
    </>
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
      <label className="check"><input name="active" type="checkbox" defaultChecked={plan.active} />Available</label>
      <button>Save plan</button>
      {saved && <p className="success" role="status">Plan saved.</p>}
    </form>
  )
}

export function Settings({ load, overview }) {
  const [plans] = useRows(load, '/admin/plans')
  return (
    <>
      <h1>Settings</h1>
      <Panel title="Company referral link">
        <CopyLink label="Link" code={overview.company_code} />
        <p className="muted">Use this for your first member, or anyone nobody referred. Members have their own links in their accounts.</p>
      </Panel>
      <Panel title="Admin password">
        <p>The password is kept in the server’s settings. Change <strong>ADMIN_PASSWORD</strong> in Railway under Variables, or in backend/.env on your PC, then restart the server.</p>
      </Panel>
      <Panel title="Practice plans">
        <p className="muted">From the earlier practice simulator. Members no longer see these, and they don’t affect packages or payouts.</p>
        {plans?.map((plan) => <PlanForm key={plan.id} plan={plan} load={load} />)}
      </Panel>
    </>
  )
}

const monthName = (value) => new Date(`${value}-01T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

export function Reports({ load }) {
  const [rows] = useRows(load, '/admin/reports')

  function download() {
    const lines = [
      'Month,New users,Packages approved,Package value (INR),Payouts paid (INR),Referral commission (INR)',
      ...rows.map((r) => [r.month, r.users, r.packages, r.package_value, r.payouts, r.commissions].join(',')),
    ]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/csv' }))
    link.download = 'monthly-report.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <>
      <h1>Reports</h1>
      {rows?.length === 0 && <p className="muted">Nothing to report yet.</p>}
      {rows?.length > 0 && (
        <Panel title="Monthly summary" action={<button className="quiet" onClick={download}>Download CSV</button>}>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Month</th><th className="num">New users</th><th className="num">Packages approved</th><th className="num">Package value</th><th className="num">Payouts paid</th><th className="num">Referral commission</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <td>{monthName(r.month)}</td><td className="num">{r.users}</td><td className="num">{r.packages}</td>
                    <td className="num">{money(r.package_value)}</td><td className="num">{money(r.payouts)}</td><td className="num">{money(r.commissions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted">Package value is money members paid for packages. It is not profit.</p>
        </Panel>
      )}
    </>
  )
}

export function Support({ load }) {
  const [rows, fetchRows] = useRows(load, '/admin/messages')

  function remove(row) {
    if (!window.confirm(`Delete the message from ${row.name}? This cannot be undone.`)) return
    load(async () => {
      await api(`/admin/messages/${row.id}`, undefined, 'DELETE')
      await fetchRows()
    })
  }

  return (
    <>
      <h1>Support</h1>
      {rows?.length === 0 && <p className="muted">No messages yet. Messages from members and the contact page appear here.</p>}
      {rows?.map((m) => (
        <section className="panel" key={m.id}>
          <header>
            <h2>{m.name}<small><a href={`mailto:${m.email}`}>{m.email}</a>, {date(m.created_at)}</small></h2>
            <button className="quiet" onClick={() => remove(m)}>Delete message</button>
          </header>
          <p className="message-text">{m.message}</p>
        </section>
      ))}
    </>
  )
}
