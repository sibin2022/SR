// Shared building blocks, with text taken from the company presentation.

export function Section({ title, sub, children }) {
  return (
    <section>
      <header className="section-head">
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </header>
      {children}
    </section>
  )
}

export function Cards({ items, wide = false }) {
  return (
    <div className={wide ? 'cards wide' : 'cards'}>
      {items.map(([title, text]) => (
        <div className="card" key={title}><h3>{title}</h3><p>{text}</p></div>
      ))}
    </div>
  )
}

export const PACKAGES = [
  ['Basic', '₹5,000', 'Entry package'],
  ['Silver', '₹10,000', 'Silver package'],
  ['Gold', '₹25,000', 'Gold package'],
  ['Platinum', '₹50,000', 'Premium package'],
]

export const LEVELS = [
  ['Level 1', '4%', 'Approved payouts of people you referred'],
  ['Level 2', '3%', 'Approved payouts of people they referred'],
  ['Level 3', '2%', 'Approved payouts at the third level'],
  ['Level 4', '1%', 'Approved payouts at the fourth level'],
]

export function PackageCards() {
  return (
    <>
      <div className="cards packages">
        {PACKAGES.map(([name, price, description]) => (
          <div className="card" key={name}>
            <h3>{name}</h3>
            <p className="price">{price}</p>
            <p>{description}</p>
            <p className="muted">Inclusions to be confirmed.</p>
          </div>
        ))}
      </div>
      <p className="muted">Log in to request a package. It starts only after the administrator approves it. This site does not take payments.</p>
    </>
  )
}

export const PRODUCT = [
  ['AI trading indicator', 'Technical-analysis support to help you observe market trends, potential setups and price behaviour. Signals can be wrong or delayed.'],
  ['Trading strategy', 'A structured approach with defined conditions, entry and exit rules, and risk-management guidance. Historical results do not guarantee future performance.'],
]

export const PILLARS = [
  ['Technology', 'AI-assisted indicator and strategy tools designed to support market analysis.'],
  ['Education', 'Learning resources that explain signals, strategy rules and risk.'],
  ['Community', 'A product-focused community with a proposed referral programme.'],
]

export const REASONS = [
  ['AI-assisted tools', 'A TradingView-compatible indicator and strategy concept.'],
  ['Learning support', 'Education to explain tools, signals and risk.'],
  ['Clear package tiers', 'Four proposed packages with published inclusions.'],
  ['Transparent referrals', 'Four-level rates with documented eligibility.'],
  ['Risk awareness', 'Clear communication that trading can result in losses.'],
  ['Accountability', 'Records and verification for any permitted distribution.'],
]
