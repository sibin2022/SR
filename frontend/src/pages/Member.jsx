import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, date, money } from '../api'
import { LEVELS, PACKAGES } from '../content'
import CopyLink from '../CopyLink'
import { Icon, MemberPage, useMember } from '../MemberLayout'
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
        <div><dt>Package</dt><dd>{account.package ?? <Link to="/account/package">Choose a package</Link>}</dd></div>
      </dl>
    </MemberPage>
  )
}

export function SelectPackage() {
  const { account } = useMember()
  const { save, busy, note, setStatus } = useSave()
  const [choice, setChoice] = useState(account.package ?? PACKAGES[0][0])

  function submit(event) {
    event.preventDefault()
    save(
      () => api('/account/package', { package: choice }, 'PUT'),
      `${choice} package saved. Packages are not on sale yet, so nothing has been charged.`,
    )
  }

  return (
    <MemberPage title="Select Package">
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
                <small>{description}{account.package === name && ', your current choice'}</small>
              </span>
              <span className={`tier ${name.toLowerCase()}`}>{name}</span>
            </label>
          ))}
        </fieldset>
        {note}
        <button disabled={busy}>Continue</button>
        <p className="muted">
          Prices and inclusions are proposals. Your choice is saved, but no payment is taken. A
          package is a product purchase and does not come with a promised return.
        </p>
      </form>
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
    <MemberPage title="Bank Details" intro="No payments are made in this demo, so you don’t need to add a real account yet.">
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

export function MyReferrals() {
  const { account } = useMember()
  const team = useTeam()
  return (
    <MemberPage title="Referral & Earnings">
      <CopyLink label="Your referral link" code={account.referral_code} />
      <dl className="stats">
        <div><dt>Joined with your link</dt><dd>{account.referrals}</dd></div>
        <div><dt>Everyone in your tree</dt><dd>{team ? team.levels.reduce((a, b) => a + b, 0) : '…'}</dd></div>
        <div><dt>Referral earnings</dt><dd>{money(0)}</dd></div>
      </dl>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Level</th><th className="num">People</th><th className="num">Proposed rate</th></tr></thead>
          <tbody>
            {LEVELS.map(([level, rate], i) => (
              <tr key={level}><td>{level}</td><td className="num">{team ? team.levels[i] ?? 0 : '…'}</td><td className="num">{rate}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        Referral commissions are not open, so earnings stay at {money(0)}. The proposed rates would
        apply to genuine product sales. Inviting people does not earn anything by itself.
      </p>
    </MemberPage>
  )
}

function Member({ name, code, title, count = 0, open, onToggle }) {
  const content = (
    <>
      <span className="round"><Icon name="profile" /></span>
      <strong>{name}</strong>
      <small>{code}</small>
      {count > 0 && <span className="toggle" aria-hidden="true">{open ? '−' : `+${count}`}</span>}
    </>
  )
  if (!count) return <div className="node" title={title}>{content}</div>
  return (
    <button type="button" className="node" title={title} aria-expanded={open} onClick={onToggle}>
      {content}<span className="sr-only">, {count} joined through them</span>
    </button>
  )
}

function Branch({ member, teams }) {
  const team = teams.get(member.id) ?? []
  const [open, setOpen] = useState(member.level < 2)
  return (
    <li>
      <Member
        name={member.full_name} code={member.referral_code} title={`Level ${member.level}, joined ${date(member.created_at)}`}
        count={team.length} open={open} onToggle={() => setOpen(!open)}
      />
      {open && team.length > 0 && <ul>{team.map((m) => <Branch key={m.id} member={m} teams={teams} />)}</ul>}
    </li>
  )
}

export function TreeView() {
  const { account } = useMember()
  const team = useTeam()
  const chart = useRef(null)

  // A wide tree scrolls sideways, so start with "You" in the middle.
  useEffect(() => {
    if (chart.current) chart.current.scrollLeft = (chart.current.scrollWidth - chart.current.clientWidth) / 2
  }, [team])

  if (!team) return <MemberPage title="Your Network Tree"><p>Loading…</p></MemberPage>

  const total = team.levels.reduce((a, b) => a + b, 0)
  const teams = new Map()
  for (const m of team.members) teams.set(m.parent_id, [...(teams.get(m.parent_id) ?? []), m])
  const direct = teams.get(account.id) ?? []

  return (
    <MemberPage title="Your Network Tree" wide>
      <div className="tree-layout">
        <div>
          <div className="tree-chart" ref={chart} tabIndex={0} role="group" aria-label="Network tree">
            <ul>
              <li>
                <Member name="You" code={account.referral_code} />
                {direct.length > 0 && <ul>{direct.map((m) => <Branch key={m.id} member={m} teams={teams} />)}</ul>}
              </li>
            </ul>
          </div>
          {total === 0 && <p>Nobody has joined yet. <Link to="/my-referrals">Share your referral link</Link> to start your tree.</p>}
          {total > team.members.length && <p className="muted">Showing the first {team.members.length} of {total} people.</p>}
        </div>

        <aside>
          <section className="tree-panel">
            <h2>Tree Statistics</h2>
            <dl>
              <div><dt>Total Downline</dt><dd>{total}</dd></div>
              {team.levels.map((count, i) => <div key={i}><dt>Level {i + 1}</dt><dd>{count}</dd></div>)}
              <div><dt>Total Earnings</dt><dd>{money(0)}</dd></div>
            </dl>
          </section>
          <section className="tree-panel">
            <h2>Tree Rules</h2>
            <ul>
              {['No limit on direct referrals', 'Unlimited levels, with the first 10 shown here', 'Referral earnings are not open yet'].map((rule) => (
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
