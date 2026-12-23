// One cell per day of the plan. Filled cells are days already paid.
export default function DayStrip({ days, paid }) {
  return (
    <div className="strip" role="img" aria-label={`${paid} of ${days} days paid`}>
      {Array.from({ length: days }, (_, i) => (
        <span key={i} className={i < paid ? 'paid' : undefined} />
      ))}
    </div>
  )
}
