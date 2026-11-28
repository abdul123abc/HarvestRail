import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  ExternalLink,
  Moon,
  ShieldCheck,
  Sun,
  WalletCards,
  Wheat,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { HarvestRailLogo } from './HarvestRailLogo';

const PROGRAM_ID = '9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW';

const steps = [
  ['1', 'Create a batch', 'A cooperative creates a batch passport.'],
  ['2', 'Confirm quality', 'An approved inspector stamps what was checked.'],
  ['3', 'Lock payment', 'The buyer locks payment in escrow.'],
  ['4', 'Confirm delivery', 'Delivery is confirmed with a signed attestation.'],
  ['5', 'Release payment', 'The cooperative is paid after the agreed step completes.'],
];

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
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95">
        <div className="mx-auto flex min-h-[72px] max-w-6xl items-center justify-between px-4 sm:px-6">
          <a href="/" className="inline-flex items-center" aria-label="HarvestRail home">
            <HarvestRailLogo />
          </a>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-3 py-3 font-bold dark:border-slate-700"
              aria-label={darkMode ? 'Use light theme' : 'Use dark theme'}
            >
              {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <a
              href="/app"
              className="min-h-12 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              Launch app
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div>
            <p className="mb-5 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Built on Solana. Devnet demo.
            </p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
              Every harvest gets a passport.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600 dark:text-slate-300">
              Approved inspectors stamp what they checked. The buyer's money waits in escrow.
              The farmer is paid when the crop arrives.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="/app"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 font-bold text-white hover:bg-emerald-800"
              >
                Launch app <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </a>
              <a
                href="#demo"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 px-6 py-3 font-bold dark:border-slate-700"
              >
                Watch the demo
              </a>
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <Wheat className="h-10 w-10 text-emerald-700" aria-hidden="true" />
              <BadgeCheck className="h-8 w-8 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Batch passport</p>
            <p className="mt-2 text-2xl font-bold">Maize · Kaduna</p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <p className="text-slate-500">Quality</p>
                <p className="mt-1 font-bold">Inspector stamp</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <p className="text-slate-500">Payment</p>
                <p className="mt-1 font-bold">Locked in escrow</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-4 py-16 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold">Separate records slow everyone down.</h2>
            <p className="mt-4 max-w-3xl text-slate-600 dark:text-slate-300">
              Farmers, inspectors and buyers keep separate records, making verification slow and
              allowing farmers to accept low offers.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                ['25%', 'estimated maize loss'],
                ['76%', 'estimated tomato loss'],
                ['34%', 'estimated catfish loss'],
              ].map(([value, label]) => (
                <div key={label} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
                  <p className="text-3xl font-bold text-emerald-700 dark:text-emerald-400">{value}</p>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Source: World Bank, Nigeria: Food Smart Country Diagnostic (2020).
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold">How it works</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-5">
            {steps.map(([number, title, detail]) => (
              <article key={number} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                  {number}
                </span>
                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-4 py-16 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold">Who uses it</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [Wheat, 'Cooperative', 'Creates a batch and submits a clear crop claim.'],
                [ClipboardCheck, 'Inspector', 'Confirms quality or delivery with an accountable stamp.'],
                [WalletCards, 'Buyer', 'Locks payment and decides when to accept delivery.'],
                [ShieldCheck, 'Admin', 'Approves inspectors and manages the registry.'],
              ].map(([Icon, title, detail]) => {
                const IconComponent = Icon as typeof Wheat;
                return (
                  <article key={String(title)} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
                    <IconComponent className="h-7 w-7 text-emerald-700" aria-hidden="true" />
                    <h3 className="mt-4 font-bold">{String(title)}</h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{String(detail)}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold">AI features</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-bold">Speak your batch details</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                ElevenLabs speech-to-text can fill the batch form. You always review before signing.
              </p>
              <div className="mt-6 h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700" />
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-bold">Check the market price</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Firecrawl extracts public market prices for an honest, labelled reference.
              </p>
              <div className="mt-6 h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700" />
            </article>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-4 py-16 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold">Live on Solana</h2>
            <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Devnet program</p>
                <p className="mt-2 break-all font-mono text-sm">{PROGRAM_ID}</p>
              </div>
              <a
                href={`https://explorer.solana.com/address/${PROGRAM_ID}?cluster=devnet`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 font-bold dark:border-slate-700"
              >
                Open in Explorer <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold">What this does and does not prove</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/40">
              <h3 className="font-bold">This records</h3>
              <p className="mt-2 text-sm leading-7">Who claimed what and when, inspector attestations, and SOL locked in escrow.</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-bold">This does not prove</h3>
              <p className="mt-2 text-sm leading-7">Physical crop quality. The inspector is accountable, but not infallible.</p>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white px-4 py-16 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold">FAQ</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {[
                ['Why blockchain?', 'It gives the batch, inspector and escrow steps shared public records on Solana.'],
                ['Who checks the inspectors?', 'The registry admin approves and can revoke inspector wallets.'],
                ['Do farmers need wallets?', 'A cooperative can hold the wallet and act on the cooperative’s behalf.'],
                ['What is next?', 'A future version may add longer disputes, stronger governance and more local languages.'],
              ].map(([question, answer]) => (
                <article key={question} className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700">
                  <h3 className="font-bold">{question}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{answer}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="demo" className="sr-only" aria-label="Demo video placeholder">
          Demo video link: TODO
        </section>
      </main>

      <footer className="border-t border-slate-200 px-4 py-8 dark:border-slate-800 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between dark:text-slate-300">
          <p>Built for the Dev3pack Global Hackathon.</p>
          <div className="flex flex-wrap gap-5">
            <a href="https://github.com/abdul123abc/HarvestRail" target="_blank" rel="noreferrer">GitHub</a>
            <a href="#demo">Demo video (TODO)</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
