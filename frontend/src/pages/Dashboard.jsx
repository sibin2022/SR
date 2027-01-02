import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ago, api, day, money } from '../api'
import { PACKAGES } from '../content'
import { Icon, useMember } from '../MemberLayout'
import { PayoutFigures, PayoutStatus } from './Member'

const activityIcon = (text) => {
  if (/payout|commission/.test(text)) return 'earnings'
  if (text.includes('joined with')) return 'referral'
  if (text.includes('package')) return 'package'
  if (text.includes('bank')) return 'bank'
  return 'bell'
}

export default function Dashboard() {
  const { account, load } = useMember()
  const [levels, setLevels] = useState(null)
  const [activity, setActivity] = useState(null)
  const [payouts, setPayouts] = useState(null)
  const [commission, setCommission] = useState(0)

  useEffect(() => {
    load(async () => {
      const [team, list, paid, referral] = await Promise.all([
        api('/account/team'), api('/account/notifications'), api('/account/payouts'),
        api('/account/referral-earnings'),
      ])
      setLevels(team.levels.length)
      setActivity(list.slice(0, 5))
      setPayouts(paid)
      setCommission(Number(referral.total))
    })
  }, [load])

  const { package: active, requested_package: requested } = account
  const price = PACKAGES.find(([name]) => name === active)?.[1]
  const tiles = [
    ['/account/payouts', 'earnings', 'Total Earnings', payouts ? money(Number(payouts.earned) + commission) : '…', commission > 0 && `${money(commission)} from referrals`],
    ['/account/package', 'package', 'My Package', active ?? requested ?? 'Choose', price ?? (requested && 'Waiting for approval')],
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

      {payouts && (
        <section>
          <div className="section-row">
            <h2>Daily Payouts</h2>
            <Link to="/account/payouts">View all</Link>
          </div>
          <PayoutFigures payouts={payouts} />
          {payouts.rows.length > 0 && (
            <ul className="activity">
              {payouts.rows.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <span className="round"><Icon name="earnings" /></span>
                  <span>{money(r.amount)} for {day(r.day)}</span>
                  <PayoutStatus status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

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
