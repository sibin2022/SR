import { Link } from 'react-router-dom'
import PlanCalculator from '../PlanCalculator'
import TokenSupply from '../TokenSupply'

function Page({ title, intro, children }) {
  return (
    <div className="page">
      <header className="page-head">
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </div>
  )
}

export function Steps() {
  return (
    <ol className="steps">
      <li><h3>Create an account</h3><p>Enter your name, email and a password.</p></li>
      <li><h3>Add demo funds</h3><p>Put pretend money in your balance. No card or wallet is needed.</p></li>
      <li><h3>Choose a plan</h3><p>Pick a length and an amount, then invest.</p></li>
      <li><h3>Receive daily income</h3><p>The first payment arrives 24 hours later.</p></li>
    </ol>
  )
}

export function Plans() {
  return (
    <Page title="Plans" intro="Longer plans have a higher daily rate and a larger minimum. Try an amount to compare them.">
      <PlanCalculator />
      <section>
        <h2>What every plan includes</h2>
        <ul className="bullets">
          <li>Income is credited to your balance every 24 hours.</li>
          <li>Your capital returns to your balance on the last day of the demo plan.</li>
          <li>You can hold several investments at once.</li>
        </ul>
        <p><Link to="/risk">Read the risk notice</Link></p>
      </section>
    </Page>
  )
}

export function Token() {
  return (
    <Page title="The DAY token" intro="A sample token design. DAY has not been issued on any blockchain, has no price and is not for sale.">
      <section>
        <h2>Token details</h2>
        <dl className="facts">
          <div><dt>Name</dt><dd>AI RICH MAKER token</dd></div>
          <div><dt>Symbol</dt><dd>DAY</dd></div>
          <div><dt>Sample supply</dt><dd>100,000,000</dd></div>
          <div><dt>Blockchain</dt><dd>Not chosen</dd></div>
          <div><dt>Contract address</dt><dd>None, not issued</dd></div>
        </dl>
      </section>
      <section>
        <h2>How the supply could be shared</h2>
        <TokenSupply />
      </section>
      <section>
        <h2>What it could be used for</h2>
        <div className="columns">
          <div><h3>Fees</h3><p>Pay platform fees with DAY.</p></div>
          <div><h3>Rewards</h3><p>Receive DAY for completing a plan.</p></div>
          <div><h3>Votes</h3><p>Help choose which plans are added.</p></div>
        </div>
      </section>
      <section>
        <h2>What is built</h2>
        <div className="columns">
          <div><h3>Working in the demo</h3><p>Accounts, plans, daily income and activity history.</p></div>
          <div><h3>Not built</h3><p>The token, wallet connection, real payments and withdrawals.</p></div>
        </div>
        <p>If someone offers to sell you DAY, it is not from AI RICH MAKER.</p>
      </section>
    </Page>
  )
}

export function HowItWorks() {
  return (
    <Page title="How it works" intro="Four steps take you from a new account to your first day of income.">
      <Steps />
      <section>
        <h2>How income is worked out</h2>
        <p>Daily income is your amount multiplied by the plan’s daily rate, rounded to the nearest cent.</p>
        <p className="example">$1,000 × 0.02% = $0.20 a day. Over 30 days, that is $6.00.</p>
        <p>Income goes to your available balance. It is not added to the investment, so the daily figure stays the same.</p>
      </section>
      <section>
        <h2>When a plan ends</h2>
        <p>On the last day, the final income payment and your original amount both go to your balance. You can then start another plan.</p>
      </section>
    </Page>
  )
}

export function About() {
  return (
    <Page title="About AI RICH MAKER" intro="AI RICH MAKER shows how an investment platform can keep a clear, daily record for each person who uses it.">
      <section>
        <h2>Why it is built around days</h2>
        <p>A single total hides how it got there. AI RICH MAKER shows each day of a plan as its own mark, so you can see what has been paid and what is still to come.</p>
      </section>
      <section>
        <h2>What it is today</h2>
        <p>AI RICH MAKER is a working demo. It does not take money, make investments or issue a token. The plans use sample figures.</p>
        <p><Link to="/contact">Send us a question</Link></p>
      </section>
    </Page>
  )
}

const QUESTIONS = [
  ['Is this real money?', 'No. You add pretend funds, and the income is pretend too. Nothing can be paid in or withdrawn.'],
  ['When does my first income arrive?', '24 hours after you invest, then every 24 hours until the plan ends.'],
  ['Do I need to log in every day?', 'No. Any days you missed are added the next time you open your dashboard.'],
  ['Can I hold more than one investment?', 'Yes. Each one has its own progress and daily income.'],
  ['Can I end a plan early?', 'No. The demo has no early exit, so an investment runs until its last day.'],
  ['Can I buy the DAY token?', 'No. DAY is a sample design and has not been issued.'],
  ['Would a real plan guarantee these returns?', 'No. Real investments can lose money, and nobody can promise a fixed daily return without risk.'],
]

export function Faq() {
  return (
    <Page title="Questions and answers">
      <div className="faq">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question}><summary>{question}</summary><p>{answer}</p></details>
        ))}
      </div>
      <p>Can’t find your answer? <Link to="/contact">Contact us</Link>.</p>
    </Page>
  )
}

export function Risk() {
  return (
    <Page title="Risk notice" intro="AI RICH MAKER uses pretend money, so you cannot lose anything here. Real investing is different.">
      <section><h2>You can lose money</h2><p>The value of a real investment can fall, and you may get back less than you put in.</p></section>
      <section><h2>Fixed daily returns are a warning sign</h2><p>Real returns change from day to day. Be careful with anyone who promises steady daily income with little or no risk, or who pays you for bringing in others.</p></section>
      <section><h2>Crypto tokens carry extra risk</h2><p>Token prices can drop sharply, a token may become impossible to sell, and transfers usually cannot be reversed.</p></section>
      <section><h2>Check before you invest</h2><p>Look the company up on your financial regulator’s website, and speak to a licensed adviser if you are unsure.</p></section>
    </Page>
  )
}

export function Terms() {
  return (
    <Page title="Terms" intro="These terms cover the AI RICH MAKER demo only.">
      <section><h2>Demo use</h2><p>AI RICH MAKER is for demonstration. Balances, income and tokens shown here have no value and cannot be exchanged for money.</p></section>
      <section><h2>Your account</h2><p>Keep your password private, and don’t use one that you use on another site.</p></section>
      <section><h2>No financial advice</h2><p>Nothing on this site is financial advice or an offer to invest.</p></section>
      <section><h2>Availability</h2><p>The demo may change, stop or be reset, and its data may be deleted.</p></section>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page title="Privacy" intro="What the AI RICH MAKER demo stores, and why.">
      <section><h2>Your account</h2><p>We store your name, email and a scrambled version of your password so you can log in. We cannot read the password itself.</p></section>
      <section><h2>Your activity</h2><p>We store your demo deposits, investments and income to show them on your dashboard.</p></section>
      <section><h2>Messages</h2><p>If you use the contact form, we store your name, email and message so we can reply.</p></section>
      <section><h2>Cookies</h2><p>We use one cookie, which keeps you logged in. The site has no advertising or tracking cookies.</p></section>
      <section><h2>Your choices</h2><p>To ask for your data to be deleted, <Link to="/contact">contact us</Link>.</p></section>
    </Page>
  )
}
