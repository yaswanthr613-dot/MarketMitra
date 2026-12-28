import { useState } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ScanLine,
  Languages,
  ShieldCheck,
  Menu,
  X,
  LockKeyhole,
  Eye,
  EyeOff,
  Mail,
  Play,
  Check,
  Copy,
  Plus,
  Layers,
  Palette,
  CalendarDays,
  LoaderCircle,
  ArrowUpRight,
  ImageIcon,
} from 'lucide-react'
import { Silk } from './silk'
import { ChannelIcon, Modal } from './ui'
import { sample, type Channel } from './model'
import { scrollBehavior } from './studio-tools'

export type Page = '/' | '/studio' | '/sign-in' | '/sign-up'
type Go = (route: Page) => void
export function Logo({ go }: { go: Go }) {
  return (
    <a
      className="wordmark"
      href="/"
      onClick={(e) => {
        e.preventDefault()
        go('/')
      }}
    >
      <img alt="" src="/mark.svg?v=2" />
      MarketMitra
    </a>
  )
}
const platforms: Channel[] = ['Instagram', 'Description', 'WhatsApp', 'LinkedIn', 'Facebook']
const steps = [
  {
    title: 'Start with a photo',
    text: 'Upload a product shot or enter the name and details. The studio suggests visible features for you to review.',
    Icon: ScanLine,
  },
  {
    title: 'Make it yours',
    text: 'Confirm the facts, set a goal and choose your language. Save a preferred voice in Brand kit for next time.',
    Icon: Palette,
  },
  {
    title: 'Choose what to share',
    text: 'Review your listing and four social posts. Compare drafts, edit the copy and plan a week of posts.',
    Icon: Layers,
  },
]
const faq = [
  [
    'Can I try the studio without an account?',
    'Yes. Open the studio as a guest and try the sample or add your own product. Create a local account to keep your history across sign-ins.',
  ],
  [
    'What can I create from one photo?',
    'You get a product description and individual posts for Instagram, Facebook, WhatsApp and LinkedIn. You can edit each version or download the whole set.',
  ],
  [
    'Which languages can I write in?',
    'Choose English, Hindi or Telugu. Product names stay as supplied. Check local expressions and spelling before you publish.',
  ],
  [
    'Where are my photos stored?',
    'Saved drafts and resized photos stay in the local MarketMitra database. Choosing Analyze with Groq sends the resized image to Groq Cloud. AI writing uses your approved details.',
  ],
  [
    'Do I need to pay for an AI service?',
    'AI writing and photo analysis use your Groq API key and are subject to your account limits and charges. Quick drafts work offline without a key.',
  ],
]
function Demo() {
  const [active, setActive] = useState<Channel>('Instagram')
  const [status, setStatus] = useState('')
  const content = sample.content[active]
  return (
    <div className="glass-frame" id="example">
      <div className="example">
        <div className="example-photo">
          <img alt="Soléa Vitamin C Glow Serum with fresh citrus" src="/solea-serum.jpg" />
          <span>
            <ImageIcon />
            Product photo
          </span>
        </div>
        <div className="magic">
          <Sparkles />
        </div>
        <div className="example-text">
          <div className="row">
            <strong>
              <Sparkles />
              Generated copy
            </strong>
            <button
              aria-label="Copy example"
              title="Copy example"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(content)
                  setStatus('Copied')
                } catch {
                  setStatus('Select text to copy')
                }
                setTimeout(() => setStatus(''), 1800)
              }}
            >
              {status || <Copy />}
            </button>
          </div>
          <div className="example-tabs">
            {platforms.map((c) => (
              <button
                key={c}
                aria-pressed={active === c}
                title={c}
                aria-label={'Preview ' + c}
                onClick={() => setActive(c)}
              >
                <ChannelIcon channel={c} />
                {c === active && <span>{c}</span>}
              </button>
            ))}
          </div>
          <div key={active} className="example-body">
            {content
              .split(/(#[^\s]+)/g)
              .map((s, i) => (s.startsWith('#') ? <span key={i}>{s}</span> : s))}
          </div>
        </div>
      </div>
    </div>
  )
}
export function Landing({ go, signedIn }: { go: Go; signedIn: boolean }) {
  const [menu, toggleMenu] = useState(false)
  const [tour, setTour] = useState(false)
  const [step, setStep] = useState(0)
  const section = (id: string) => {
    toggleMenu(false)
    document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  }
  const links = (
    <>
      <button onClick={() => section('features')}>Features</button>
      <button onClick={() => section('how')}>How it works</button>
      <button onClick={() => section('faq')}>FAQ</button>
    </>
  )
  return (
    <div className="welcome">
      <div className="splash">
        <Silk />
        <div className="landing-bar shell">
          <Logo go={go} />
          <div className="home-links">{links}</div>
          <div className="home-actions">
            {!signedIn && <button onClick={() => go('/sign-in')}>Sign in</button>}
            <button className="primary" onClick={() => go(signedIn ? '/studio' : '/sign-up')}>
              {signedIn ? 'Open studio' : 'Get started'}
              <ArrowUpRight />
            </button>
            <button
              className="mobile-menu"
              aria-label="Navigation"
              aria-expanded={menu}
              onClick={() => toggleMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && (
            <div className="mobile-links">
              {links}
              {!signedIn && <button onClick={() => go('/sign-in')}>Sign in</button>}
            </div>
          )}
        </div>
        <main className="hero">
          <div className="kicker">
            <Sparkles />
            AI marketing studio
          </div>
          <h1>
            Turn product photos
            <br />
            into <em>polished copy.</em>
          </h1>
          <p>
            Create product descriptions and social posts in your brand voice, in English, Hindi or
            Telugu.
          </p>
          <div className="hero-actions">
            <button className="primary" onClick={() => go('/studio')}>
              Open studio <ArrowRight />
            </button>
            <button
              className="outline"
              onClick={() => {
                setTour(true)
                setStep(0)
              }}
            >
              <Play fill="currentColor" />
              See how it works
            </button>
          </div>
        </main>
        <Demo />
      </div>
      <section className="home-section shell" id="features">
        <div className="section-heading">
          <small>Features</small>
          <h2>
            One product. <em>Five formats.</em>
          </h2>
          <p>Give every channel its own version of the story.</p>
        </div>
        <div className="feature-grid">
          <article>
            <Languages />
            <h3>Write for your audience</h3>
            <p>
              Choose English, हिन्दी or తెలుగు and shape posts around local occasions, from Sankranti to
              Diwali.
            </p>
          </article>
          <article>
            <ShieldCheck />
            <h3>Keep the facts straight</h3>
            <p>
              Confirm details from the photo. Check prices, repeated hashtags and common claims before
              sharing.
            </p>
          </article>
          <article>
            <CalendarDays />
            <h3>Plan the next seven days</h3>
            <p>
              Turn one set of drafts into a week of posts, from a product introduction to an invitation
              to order.
            </p>
          </article>
        </div>
      </section>
      <section className="how shell" id="how">
        <div className="section-heading">
          <small>How it works</small>
          <h2>
            From photo <br />
            to <em>post.</em>
          </h2>
          <button className="primary" onClick={() => go('/studio')}>
            Try the studio
            <ArrowRight />
          </button>
        </div>
        <div>
          {steps.map(({ title, text, Icon }) => (
            <article key={title}>
              <Icon />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="faq shell" id="faq">
        <div className="section-heading">
          <small>FAQ</small>
          <h2>Common questions</h2>
        </div>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer className="shell row">
        <Logo go={go} />
        <button onClick={() => go('/studio')}>
          Open studio
          <ArrowUpRight />
        </button>
      </footer>
      {tour && (
        <Modal title="Studio tour" close={() => setTour(false)}>
          <div className="tour-art" key={step}>
            {step === 0 ? (
              <>
                <img src="/solea-serum.jpg" alt="Example product" />
                <div className="beam" />
              </>
            ) : step === 1 ? (
              <>
                <span>
                  <Check />
                  Vitamin C Glow Serum
                </span>
                <span>
                  <Check />
                  10% Vitamin C
                </span>
                <span>
                  <Check />
                  30 ml dropper bottle
                </span>
              </>
            ) : (
              <div className="tour-caption">
                <ChannelIcon channel="Instagram" />
                {sample.content.Instagram}
              </div>
            )}
          </div>
          <small>Step {step + 1} of 3</small>
          <h3>{steps[step].title}</h3>
          <p>{steps[step].text}</p>
          <div className="row">
            <button className="link" onClick={() => (step ? setStep(step - 1) : setTour(false))}>
              {step ? 'Back' : 'Close tour'}
            </button>
            <button className="primary" onClick={() => (step === 2 ? go('/studio') : setStep(step + 1))}>
              {step === 2 ? 'Open studio' : 'Next'}
              <ArrowRight />
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function Access({
  signup,
  go,
  error,
  busy,
  submit,
}: {
  signup: boolean
  go: Go
  error: string
  busy: boolean
  submit: (data: FormData) => void
}) {
  const [visible, show] = useState(false)
  const [mismatch, setMismatch] = useState(false)
  return (
    <div className="access-page">
      <Silk compact />
      <div className="access-bar shell row">
        <Logo go={go} />
        <button onClick={() => go('/')}>
          <ArrowLeft />
          Back home
        </button>
      </div>
      <div className="access-layout">
        <div className="access-story">
          <div className="kicker">
            <Sparkles />
            MarketMitra studio
          </div>
          <h1>
            {signup ? 'Your products.' : 'Your studio,'}
            <br />
            <em>{signup ? 'Your voice.' : 'ready for you.'}</em>
          </h1>
          <p>
            {signup
              ? 'Save your brand voice, compare campaigns and keep your favourite drafts in one place.'
              : 'Pick up where you left off with your product drafts, brand preferences and weekly plans.'}
          </p>
        </div>
        <form
          className="access-form"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            if (signup && data.get('password') !== data.get('confirm')) {
              setMismatch(true)
              return
            }
            data.delete('confirm')
            submit(data)
          }}
        >
          <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
          <p>
            {signup
              ? 'Set up your local MarketMitra workspace.'
              : 'Sign in to your MarketMitra workspace.'}
          </p>
          <label>
            Email address
            <span>
              <Mail />
              <input
                name="email"
                required
                maxLength={254}
                autoComplete="email"
                type="email"
                placeholder="you@business.com"
              />
            </span>
          </label>
          <label>
            Password
            <span>
              <LockKeyhole />
              <input
                type={visible ? 'text' : 'password'}
                name="password"
                minLength={8}
                maxLength={128}
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
                onChange={() => setMismatch(false)}
                required
              />
            </span>
          </label>
          <button
            className="reveal"
            type="button"
            onClick={() => show(!visible)}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
          {signup && (
            <label>
              Confirm password
              <span>
                <LockKeyhole />
                <input
                  name="confirm"
                  type={visible ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Repeat your password"
                  onChange={() => setMismatch(false)}
                />
              </span>
            </label>
          )}
          {(mismatch || error) && (
            <span role="alert" className="error">
              {mismatch ? 'Passwords don’t match. Please check both fields.' : error}
            </span>
          )}
          <button className="primary" disabled={busy}>
            {signup ? 'Create account' : 'Sign in'}
            {busy ? <LoaderCircle className="spin" /> : <ArrowRight />}
          </button>
          <div className="switch">
            {signup ? 'Already have an account?' : 'New to MarketMitra?'}{' '}
            <button type="button" className="link" onClick={() => go(signup ? '/sign-in' : '/sign-up')}>
              {signup ? 'Sign in' : 'Sign up'}
            </button>
          </div>
          <button type="button" className="guest-entry" onClick={() => go('/studio')}>
            Continue as guest
            <ArrowUpRight />
          </button>
        </form>
      </div>
    </div>
  )
}
