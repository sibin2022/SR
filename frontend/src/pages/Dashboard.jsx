import { useCallback, useEffect, useState } from 'react'
import { api, date, money, percent } from '../api'
import Brand from '../Brand'
import DayStrip from '../DayStrip'
import Profile from '../Profile'

const REFRESH_MS = 10_000
const LABELS = {
  deposit: 'Demo funds added',
  investment: 'Invested',
  income: 'Daily income',
  capital: 'Capital returned',
}

export default function Dashboard({ onLogout }) {
  const [data, setData] = useState(null)
  const [plans, setPlans] = useState([])
  const [planId, setPlanId] = useState(null)
  const [amount, setAmount] = useState('')
  const [deposit, setDeposit] = useState('1000')
  const [message, setMessage] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setData(await api('/dashboard'))
      setLoadError('')
    } catch (err) {
      if (err.status === 401) onLogout()
      else setLoadError(err.message)
    }
  }, [onLogout])

  useEffect(() => {
    refresh()
    api('/plans').then((list) => {
      setPlans(list)
      setPlanId(list[0]?.id ?? null)
    }).catch((err) => setLoadError(err.message))
    const timer = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(timer)
  }, [refresh])

  async function run(form, action, success) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setMessage({ form, text: success })
      await refresh()
    } catch (err) {
      if (err.status === 401) onLogout()
      else setMessage({ form, text: err.message, error: true })
    } finally {
      setBusy(false)
    }
  }

  function addFunds(event) {
    event.preventDefault()
    run('deposit', () => api('/demo-deposit', { amount: deposit }), `${money(deposit)} added.`)
  }

  function invest(event) {
    event.preventDefault()
    run('invest', async () => {
      await api('/investments', { plan_id: planId, amount })
      setAmount('')
    }, `${money(amount)} invested in ${plan.name}.`)
  }

  async function logout() {
    try {
      await api('/auth/logout', {})
      onLogout()
    } catch (err) {
      setLoadError(err.message)
    }
  }

  if (!data) {
    return <p className="page-message" role={loadError ? 'alert' : undefined}>{loadError || 'Loading…'}</p>
  }

  const plan = plans.find((p) => p.id === planId)
  const perDay = plan ? Math.round(Number(amount) * Number(plan.daily_rate)) / 100 : 0
  const note = (form) => message?.form === form && (
    <p className={message.error ? 'error' : 'success'} role={message.error ? 'alert' : 'status'}>
      {message.text}
    </p>
  )

  return (
    <>
      <header className="top">
        <Brand />
        <p>Demo, not real money</p>
        <span className="who">{data.user.full_name}</span>
        <button className="quiet" onClick={logout}>Log out</button>
      </header>

      <main className="dash">
        {loadError && <p className="error" role="alert">{loadError}</p>}

        <section className="summary">
          <div>
            <h1>Available balance</h1>
            <p className="balance">{money(data.balance)}</p>
          </div>
          <dl>
            <div><dt>Invested now</dt><dd>{money(data.invested)}</dd></div>
            <div><dt>Income per day</dt><dd>{money(data.daily_income)}</dd></div>
            <div><dt>Income received</dt><dd>{money(data.total_income)}</dd></div>
          </dl>
          <form className="deposit" onSubmit={addFunds}>
            <label>
              Demo funds to add
              <input
                type="number" min="0.01" max="1000000" step="0.01" required
                value={deposit} onChange={(e) => setDeposit(e.target.value)}
              />
            </label>
            <button className="quiet" disabled={busy}>Add demo funds</button>
            {note('deposit')}
          </form>
        </section>

        <Profile user={data.user} />

        <section>
          <h2>Your practice investments</h2>
          {data.investments.length === 0 && (
            <p>Nothing invested yet. Add demo funds, then choose a plan below.</p>
          )}
          <ul className="investments">
            {data.investments.map((inv) => (
              <li key={inv.id}>
                <h3>{inv.plan.name}, {money(inv.amount)}</h3>
                <p className="earned">
                  {money(inv.days_paid * inv.daily_income)} received, {money(inv.daily_income)} per day
                </p>
                <DayStrip days={inv.duration_days} paid={inv.days_paid} />
                <p>
                  {inv.status === 'completed'
                    ? 'Completed. Capital returned to your balance.'
                    : `${inv.days_paid} of ${inv.duration_days} days paid. Started ${date(inv.started_at)}.`}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Start a practice investment</h2>
          <p>
            This simulator uses sample plans and pretend money. It is separate from the membership
            packages and does not show what trading would earn.
          </p>
          <form className="invest" onSubmit={invest}>
            <fieldset>
              <legend>Plan</legend>
              {plans.map((p) => (
                <label key={p.id} className="plan">
                  <input type="radio" name="plan" checked={p.id === planId} onChange={() => setPlanId(p.id)} />
                  <strong>{p.name}</strong>
                  <span>{percent(p.daily_rate)} per day</span>
                  <span>{p.duration_days} days</span>
                  <span>{money(p.min_amount)} to {money(p.max_amount)}</span>
                </label>
              ))}
            </fieldset>
            {plan && (
              <div className="order">
                <label>
                  Amount to invest
                  <input
                    type="number" step="0.01" required value={amount}
                    min={Number(plan.min_amount)} max={Number(plan.max_amount)}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <dl>
                  <div><dt>Income per day</dt><dd>{money(perDay)}</dd></div>
                  <div><dt>Income over {plan.duration_days} days</dt><dd>{money(perDay * plan.duration_days)}</dd></div>
                </dl>
                <p>In this demo, your capital returns to your balance on the last day.</p>
                <button disabled={busy}>Invest</button>
                {note('invest')}
              </div>
            )}
          </form>
        </section>

        <section>
          <h2>Recent activity</h2>
          {data.transactions.length === 0 ? (
            <p>Your deposits, investments and income will be listed here.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Activity</th><th>Date</th><th className="num">Amount</th></tr>
                </thead>
                <tbody>
                  {data.transactions.map((t) => (
                    <tr key={t.id}>
                      <td>{LABELS[t.kind]}{t.kind === 'income' && `, day ${t.day_number}`}</td>
                      <td>{date(t.created_at)}</td>
                      <td className="num">{Number(t.amount) > 0 && '+'}{money(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </>
  )
}
