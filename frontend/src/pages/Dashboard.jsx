import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ago, api, money } from '../api'
import { PACKAGES } from '../content'
import { Icon, useMember } from '../MemberLayout'

const activityIcon = (text) => {
  if (text.includes('joined with')) return 'referral'
  if (text.includes('package')) return 'package'
  if (text.includes('bank')) return 'bank'
  return 'bell'
}

export default function Dashboard() {
  const { account, load } = useMember()
  const [levels, setLevels] = useState(null)
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    load(async () => {
      const [team, list] = await Promise.all([api('/account/team'), api('/account/notifications')])
      setLevels(team.levels.length)
      setActivity(list.slice(0, 5))
    })
  }, [load])

  const price = PACKAGES.find(([name]) => name === account.package)?.[1]
  const tiles = [
    ['/my-referrals', 'earnings', 'Total Earnings', money(0)],
    ['/account/package', 'package', 'My Package', account.package ?? 'Choose', price],
    ['/my-referrals', 'referral', 'Referrals', account.referrals],
    ['/tree', 'tree', 'Tree Level', levels ?? '…'],
  ]
  const actions = [
    ['/tree', 'tree', 'View Tree'],
    ['/my-referrals', 'referral', 'Refer Friends'],
    ['/account/bank', 'bank', account.bank ? 'Bank Details' : 'Add Bank Details'],
  ]

  return (
    <div className="home">
      <section className="welcome">
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" /><path d="m14 25 7 7 14-15" /></svg>
        <div>
          <h1>Account Active</h1>
          <p>Welcome back, {account.full_name}!</p>
        </div>
        <span className="member-id">Member ID: {account.referral_code}</span>
      </section>

      <div className="tiles">
        {tiles.map(([to, icon, label, value, extra]) => (
          <Link key={label} to={to}>
            <span className="round"><Icon name={icon} /></span>
            <span className="tile-label">{label}</span>
            <strong>{value}</strong>
            {extra && <small>{extra}</small>}
          </Link>
        ))}
      </div>

      <section>
        <h2>Quick Actions</h2>
        <div className="quick-actions">
          {actions.map(([to, icon, label]) => <Link key={to} to={to}><Icon name={icon} />{label}</Link>)}
        </div>
      </section>

      <section>
        <div className="section-row">
          <h2>Recent Activity</h2>
          <Link to="/account/notifications">View all</Link>
        </div>
        {activity?.length === 0 && <p className="muted">Nothing yet. New referrals and account changes will be listed here.</p>}
        {activity?.length > 0 && (
          <ul className="activity">
            {activity.map((n) => (
              <li key={n.id}>
                <span className="round"><Icon name={activityIcon(n.text)} /></span>
                <span>{n.text}</span>
                <time dateTime={n.created_at}>{ago(n.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
