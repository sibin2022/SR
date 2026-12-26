import { Link } from 'react-router-dom'
import PlanCalculator from '../PlanCalculator'
import TokenSupply from '../TokenSupply'
import { Steps } from './InfoPages'

export default function Home({ user }) {
  return (
    <>
      <section className="hero">
        <div>
          <div className="hero-copy">
            <h1>Know what every day earns.</h1>
            <div>
              <p>
                AI RICH MAKER is a demo investment platform. Choose a plan, add pretend money and
                watch income arrive one day at a time.
              </p>
              <Link className="button bright" to={user ? '/dashboard' : '/register'}>
                {user ? 'Open your dashboard' : 'Create a demo account'}
              </Link>
            </div>
          </div>
          <PlanCalculator />
        </div>
      </section>

      <div className="page">
        <section>
          <h2>From sign-up to first income</h2>
          <Steps />
          <p><Link to="/how-it-works">See how income is worked out</Link></p>
        </section>

        <section>
          <h2>Every change to your balance is listed</h2>
          <div className="columns">
            <div>
              <h3>Paid once a day</h3>
              <p>Each completed day is credited once. If you don’t visit for a week, all seven days are waiting.</p>
            </div>
            <div>
              <h3>Terms that stay put</h3>
              <p>Your investment keeps the rate and length it started with, even if the plan changes later.</p>
            </div>
            <div>
              <h3>A full record</h3>
              <p>Deposits, investments, income and returned capital each get their own line with a date.</p>
            </div>
          </div>
        </section>

        <section>
          <h2>The DAY token</h2>
          <p>
            DAY is a sample token that shows how one could fit into AI RICH MAKER. It has not been
            issued, has no price and cannot be bought.
          </p>
          <TokenSupply />
          <p><Link to="/token">Read about the token</Link></p>
        </section>
      </div>
    </>
  )
}
