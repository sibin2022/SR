import { Link } from 'react-router-dom'
import { Cards, LEVELS, PackageCards, PILLARS, PRODUCT, REASONS, Section } from '../content'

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

const Bullets = ({ items }) => (
  <ul className="bullets">{items.map((item) => <li key={item}>{item}</li>)}</ul>
)

export function Product() {
  return (
    <Page title="Our product" intro="A TradingView indicator and strategy, designed to support your own market analysis.">
      <Cards items={PRODUCT} wide />
      <Section title="Before you use it">
        <Bullets items={[
          'It is designed for TradingView, subject to supported charting features and product terms.',
          'Documentation will explain supported markets, timeframes, setup and limitations.',
          'The indicator is a decision-support tool, not a guarantee of profitable trades.',
        ]} />
      </Section>
    </Page>
  )
}

// 0.5% of each package price, as worked out in the company presentation.
const DAILY_CALCULATION = [
  ['₹5,000', '₹25'],
  ['₹10,000', '₹50'],
  ['₹25,000', '₹125'],
  ['₹50,000', '₹250'],
]

export function Packages() {
  return (
    <Page title="Membership packages" intro="Four proposed tiers for access to the indicator, strategy and learning resources.">
      <PackageCards />
      <Section title="Daily Profit-Sharing Concept" sub="Proposed 0.5% daily calculation, not a guaranteed return">
        <p>
          The proposed model references a 0.5% daily payout calculation. It must not be presented as
          a fixed or guaranteed return. Any distribution can occur only if the company’s own trading
          activity produces actual, verified net profits and the arrangement is legally permitted
          under a written agreement.
        </p>
        <div className="table-wrap">
          <table className="gold-table">
            <thead><tr><th>Package</th><th>0.5% calculation</th><th>Status</th></tr></thead>
            <tbody>
              {DAILY_CALCULATION.map(([price, amount]) => (
                <tr key={price}><td>{price}</td><td className="rate">{amount}</td><td>Illustrative calculation only</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>The administrator processes payouts by hand, for members with an approved package, and only for days with a verified net profit. If there is no verified net profit, nothing is paid.</p>
      </Section>
      <Section title="What will be confirmed before launch">
        <Bullets items={[
          'The exact product access in each package',
          'How long access lasts, and how renewal works',
          'Taxes and the refund policy',
        ]} />
        <p>A package is a product purchase. It is not a deposit or an investment, and it does not come with a promised return.</p>
      </Section>
    </Page>
  )
}

export function Referrals() {
  return (
    <Page title="Referral commission" intro="Four levels, worked out on daily payouts the administrator has approved.">
      <div className="table-wrap">
        <table className="gold-table">
          <thead><tr><th>Level</th><th>Commission</th><th>Basis</th></tr></thead>
          <tbody>
            {LEVELS.map(([level, rate, basis]) => (
              <tr key={level}><td>{level}</td><td className="rate">{rate}</td><td>{basis}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <Section title="Rules for the programme">
        <Bullets items={[
          'The listed rates total 10% across four levels, subject to an approved compensation plan.',
          'Commission is added only when a payout in your team is approved. Joining or inviting someone earns nothing by itself.',
          'Commission is not guaranteed. If a payout is rejected, no commission comes from it.',
          'Commissions must be funded by genuine product sales, not recruitment, joining fees or participant deposits.',
          'The plan must cover refunds and chargebacks.',
        ]} />
      </Section>
    </Page>
  )
}

export function HowItWorks() {
  return (
    <Page title="How the model works" intro="Product sales, referral commissions and trading results are kept separate.">
      <Cards wide items={[
        ['01 Product', 'A customer buys a clearly described indicator and strategy package under published terms.'],
        ['02 Referral', 'When the administrator approves a member’s payout, the people up to four levels above them earn 4%, 3%, 2% and 1% of it.'],
        ['03 Trading', 'Company trading results are recorded separately, including losses and trading costs.'],
        ['04 Verified distribution', 'Only where legally authorised, a distribution may be calculated from verified net profits under a written agreement. If there is no eligible net profit, nothing is due.'],
      ]} />
      <Section title="Profit verification and reporting" sub="Any profit-sharing arrangement needs transparent records">
        <Bullets items={[
          'Use the company’s own trading account, and keep broker statements and transaction history.',
          'Calculate realised gains and losses for the stated period.',
          'Deduct brokerage, exchange, data, financing, taxes and other costs.',
          'Apply the documented treatment of losses, reserves and earlier adjustments.',
          'Use independent accounting or verification where appropriate.',
          'Publish clear participant statements that explain any allocation.',
        ]} />
        <p>The administrator processes payouts by hand, and they are not guaranteed. Trading results may be positive, negative or zero.</p>
      </Section>
    </Page>
  )
}

export function About() {
  return (
    <Page title="About AI Rich Maker" intro="Intelligence. Strategy. Community.">
      <Section title="Our direction">
        <p>We want to make trading tools easier to understand, while keeping product value, transparency and risk awareness at the centre.</p>
        <Cards items={PILLARS} />
      </Section>
      <Section title="What we stand for">
        <Cards items={REASONS} />
      </Section>
      <Section title="Where we are today">
        <p>AI Rich Maker is a proposed business in India. Product details, package inclusions, compensation terms and legal approvals are still to be confirmed.</p>
        <p><Link to="/contact">Send us a question</Link></p>
      </Section>
    </Page>
  )
}

const QUESTIONS = [
  ['What is AI Rich Maker?', 'A proposed business offering a TradingView-compatible indicator, a trading strategy and learning resources.'],
  ['How do I get a package?', 'Log in, open Package and choose one. The administrator handles the payment with you directly, and your package starts when they approve it.'],
  ['Does the indicator guarantee profitable trades?', 'No. It supports your own analysis. Signals can be wrong or delayed, and you can lose money.'],
  ['Will a package pay me a daily income?', 'Not a guaranteed one. From the day after your package is approved, a payout of 0.5% of its price is listed each day as pending. It becomes earnings only if the administrator approves it, which depends on the company having a verified net trading profit.'],
  ['How do I create an account?', 'You need a reference code from a member. Type it into the registration form, or open their referral link to have it filled in.'],
  ['How do referral commissions work?', 'When the administrator approves a payout for someone in your team, you earn 4% of it at level 1, 3% at level 2, 2% at level 3 and 1% at level 4. Inviting people earns nothing by itself, and commission is not guaranteed.'],
  ['Can I pay in or withdraw money?', 'Not on this site. The administrator handles payments directly and approves each payout in your account. Referral commission is added when a payout in your team is approved.'],
]

export const FaqList = () => (
  <div className="faq">
    {QUESTIONS.map(([question, answer]) => (
      <details key={question}><summary>{question}</summary><p>{answer}</p></details>
    ))}
  </div>
)

export function Faq() {
  return (
    <Page title="Questions and answers">
      <FaqList />
      <p>Can’t find your answer? <Link to="/contact">Contact us</Link>.</p>
    </Page>
  )
}

export function Risk() {
  return (
    <Page title="Risk disclosure" intro="Financial markets are volatile. You can lose some or all of the money you trade.">
      <Section title="Tools do not remove risk">
        <p>Trading indicators and strategies are analytical tools. They do not guarantee future performance, and past performance does not guarantee future results.</p>
      </Section>
      <Section title="No promised returns">
        <p>AI Rich Maker does not promise a fixed or guaranteed return. Daily payouts depend on verified net profit, may stop at any time, and may never add up to what you paid for a package. Be careful with anyone who promises one, including anyone using our name.</p>
      </Section>
      <Section title="Not an offer">
        <p>This site describes a proposal. It is not a legal offering document, an investment contract or an approved compensation plan, and it is not financial advice.</p>
      </Section>
    </Page>
  )
}

export function Terms() {
  return (
    <Page title="Terms" intro="These terms cover the use of this site.">
      <Section title="Packages and payouts"><p>Choosing a package sends a request, and it starts only if the administrator approves it. This site does not take or send money. The administrator handles payments directly and records them here. Payouts are not guaranteed.</p></Section>
      <Section title="Referrals"><p>Commission is worked out on approved payouts of members up to four levels below you. It is not guaranteed, the rates may change, and inviting people earns nothing by itself.</p></Section>
      <Section title="Your account"><p>Keep your password private, and don’t use one that you use on another site.</p></Section>
      <Section title="Availability"><p>The site may change or stop.</p></Section>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page title="Privacy" intro="What this site stores, and why.">
      <Section title="Your account"><p>We store your name, email, phone number and a scrambled version of your password so you can log in. We cannot read the password itself. We also store your registration code and which member referred you.</p></Section>
      <Section title="Package and bank details"><p>We store your package requests, your payouts, your referral commission and any bank details you add. Your account shows only the last four digits of the account number.</p></Section>
      <Section title="Your activity"><p>We store your notifications. If you used the earlier practice simulator, its pretend deposits and investments are still stored.</p></Section>
      <Section title="Messages"><p>If you use the contact form, we store your name, email and message so we can reply.</p></Section>
      <Section title="Who can see it"><p>The site administrator can see names, emails, phone numbers, registration codes, packages, payouts, commission, who referred whom, practice balances and contact messages. While a payout or commission for you is pending, the administrator can also see your full bank details. Members you joined through, directly or indirectly, can see your name, registration code and joining date. Up to four levels above you, they also see the commission they earned from your payouts, which shows how much your payouts were.</p></Section>
      <Section title="Cookies"><p>We use one cookie, which keeps you logged in. The site has no advertising or tracking cookies.</p></Section>
      <Section title="Your choices"><p>To ask for your data to be deleted, <Link to="/contact">contact us</Link>.</p></Section>
    </Page>
  )
}
