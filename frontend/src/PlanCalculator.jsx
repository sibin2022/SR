import { useEffect, useState } from 'react'
import { api, money, percent } from './api'
import DayStrip from './DayStrip'

export default function PlanCalculator() {
  const [plans, setPlans] = useState([])
  const [error, setError] = useState('')
  const [planId, setPlanId] = useState(null)
  const [amount, setAmount] = useState('1000')
  const [day, setDay] = useState(12)

  useEffect(() => {
    api('/plans').then((list) => {
      setPlans(list)
      setPlanId(list[0]?.id ?? null)
    }).catch((err) => setError(err.message))
  }, [])

  const plan = plans.find((p) => p.id === planId)
  if (error) return <p className="calc" role="alert">Plans could not load. {error}</p>
  if (!plan) return <p className="calc">Loading plans…</p>

  const min = Number(plan.min_amount)
  const max = Number(plan.max_amount)
  const value = Number(amount)
  const valid = value >= min && value <= max
  const perDay = valid ? Math.round(value * Number(plan.daily_rate)) / 100 : 0

  function choose(next) {
    setPlanId(next.id)
    setDay(Math.min(day, next.duration_days))
    if (value < Number(next.min_amount)) setAmount(String(Number(next.min_amount)))
    if (value > Number(next.max_amount)) setAmount(String(Number(next.max_amount)))
  }

  return (
    <div className="calc">
      <div className="calc-inputs">
        <fieldset>
          <legend>Plan</legend>
          <div className="choices">
            {plans.map((p) => (
              <label key={p.id}>
                <input type="radio" name="calc-plan" checked={p.id === planId} onChange={() => choose(p)} />
                {p.name}, {percent(p.daily_rate)} a day
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Amount
          <input
            type="number" min={min} max={max} step="0.01" value={amount}
            aria-describedby="calc-range" onChange={(e) => setAmount(e.target.value)}
          />
        </label>
      </div>
      <p id="calc-range" className={valid ? undefined : 'calc-warning'}>
        {plan.name} accepts {money(min)} to {money(max)}.
      </p>

      <DayStrip days={plan.duration_days} paid={day} />
      <label className="day-slider">
        Drag to choose a day
        <input
          type="range" min="0" max={plan.duration_days} value={day}
          aria-valuetext={`Day ${day} of ${plan.duration_days}`}
          onChange={(e) => setDay(Number(e.target.value))}
        />
      </label>
      <dl>
        <div><dt>Income per day</dt><dd>{money(perDay)}</dd></div>
        <div><dt>Received by day {day}</dt><dd>{money(perDay * day)}</dd></div>
        <div><dt>Total over {plan.duration_days} days</dt><dd>{money(perDay * plan.duration_days)}</dd></div>
      </dl>
      <p>Sample rates for the demo. Real investments can lose money.</p>
    </div>
  )
}
