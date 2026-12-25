import { Logo } from './Logo.js'
import { Roi } from './Insights.js'

const STEPS = [
  ['Predict', 'Every booking gets a no-show score with the reasons in plain words: history, lead time, first visit, channel, time of day.'],
  ['Nudge', 'High-risk patients get earlier, firmer reminders and a deposit offer. Reliable patients get one polite message.'],
  ['Refill', 'When someone cancels, the waitlist is ranked by urgency, fit and chance of saying yes. One click, or let autopilot work down the list.'],
]

const FEATURES = [
  ['Explainable risk', 'No black box. Front desk staff see which factors raised a score and by how much.'],
  ['Reminder plans by risk', 'Confirm requests, deposit nudges and phone-call tasks only where they pay off.'],
  ['Waitlist backfill', 'Ranked matches for every cancelled slot, with ready-to-send offer messages.'],
  ['Owner report', 'A Monday summary with revenue lost, revenue at risk and who to call first. Print or save as PDF.'],
  ['Honest analytics', 'See no-show rates by weekday, lead time and hour, and check the model against what really happened.'],
  ['Works with your channels', 'SMS, WhatsApp and email templates per patient preference.'],
]

const PLANS = [
  ['Solo', '$79', 'One chair, one provider', ['Risk scores and reminder plans', 'Waitlist backfill', 'Weekly report']],
  ['Clinic', '$149', 'Up to 5 providers', ['Everything in Solo', 'Autopilot refill', 'Calibration and ROI analytics', 'Priority support'], true],
  ['Group', 'Talk to us', 'Multiple locations', ['Everything in Clinic', 'Cross-location waitlists', 'Custom integrations']],
] as const

export function Landing({ open }: { open: () => void }) {
  return (
    <div className="landing">
      <header className="nav">
        <Logo />
        <nav aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#roi">ROI</a>
          <a href="#pricing">Pricing</a>
          <button className="btn primary" onClick={open}>Open the live demo</button>
        </nav>
      </header>
      <section className="hero">
        <div>
          <p className="eyebrow">For dental, physio and dermatology clinics</p>
          <h1>Stop losing revenue to appointments nobody shows up for.</h1>
          <p className="lede">Slotwise predicts which bookings will no-show, nudges the right patients earlier and refills cancelled slots from your waitlist before the chair goes cold.</p>
          <div className="cta">
            <button className="btn primary big" onClick={open}>Try the live demo</button>
            <a className="btn ghost big" href="#roi">See what it is worth</a>
          </div>
          <p className="fine">No sign-up. Real working product, synthetic clinic data.</p>
        </div>
        <div className="hero-card" aria-hidden="true">
          <div className="hc-row"><b>9:30 AM</b> Root canal <span className="badge risk-high">High 41%</span></div>
          <div className="hc-row cancelled"><b>11:00 AM</b> Cancelled <span className="badge risk-low">Slot open</span></div>
          <div className="hc-offer">Offer sent to Adil F. by SMS<br /><b>Taken in 4 min. $320 recovered.</b></div>
          <div className="hc-row"><b>1:45 PM</b> Check-up <span className="badge risk-low">Low 5%</span></div>
        </div>
      </section>
      <section className="stats">
        <div><b>15-30%</b><span>of appointments are missed at a typical clinic</span></div>
        <div><b>$150+</b><span>lost for every empty hour, rent and staff still paid</span></div>
        <div><b>30%</b><span>fewer no-shows from risk-based reminders in this model</span></div>
      </section>
      <section id="how" className="how">
        <h2>How it works</h2>
        <div className="steps">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="step"><span>{i + 1}</span><h3>{title}</h3><p>{text}</p></div>
          ))}
        </div>
      </section>
      <section className="features">
        {FEATURES.map(([title, text]) => (
          <div key={title} className="feature"><h3>{title}</h3><p>{text}</p></div>
        ))}
      </section>
      <section id="roi" className="roi-section">
        <h2>What is it worth to your clinic?</h2>
        <Roi />
      </section>
      <section id="pricing" className="pricing">
        <h2>Pricing</h2>
        <p className="muted">Illustrative plans for the demo. Slotwise is a portfolio product, not a live service.</p>
        <div className="plans">
          {PLANS.map(([name, price, who, items, hot]) => (
            <div key={name} className={`plan ${hot ? 'hot' : ''}`}>
              <h3>{name}</h3>
              <p className="price">{price}<small>{price.startsWith('$') ? '/month' : ''}</small></p>
              <p className="muted">{who}</p>
              <ul>{items.map((it) => <li key={it}>{it}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>
      <section className="final">
        <h2>See your schedule the way Slotwise does.</h2>
        <button className="btn primary big" onClick={open}>Open the live demo</button>
        <p>
          Want something like this built for your business?{' '}
          <a href="https://akshajvnair.vercel.app" target="_blank" rel="noopener noreferrer">Get in touch</a>
        </p>
      </section>
    </div>
  )
}
