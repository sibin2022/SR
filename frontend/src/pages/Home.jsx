import { Link } from 'react-router-dom'
import { Cards, PackageCards, PILLARS, PRODUCT, REASONS, Section } from '../content'

export default function Home({ user }) {
  return (
    <>
      <section className="hero">
        <h1>AI RICH<br />MAKER</h1>
        <p>Beyond the ordinary. Powered by intelligent trading tools.</p>
        <div className="actions">
          <Link className="button" to={user ? '/dashboard' : '/register'}>
            {user ? 'Open your dashboard' : 'Create a demo account'}
          </Link>
          <Link className="button outline" to="/product">See the product</Link>
        </div>
      </section>

      <div className="page">
        <Section title="What is AI Rich Maker?" sub="AI-assisted trading technology and education">
          <p>
            AI Rich Maker is a proposed technology-led business built around a TradingView-compatible
            trading indicator and strategy. It is intended to support market analysis through
            technical signals, structured rules and educational resources.
          </p>
          <Cards items={PILLARS} />
        </Section>

        <Section title="Our product" sub="TradingView indicator and strategy">
          <Cards items={PRODUCT} wide />
          <p><Link to="/product">Read more about the product</Link></p>
        </Section>

        <Section title="Membership packages" sub="Four proposed package tiers">
          <PackageCards />
        </Section>

        <Section title="Why AI Rich Maker?" sub="Technology, education, transparency and responsible participation">
          <Cards items={REASONS} />
        </Section>

        <section className="closing">
          <h2>Trade smarter. Think smarter. Grow together.</h2>
          <p>Trading can result in losses. <Link to="/risk">Read the risk disclosure</Link> first.</p>
        </section>
      </div>
    </>
  )
}
