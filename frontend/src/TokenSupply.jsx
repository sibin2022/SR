// Sample split of the token supply. Shares must add up to 100.
const SHARES = [
  ['Community rewards', 40, '#f2b234'],
  ['Platform reserve', 25, '#263b80'],
  ['Team', 15, '#7f95d1'],
  ['Exchange liquidity', 12, '#2f8f83'],
  ['Partners', 8, '#c2573f'],
]

export default function TokenSupply() {
  return (
    <div className="supply">
      <div className="strip" aria-hidden="true">
        {SHARES.flatMap(([name, share, color]) =>
          Array.from({ length: share }, (_, i) => <span key={name + i} style={{ background: color }} />))}
      </div>
      <p>Each bar is 1% of the sample supply of 100,000,000 DAY.</p>
      <ul>
        {SHARES.map(([name, share, color]) => (
          <li key={name}>
            <span className="swatch" style={{ background: color }} />
            {name} <strong>{share}%</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}
