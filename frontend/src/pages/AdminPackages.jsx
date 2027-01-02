import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, date, day as showDay, money } from '../api'
import { PayoutStatus } from './Member'
import { Panel, Person } from './AdminParts'

const SHORT = 5 // rows shown on the dashboard

// Asks first, then runs the action and reloads.
const confirmed = (load, done) => (question, action) => {
  if (window.confirm(question)) load(async () => { await action(); await done() })
}

function usePackages(load, onChange) {
  const [rows, setRows] = useState(null)
  const fetchRows = useCallback(() => load(async () => setRows(await api('/admin/packages'))), [load])
  useEffect(() => { fetchRows() }, [fetchRows])
  const ask = confirmed(load, async () => { await fetchRows(); onChange() })
  return { rows, decide: (row, action, question) => ask(question, () => api(`/admin/packages/${row.id}/${action}`, {})) }
}

function Requests({ rows, decide, compact }) {
  const waiting = rows.filter((r) => r.status === 'pending')
  if (waiting.length === 0) return <p className="muted">No package requests are waiting.</p>
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Member</th>{!compact && <th>Contact</th>}<th>Package</th>{!compact && <th>Requested</th>}<th>Decision</th></tr></thead>
          <tbody>
            {waiting.slice(0, compact ? SHORT : undefined).map((r) => (
              <tr key={r.id}>
                <td><Person row={r} /></td>
                {!compact && <td>{r.phone ?? 'No phone number'}<small>{r.email}</small></td>}
                <td>{r.package}<small>{money(r.price)}</small>{r.current && <small>Replaces {r.current}</small>}</td>
                {!compact && <td>{date(r.requested_at)}</td>}
                <td className="row-buttons">
                  <button onClick={() => decide(r, 'approve', `Approve ${r.package} (${money(r.price)}) for ${r.full_name}? Check that you have received the payment first. Their first payout day will be tomorrow.`)}>Approve</button>
                  <button className="quiet" onClick={() => decide(r, 'reject', `Reject ${r.full_name}’s request for ${r.package}?`)}>Reject</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {compact && waiting.length > SHORT && <p><Link to="/admin/packages">See all {waiting.length} requests</Link></p>}
    </>
  )
}

export function PackageApprovals({ load, onChange }) {
  const { rows, decide } = usePackages(load, onChange)
  return rows && <Requests rows={rows} decide={decide} compact />
}

export function Packages({ load, refresh }) {
  const { rows, decide } = usePackages(load, refresh)
  const active = rows?.filter((r) => r.status === 'active') ?? []
  return (
    <>
      <h1>Packages</h1>
      {rows && (
        <>
          <Panel title="Package Approvals"><Requests rows={rows} decide={decide} /></Panel>
          <Panel title="Active Packages">
            {active.length === 0 ? <p className="muted">No packages are active yet.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Member</th><th>Package</th><th className="num">Price</th><th>First payout day</th><th>Action</th></tr></thead>
                  <tbody>
                    {active.map((r) => (
                      <tr key={r.id}>
                        <td><Person row={r} /></td><td>{r.package}</td><td className="num">{money(r.price)}</td>
                        <td>{showDay(r.active_from)}</td>
                        <td className="row-buttons">
                          <button className="quiet" onClick={() => decide(r, 'end', `End ${r.full_name}’s ${r.package} package? Today will be their last payout day.`)}>End package</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="muted">A package stays active until you end it or approve a different one for the member.</p>
          </Panel>
        </>
      )}
    </>
  )
}

const sum = (rows) => rows.reduce((total, r) => total + Number(r.amount), 0)
const people = (rows) => new Set(rows.map((r) => r.referral_code)).size

function BankLine({ bank }) {
  if (!bank) return 'No bank details yet'
  return <>{bank.account_number}, {bank.ifsc}<small>{bank.account_holder}, {bank.bank_name}</small></>
}

// Pending payouts, with the confirmation that turns approval on.
function PendingPayouts({ rows, load, onDone, compact = false }) {
  const [verified, setVerified] = useState(false)
  const ask = confirmed(load, onDone)
  const ids = (chosen) => chosen.map((r) => r.id)
  const approve = (question, chosen) => ask(
    `${question} Do this only after you have sent the money. This cannot be undone.`,
    () => api('/admin/payouts/approve', { ids: ids(chosen), profit_verified: verified }),
  )
  const reject = (row) => ask(
    `Reject ${money(row.amount)} for ${row.full_name}, ${showDay(row.day)}? It will not be paid. This cannot be undone.`,
    () => api('/admin/payouts/reject', { ids: [row.id] }),
  )

  const pending = rows.filter((r) => r.status === 'pending')
  const total = sum(pending)
  const commissions = pending.flatMap((r) => r.commissions)
  const plus = (rows) => (rows.length ? `, plus ${money(sum(rows))} referral commission to ${people(rows)} ${people(rows) === 1 ? 'person' : 'people'}` : '')
  if (pending.length === 0) return <p className="muted">No payouts are pending. New ones are listed every day at 12 midnight.</p>
  return (
    <div className="approvals">
      <p><strong>{money(total)}</strong> in {pending.length} pending {pending.length === 1 ? 'payout' : 'payouts'}{plus(commissions)}.</p>
      <label className="check">
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />
        The company’s verified net trading profit covers the payouts I approve.
      </label>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Member</th>{!compact && <><th>Day</th><th>Package</th></>}<th className={compact ? undefined : 'num'}>Amount</th>{!compact && <th>Pay to</th>}<th>Decision</th></tr>
          </thead>
          <tbody>
            {pending.slice(0, compact ? SHORT : undefined).map((r) => (
              <tr key={r.id}>
                <td><Person row={r} /></td>
                {!compact && <><td>{showDay(r.day)}</td><td>{r.package}</td></>}
                <td className={compact ? undefined : 'num'}>{money(r.amount)}{compact && <small>{showDay(r.day)}</small>}{r.commissions.length > 0 && <small>+ {money(sum(r.commissions))} referral</small>}</td>
                {!compact && (
                  <td>
                    <BankLine bank={r.bank} />
                    {r.commissions.length > 0 && (
                      <details className="commission-due">
                        <summary>Referral commission</summary>
                        <ul>
                          {r.commissions.map((c) => (
                            <li key={c.level}><strong>{money(c.amount)}</strong> to {c.full_name}, level {c.level} ({Number(c.rate)}%)<br /><BankLine bank={c.bank} /></li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                )}
                <td className="row-buttons">
                  <button disabled={!verified} onClick={() => approve(`Approve ${money(r.amount)} for ${r.full_name}, ${showDay(r.day)}${plus(r.commissions)}?`, [r])}>Approve</button>
                  <button className="quiet" onClick={() => reject(r)}>Reject</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {compact && pending.length > SHORT && <p><Link to="/admin/payouts">See all {pending.length} payouts</Link></p>}
      {pending.length > 1 && (
        <button className="fit" disabled={!verified} onClick={() => approve(`Approve all ${pending.length} payouts (${money(total)})${plus(commissions)}?`, pending)}>
          Approve all {pending.length}
        </button>
      )}
      <p className="muted">
        {verified ? 'Send the money outside this site first, then approve.' : 'Tick the box to turn on approval. Reject days without a verified net profit. Never pay from other members’ package fees.'}
      </p>
    </div>
  )
}

function usePayouts(load) {
  const [rows, setRows] = useState(null)
  const fetchRows = useCallback(() => load(async () => setRows(await api('/admin/payouts'))), [load])
  useEffect(() => { fetchRows() }, [fetchRows])
  return [rows, fetchRows]
}

export function PayoutApprovals({ load, onChange }) {
  const [rows, fetchRows] = usePayouts(load)
  return rows && <PendingPayouts rows={rows} load={load} onDone={async () => { await fetchRows(); onChange() }} compact />
}

export function Payouts({ load, refresh }) {
  const [rows, fetchRows] = usePayouts(load)
  const decided = rows?.filter((r) => r.status !== 'pending') ?? []
  return (
    <>
      <h1>Payouts</h1>
      <p>A payout of 0.5% is listed for each active package every day at 12 midnight, India time. This site does not send money. Pay the member yourself, then approve the payout here. Approving also adds referral commission for up to four people above them: 4%, 3%, 2% and 1% of the payout.</p>
      {rows && (
        <Panel title="Pending payouts">
          <PendingPayouts rows={rows} load={load} onDone={async () => { await fetchRows(); refresh() }} />
        </Panel>
      )}
      {decided.length > 0 && (
        <Panel title="Payout history">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Member</th><th>Day</th><th>Package</th><th className="num">Amount</th><th className="num">Referral</th><th>Status</th><th>Decided</th></tr></thead>
              <tbody>
                {decided.map((r) => (
                  <tr key={r.id}>
                    <td><Person row={r} /></td><td>{showDay(r.day)}</td><td>{r.package}</td>
                    <td className="num">{money(r.amount)}</td><td className="num">{r.commissions.length ? money(sum(r.commissions)) : ''}</td><td><PayoutStatus status={r.status} /></td><td>{date(r.decided_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {decided.length === 200 && <p className="muted">Showing the latest 200.</p>}
        </Panel>
      )}
    </>
  )
}
