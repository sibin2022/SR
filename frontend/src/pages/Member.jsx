import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, date, day, money } from '../api'
import { PACKAGES } from '../content'
import CopyLink from '../CopyLink'
import { MemberPage, useMember } from '../MemberLayout'
import TreeChart from '../TreeChart'
import { ContactForm } from './Contact'
import { FaqList } from './InfoPages'

// Sends a form and keeps its result message.
function useSave() {
  const { refresh, onLogout } = useMember()
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)

  async function save(action, success) {
    setBusy(true)
    setStatus(null)
    try {
      await action()
      await refresh()
      setStatus({ text: success })
    } catch (err) {
      if (err.status === 401) onLogout()
      else setStatus({ text: err.message, error: true })
    } finally {
      setBusy(false)
    }
  }
  const note = status && (
    <p className={status.error ? 'error' : 'success'} role={status.error ? 'alert' : 'status'}>{status.text}</p>
  )
  return { save, busy, note, setStatus }
}

function useTeam() {
  const { load } = useMember()
  const [team, setTeam] = useState(null)
  useEffect(() => { load(async () => setTeam(await api('/account/team'))) }, [load])
  return team
}

export function MyProfile() {
  const { account } = useMember()
  return (
    <MemberPage title="My Profile">
      <dl className="details">
        <div><dt>Name</dt><dd>{account.full_name}</dd></div>
        <div><dt>Email</dt><dd>{account.email}</dd></div>
        <div><dt>Phone number</dt><dd>{account.phone ?? 'Not added'}</dd></div>
        <div><dt>Registration code</dt><dd>{account.referral_code}</dd></div>
        <div><dt>Joined with reference code</dt><dd>{account.referred_by ?? 'Company'}</dd></div>
        <div><dt>Package</dt><dd>{account.package ?? (account.requested_package ? `${account.requested_package}, waiting for approval` : <Link to="/account/package">Choose a package</Link>)}</dd></div>
      </dl>
    </MemberPage>
  )
}

export function SelectPackage() {
  const { account: { package: active, requested_package: requested } } = useMember()
  const { save, busy, note, setStatus } = useSave()
  const [choice, setChoice] = useState(requested ?? active ?? PACKAGES[0][0])

  function submit(event) {
    event.preventDefault()
    save(
      () => api('/account/package', { package: choice }, 'PUT'),
      choice === active
        ? `You are keeping your ${choice} package.`
        : `${choice} package requested. It starts after the admin approves it.`,
    )
  }

  return (
    <MemberPage
      title="Select Package"
      intro={requested && `Your request for the ${requested} package is waiting for approval.${active ? ` Your ${active} package stays active until then.` : ''}`}
    >
      <form className="package-form" onSubmit={submit}>
        <fieldset>
          <legend className="sr-only">Package</legend>
          {PACKAGES.map(([name, price, description]) => (
            <label key={name}>
              <input
                type="radio" name="package" checked={choice === name}
                onChange={() => { setChoice(name); setStatus(null) }}
              />
              <span>
                <strong>{price}</strong>
                <small>{description}{name === active && ', active now'}{name === requested && ', waiting for approval'}</small>
              </span>
              <span className={`tier ${name.toLowerCase()}`}>{name}</span>
            </label>
          ))}
        </fieldset>
        {note}
        <button disabled={busy || choice === (requested ?? active)}>Continue</button>
        <p className="muted">
          The admin handles your payment directly and then approves the package. This site does not
          take payments. A package does not come with a promised return.
        </p>
      </form>
    </MemberPage>
  )
}

const STATUS = { pending: 'Pending', approved: 'Approved', rejected: 'Not approved' }
export const PayoutStatus = ({ status }) => <span className={`pill ${status}`}>{STATUS[status]}</span>

export function PayoutFigures({ payouts }) {
  return (
    <dl className="stats">
      <div><dt>Daily payout (0.5%)</dt><dd>{payouts.daily_amount ? money(payouts.daily_amount) : 'No active package'}</dd></div>
      <div><dt>Earned from payouts</dt><dd>{money(payouts.earned)}</dd></div>
      <div><dt>Pending approval</dt><dd>{money(payouts.pending)}</dd></div>
    </dl>
  )
}

export function DailyPayouts() {
  const { account, load } = useMember()
  const [payouts, setPayouts] = useState(null)
  useEffect(() => { load(async () => setPayouts(await api('/account/payouts'))) }, [load])

  if (!payouts) return <MemberPage title="Daily Payouts"><p>Loading…</p></MemberPage>

  const { rows } = payouts
  let empty = <>Choose a <Link to="/account/package">package</Link> first. Payouts can start the day after it is approved.</>
  if (account.requested_package) empty = `Your ${account.requested_package} package is waiting for approval. Payouts can start the day after it is approved.`
  if (account.package) empty = `No payouts yet. Your first one will be listed on ${day(payouts.first_day)}.`
  return (
    <MemberPage title="Daily Payouts">
      <PayoutFigures payouts={payouts} />
      {rows.length === 0 ? <p>{empty}</p> : (
        <div className="table-wrap">
          <table className="payouts">
            <thead><tr><th>Day</th><th>Package</th><th className="num">Rate</th><th className="num">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{day(r.day)}</td><td>{r.package}</td><td className="num">{Number(r.rate)}%</td>
                  <td className="num">{money(r.amount)}</td>
                  <td><PayoutStatus status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!account.bank && (account.package || rows.length > 0) && <p><Link to="/account/bank">Add your bank details</Link> so the admin can pay you.</p>}
      <p className="muted">
        A payout is listed every day at 12 midnight, India time. Pending payouts are not guaranteed.
        They count as earnings only after the admin approves them, which depends on the company
        having a verified net trading profit.
      </p>
    </MemberPage>
  )
}

export function BankDetails() {
  const { account: { bank } } = useMember()
  const { save, busy, note, setStatus } = useSave()
  const [editing, setEditing] = useState(!bank)

  function submit(event) {
    event.preventDefault()
    const { confirm, ...values } = Object.fromEntries(new FormData(event.currentTarget))
    if (confirm !== values.account_number) {
      setStatus({ text: 'The two account numbers do not match.', error: true })
      return
    }
    save(async () => {
      await api('/account/bank', values, 'PUT')
      setEditing(false)
    }, 'Bank details saved.')
  }

  return (
    <MemberPage title="Bank Details" intro="The admin uses this account to send your payouts.">
      {!editing && bank ? (
        <>
          <dl className="details">
            <div><dt>Account holder</dt><dd>{bank.account_holder}</dd></div>
            <div><dt>Bank</dt><dd>{bank.bank_name}</dd></div>
            <div><dt>Account number</dt><dd>•••• {bank.last_digits}</dd></div>
            <div><dt>IFSC</dt><dd>{bank.ifsc}</dd></div>
          </dl>
          {note}
          <button className="quiet" onClick={() => { setStatus(null); setEditing(true) }}>Change bank details</button>
        </>
      ) : (
        <form className="contact" onSubmit={submit}>
          <label>Account holder name<input name="account_holder" defaultValue={bank?.account_holder} autoComplete="off" required minLength={2} maxLength={100} /></label>
          <label>Bank name<input name="bank_name" defaultValue={bank?.bank_name} autoComplete="off" required minLength={2} maxLength={100} /></label>
          <label>Account number<input name="account_number" inputMode="numeric" autoComplete="off" required pattern="[0-9]{9,18}" title="9 to 18 digits" /></label>
          <label>Confirm account number<input name="confirm" inputMode="numeric" autoComplete="off" required /></label>
          <label>IFSC<input name="ifsc" defaultValue={bank?.ifsc} autoComplete="off" required pattern="[A-Za-z]{4}0[A-Za-z0-9]{6}" title="11 characters, such as SBIN0001234" placeholder="SBIN0001234" /></label>
          {note}
          <div className="actions">
            <button disabled={busy}>Save bank details</button>
            {bank && <button type="button" className="quiet" onClick={() => { setStatus(null); setEditing(false) }}>Cancel</button>}
          </div>
        </form>
      )}
    </MemberPage>
  )
}

function useReferralEarnings() {
  const { load } = useMember()
  const [earnings, setEarnings] = useState(null)
  useEffect(() => { load(async () => setEarnings(await api('/account/referral-earnings'))) }, [load])
  return earnings
}

export function MyReferrals() {
  const { account } = useMember()
  const team = useTeam()
  const earnings = useReferralEarnings()
  return (
    <MemberPage title="Referral & Earnings">
      <CopyLink label="Your referral link" code={account.referral_code} />
      <dl className="stats">
        <div><dt>Joined with your link</dt><dd>{account.referrals}</dd></div>
        <div><dt>Everyone in your tree</dt><dd>{team ? team.levels.reduce((a, b) => a + b, 0) : '…'}</dd></div>
        <div><dt>Referral earnings</dt><dd>{earnings ? money(earnings.total) : '…'}</dd></div>
      </dl>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Level</th><th className="num">People</th><th className="num">Commission</th><th className="num">Earned</th></tr></thead>
          <tbody>
            {earnings?.levels.map(({ level, rate, amount }) => (
              <tr key={level}>
                <td>Level {level}</td><td className="num">{team ? team.levels[level - 1] ?? 0 : '…'}</td>
                <td className="num">{Number(rate)}%</td><td className="num">{money(amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Commission history</h2>
      {earnings?.rows.length === 0 && <p>No commission yet. It will be listed here when a payout in your team is approved.</p>}
      {earnings?.rows.length > 0 && (
        <div className="table-wrap">
          <table className="commissions">
            <thead><tr><th>Payout day</th><th>From</th><th>Level</th><th className="num">Earned</th></tr></thead>
            <tbody>
              {earnings.rows.map((r) => (
                <tr key={r.id}>
                  <td>{day(r.day)}</td><td>{r.full_name}</td><td>Level {r.level} ({Number(r.rate)}%)</td>
                  <td className="num">{money(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">
        You earn a percentage of each daily payout the admin approves for people in your first four
        levels. Pending payouts do not count, commission is not guaranteed, and inviting people does
        not earn anything by itself.
      </p>
    </MemberPage>
  )
}

export function TreeView() {
  const { account } = useMember()
  const team = useTeam()
  const earnings = useReferralEarnings()

  if (!team) return <MemberPage title="Your Network Tree"><p>Loading…</p></MemberPage>

  const total = team.levels.reduce((a, b) => a + b, 0)

  return (
    <MemberPage title="Your Network Tree">
      <div className="tree-layout">
        <div>
          <TreeChart rootId={account.id} name="You" code={account.referral_code} members={team.members} />
          {total === 0 && <p>Nobody has joined yet. <Link to="/my-referrals">Share your referral link</Link> to start your tree.</p>}
          {total > team.members.length && <p className="muted">Showing the first {team.members.length} of {total} people.</p>}
        </div>

        <aside>
          <section className="tree-panel">
            <h2>Tree Statistics</h2>
            <dl>
              <div><dt>Total Downline</dt><dd>{total}</dd></div>
              {team.levels.map((count, i) => <div key={i}><dt>Level {i + 1}</dt><dd>{count}</dd></div>)}
              <div><dt>Referral Earnings</dt><dd>{earnings ? money(earnings.total) : '…'}</dd></div>
            </dl>
          </section>
          <section className="tree-panel">
            <h2>Tree Rules</h2>
            <ul>
              {['No limit on direct referrals', 'Unlimited levels, with the first 10 shown here', 'Commission on approved payouts, up to level 4'].map((rule) => (
                <li key={rule}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="m7 12.500 3.500 3.500L17 9" /></svg>{rule}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </MemberPage>
  )
}

export function Notifications() {
  const { load, refresh } = useMember()
  const [rows, setRows] = useState(null)

  useEffect(() => {
    let left = false
    load(async () => {
      const list = await api('/account/notifications')
      if (left) return
      setRows(list)
      if (list.some((n) => !n.read_at)) {
        await api('/account/notifications/read', {})
        await refresh()
      }
    })
    return () => { left = true }
  }, [load, refresh])

  return (
    <MemberPage title="Notifications">
      {!rows && <p>Loading…</p>}
      {rows?.length === 0 && <p>No notifications yet. You’ll see one here when someone joins with your link.</p>}
      <ul className="notices">
        {rows?.map((n) => (
          <li key={n.id} className={n.read_at ? undefined : 'new'}>
            <p>{n.text}</p>
            <p className="muted">{!n.read_at && 'New, '}{date(n.created_at)}</p>
          </li>
        ))}
      </ul>
    </MemberPage>
  )
}

export function Help() {
  const { account } = useMember()
  return (
    <MemberPage title="Help & Support">
      <h2>Common questions</h2>
      <FaqList />
      <h2>Send us a message</h2>
      <ContactForm name={account.full_name} email={account.email} />
    </MemberPage>
  )
}
