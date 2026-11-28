import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  ExternalLink,
  Mic2,
  Moon,
  Play,
  Search,
  ShieldCheck,
  Sun,
  WalletCards,
  Wheat,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { HarvestRailLogo } from './HarvestRailLogo';

const PROGRAM_ID = '9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW';

const steps = [
  ['01', 'Passport', 'A cooperative records the batch.'],
  ['02', 'Inspection', 'An approved inspector stamps the quality.'],
  ['03', 'Escrow', 'A buyer locks payment on Solana.'],
  ['04', 'Arrival', 'Delivery is confirmed on arrival.'],
  ['05', 'Settlement', 'Payment moves to the cooperative.'],
];

const roles = [
  ['Cooperative', 'Create the record', Wheat],
  ['Inspector', 'Confirm the facts', BadgeCheck],
  ['Buyer', 'Lock and settle', WalletCards],
  ['Admin', 'Approve the network', ShieldCheck],
] as const;

export default function LandingPage() {
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    try {
      window.localStorage.setItem('harvestrail_theme', next ? 'dark' : 'light');
    } catch {
      // Theme preference storage is optional.
    }
  };

  return (
    <div className="landing-shell min-h-screen overflow-hidden">
      <header className="landing-nav">
        <div className="mx-auto flex h-[76px] max-w-[1380px] items-center justify-between px-5 lg:px-8">
          <a href="/" aria-label="HarvestRail home" className="shrink-0">
            <HarvestRailLogo />
          </a>
          <nav className="hidden items-center gap-8 text-sm font-bold md:flex" aria-label="Primary navigation">
            <a className="landing-nav-link" href="#how">How it works</a>
            <a className="landing-nav-link" href="#roles">For roles</a>
            <a className="landing-nav-link" href="#proof">What it proves</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="landing-icon-button"
              aria-label={darkMode ? 'Use light theme' : 'Use dark theme'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <a href="/app" className="landing-button landing-button-dark">
              Enter app
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-grid-noise" aria-hidden="true" />
          <div className="mx-auto grid max-w-[1380px] items-center gap-10 px-5 py-14 lg:min-h-[720px] lg:grid-cols-[55%_45%] lg:px-8 lg:py-20">
            <div className="relative z-10">
              <div className="landing-eyebrow">
                <span className="landing-live-dot" />
                Built on Solana · Devnet
              </div>
              <h1 className="landing-display mt-7">
                Every harvest
                <span>gets a <em>passport.</em></span>
              </h1>
              <p className="landing-lede mt-7 max-w-xl">
                Inspectors stamp what they checked. Buyers lock payment in escrow.
                The cooperative is paid when delivery is confirmed.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <a href="/app" className="landing-button landing-button-accent landing-button-large">
                  Launch the app
                  <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
                </a>
                <a href="#demo" className="landing-button landing-button-ghost landing-button-large">
                  <span className="landing-play"><Play className="h-3.5 w-3.5 fill-current" /></span>
                  Watch demo
                </a>
              </div>
            </div>

            <div className="landing-hero-visual" aria-label="A maize cooperative warehouse">
              <div className="landing-photo-frame">
                <img
                  src="/src/assets/images/maize_batch_kaduna_1795811531891.jpg"
                  alt="Maize sacks arranged in a cooperative warehouse"
                />
                <div className="landing-photo-shade" />
                <div className="landing-photo-index">01 / HR</div>
                <div className="landing-photo-caption">
                  <span>Batch 104</span>
                  <strong>Maize · Kaduna</strong>
                </div>
              </div>

              <div className="landing-passport-card landing-float-slow">
                <div className="flex items-center justify-between">
                  <span className="landing-card-kicker">Quality stamp</span>
                  <BadgeCheck className="h-5 w-5" />
                </div>
                <div className="mt-5 flex items-end justify-between">
                  <div>
                    <p className="landing-card-meta">Verified</p>
                    <p className="landing-card-value">Grade A</p>
                  </div>
                  <div className="landing-seal">HR</div>
                </div>
              </div>

              <div className="landing-escrow-card landing-float">
                <span className="landing-card-kicker">Escrow</span>
                <strong>Payment locked</strong>
                <div className="landing-progress"><span /></div>
              </div>
            </div>
          </div>
        </section>

        <div className="landing-marquee" aria-label="HarvestRail flow">
          <div className="landing-marquee-track">
            {[0, 1].map((copy) => (
              <div className="landing-marquee-copy" key={copy} aria-hidden={copy === 1}>
                <span>Records, not claims</span><i />
                <span>Approved inspectors</span><i />
                <span>Escrow until delivery</span><i />
                <span>Built on Solana</span><i />
              </div>
            ))}
          </div>
        </div>

        <section id="how" className="landing-section landing-section-warm">
          <div className="mx-auto max-w-[1380px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
              <div>
                <p className="landing-section-number">01 — THE FLOW</p>
                <h2 className="landing-section-title mt-5">From field<br />to final payment.</h2>
              </div>
              <div className="landing-flow">
                {steps.map(([number, title, detail]) => (
                  <article className="landing-flow-step" key={number}>
                    <span>{number}</span>
                    <div>
                      <h3>{title}</h3>
                      <p>{detail}</p>
                    </div>
                    <ArrowRight className="h-5 w-5" aria-hidden="true" />
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="roles" className="landing-section landing-section-ink">
          <div className="mx-auto max-w-[1380px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <p className="landing-section-number landing-section-number-light">02 — FOUR WALLET ROLES</p>
                <h2 className="landing-section-title landing-section-title-light mt-5">One clear job<br />for every role.</h2>
              </div>
              <p className="max-w-sm text-sm leading-7 text-white/60">
                A cooperative can hold the cooperative wallet. Use a different wallet for each role in the demo.
              </p>
            </div>
            <div className="mt-12 grid gap-px overflow-hidden rounded-[28px] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map(([title, action, Icon]) => (
                <article className="landing-role-card" key={title}>
                  <Icon className="h-8 w-8" aria-hidden="true" />
                  <p>{action}</p>
                  <h3>{title}</h3>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-warm">
          <div className="mx-auto grid max-w-[1380px] gap-5 px-5 py-20 lg:grid-cols-[1.35fr_.65fr] lg:px-8 lg:py-28">
            <article className="landing-image-card">
              <img
                src="/src/assets/images/avatar_farmer_musa_1795811533004.jpg"
                alt="A cooperative maize seller holding a sample of grain"
              />
              <div className="landing-image-card-shade" />
              <div className="landing-image-card-copy">
                <p>Cooperative-held wallet</p>
                <h2>One cooperative.<br />One clear record.</h2>
              </div>
            </article>
            <article className="landing-inspector-card">
              <img
                src="/src/assets/images/avatar_verifier_amina_1795811532823.jpg"
                alt="An approved inspector standing in a maize warehouse"
              />
              <div className="landing-inspector-overlay">
                <BadgeCheck className="h-7 w-7" />
                <p>Approved inspector</p>
                <strong>Independent confirmation</strong>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-section landing-ai">
          <div className="mx-auto max-w-[1380px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="grid gap-5 lg:grid-cols-2">
              <article className="landing-ai-card landing-ai-card-voice">
                <div className="landing-ai-icon"><Mic2 className="h-6 w-6" /></div>
                <p className="landing-card-kicker">ElevenLabs</p>
                <h2>Speak the batch.</h2>
                <p>Voice entry fills the form. The cooperative always reviews before a transaction.</p>
                <div className="landing-wave" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((item) => <span key={item} />)}
                </div>
              </article>
              <article className="landing-ai-card landing-ai-card-price">
                <div className="landing-ai-icon"><Search className="h-6 w-6" /></div>
                <p className="landing-card-kicker">Firecrawl</p>
                <h2>Check the market.</h2>
                <p>Public market references add context. They never change or block payment rules.</p>
                <div className="landing-price-lines" aria-hidden="true">
                  <span /><span /><span />
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="proof" className="landing-section landing-proof">
          <div className="mx-auto max-w-[1380px] px-5 py-20 lg:px-8 lg:py-28">
            <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
              <div>
                <p className="landing-section-number">03 — THE RECORD</p>
                <h2 className="landing-section-title mt-5">Clear evidence.<br />Clear limits.</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <article className="landing-proof-card landing-proof-card-dark">
                  <span>What it records</span>
                  <h3>Who claimed what, when, and when money moved.</h3>
                </article>
                <article className="landing-proof-card">
                  <span>What it does not prove</span>
                  <h3>Physical crop quality. Inspectors are accountable, not infallible.</h3>
                </article>
              </div>
            </div>

            <div className="landing-solana-strip mt-12">
              <div>
                <p>Live on Solana · Devnet</p>
                <code>{PROGRAM_ID}</code>
              </div>
              <a
                href={`https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Explorer
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>

        <section id="demo" className="landing-final-cta">
          <div className="mx-auto flex max-w-[1380px] flex-col gap-8 px-5 py-16 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-20">
            <div>
              <p>Demo video · TODO</p>
              <h2>Show where the harvest goes.</h2>
            </div>
            <a href="/app" className="landing-button landing-button-accent landing-button-large">
              Start in the app
              <ArrowRight className="h-5 w-5" />
            </a>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-5 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <p>Built for the Dev3pack Global Hackathon.</p>
          <div className="flex gap-6">
            <a href="https://github.com/abdul123abc/HarvestRail" target="_blank" rel="noreferrer">GitHub</a>
            <a href="#demo">Demo video · TODO</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
