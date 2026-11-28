async (page) => {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>HarvestRail — Startup Pitch Script & Video Storyboard</title>
  <style>
    @page {
      size: A4;
      margin: 16mm 16mm 18mm 16mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      font-size: 10.5pt;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #047857;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: #047857;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 16px;
    }
    .title {
      font-size: 18pt;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0;
      color: #0f172a;
    }
    .subtitle {
      font-size: 9.5pt;
      color: #475569;
      margin: 2px 0 0 0;
    }
    .meta {
      text-align: right;
      font-size: 9pt;
      color: #475569;
    }
    .meta strong { color: #047857; }
    h2 {
      font-size: 12.5pt;
      font-weight: 700;
      color: #064e3b;
      margin: 18px 0 8px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #e2e8f0;
      page-break-after: avoid;
    }
    .callout {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 10px;
      padding: 10px 14px;
      margin-bottom: 16px;
      font-size: 9.5pt;
      color: #064e3b;
    }
    .scene {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 11px 14px;
      margin-bottom: 10px;
      background: #f8fafc;
      page-break-inside: avoid;
    }
    .scene-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 5px;
    }
    .scene-title {
      font-weight: 700;
      font-size: 10.5pt;
      color: #0f172a;
    }
    .time-badge {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8.5pt;
      font-weight: 700;
      color: #047857;
      background: #d1fae5;
      padding: 2px 8px;
      border-radius: 6px;
    }
    .visual-cue {
      font-size: 9pt;
      color: #475569;
      margin: 0 0 6px 0;
    }
    .voiceover {
      font-size: 10pt;
      color: #0f172a;
      background: #ffffff;
      border-left: 3px solid #059669;
      padding: 7px 10px;
      margin: 0;
      border-radius: 0 6px 6px 0;
    }
    .slides-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .slide-card {
      background: #0f172a;
      color: #f8fafc;
      border-radius: 10px;
      padding: 12px 14px;
      page-break-inside: avoid;
    }
    .slide-kicker {
      font-size: 8pt;
      font-weight: 700;
      color: #34d399;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin: 0 0 4px 0;
    }
    .slide-headline {
      font-size: 11pt;
      font-weight: 700;
      margin: 0 0 6px 0;
      color: #ffffff;
    }
    .slide-body {
      font-size: 8.8pt;
      color: #cbd5e1;
      margin: 0;
      line-height: 1.4;
    }
    .script-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px 16px;
      font-size: 10pt;
      line-height: 1.6;
      color: #0f172a;
      page-break-inside: avoid;
    }
    .checklist {
      margin: 8px 0 0 0;
      padding-left: 18px;
      font-size: 9.5pt;
      color: #334155;
    }
    .checklist li { margin-bottom: 5px; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8.8pt;
      background: #e2e8f0;
      padding: 1px 5px;
      border-radius: 4px;
      color: #0f172a;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <div class="logo">H</div>
      <div>
        <h1 class="title">HarvestRail — Demo Pitch Script &amp; Storyboard</h1>
        <p class="subtitle">Startup-style opening story + 5-step Solana Devnet walkthrough (Under 3 Minutes)</p>
      </div>
    </div>
    <div class="meta">
      <div>Runtime: <strong>~1 min 23 sec</strong></div>
      <div>Live Demo: harvest-rail.vercel.app</div>
    </div>
  </div>

  <div class="callout">
    <strong>How to produce your final .mp4:</strong> Upload your silent screen capture (or use the generated <code>harvestrail-demo-walkthrough.mp4</code>) into <strong>Clueso</strong> or <strong>Descript</strong>, generate the narration below in <strong>ElevenLabs</strong> (or Clueso AI Voice), and export MP4.
  </div>

  <h2>1. Opening &amp; Closing Pitch Deck Cards (Slide Copy)</h2>
  <div class="slides-grid">
    <div class="slide-card">
      <p class="slide-kicker">Slide 1 · 0:00 – 0:06 · Hook</p>
      <p class="slide-headline">Trust shouldn't break at the farm gate.</p>
      <p class="slide-body">Helping agricultural cooperatives, independent inspectors, and buyers trade crops with verifiable proof and programmable SOL escrow on Solana Devnet.</p>
    </div>
    <div class="slide-card">
      <p class="slide-kicker">Slide 2 · 0:06 – 0:15 · The Problem Story</p>
      <p class="slide-headline">Two bottlenecks stall smallholder harvest trade.</p>
      <p class="slide-body">1) Payment Risk: weeks of waiting or upfront cash risk.<br/>2) Paper Trail: lost or forged grading slips sent over chat.</p>
    </div>
    <div class="slide-card">
      <p class="slide-kicker">Slide 3 · 0:15 – 0:22 · Our Solution</p>
      <p class="slide-headline">One Solana rail. Five verifiable steps.</p>
      <p class="slide-body">1) On-device SHA-256 file fingerprints (photos stay private)<br/>2) Admin-approved inspectors · 3) Program-owned SOL escrow vault.</p>
    </div>
    <div class="slide-card">
      <p class="slide-kicker">Slide 4 · 1:18 – 1:23 · Closing Card</p>
      <p class="slide-headline">Programmable trust from harvest to payout.</p>
      <p class="slide-body">Devnet Program ID:<br/>9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW</p>
    </div>
  </div>

  <h2>2. Scene-by-Scene Storyboard &amp; Timestamped Voiceover</h2>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 1 · Startup Hook</span>
      <span class="time-badge">0:00 – 0:06</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Slide 1 — HarvestRail logo, tagline ("Trust shouldn't break at the farm gate"), Solana Devnet badge.</p>
    <p class="voiceover">"Agriculture moves trillions every year, yet trust still breaks the moment crops leave the farm gate. We built HarvestRail on Solana to fix that."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 2 · The Human Story &amp; Problem</span>
      <span class="time-badge">0:06 – 0:15</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Slide 2 — Danjuma Farms scenario showing Payment Risk vs. Broken Paper Trail.</p>
    <p class="voiceover">"Picture a cooperative like Danjuma Farms shipping two thousand kilograms of maize. Buyers won't wire cash upfront without verified proof, and paper grading slips sent over chat lead to forged claims, disputes, and weeks of delayed payouts."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 3 · The Solution Architecture</span>
      <span class="time-badge">0:15 – 0:22</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Slide 3 — Three HarvestRail pillars (Private Proof, Verified Checkpoints, Program Escrow).</p>
    <p class="voiceover">"HarvestRail replaces guesswork with one Solana escrow rail: private on-device file fingerprints, registry-approved inspectors, and automatic SOL settlement in five simple steps."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 4 · Live App + Step 1 (Cooperative Registers Batch)</span>
      <span class="time-badge">0:22 – 0:40</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Switch Light to Dark mode → Practice mode → Cooperative fills Batch #102 (40 bags Maize, 0.05 SOL, sample photo fingerprint) → Step 1 of 5.</p>
    <p class="voiceover">"Here is the live app in both light and dark mode. First, the cooperative logs a batch of forty bags at 0.05 SOL. Their crop photo stays on-device while its SHA-256 fingerprint is anchored on Solana."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 5 · Step 2 (Inspector Confirms Quality)</span>
      <span class="time-badge">0:40 – 0:51</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Switch Role → Inspector → Fill sample report → Confirm quality → Progress bar hits Step 2 of 5.</p>
    <p class="voiceover">"Next, an approved inspector attaches the inspection PDF fingerprint and confirms crop quality—advancing the tracker to Step 2."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 6 · Step 3 (Buyer Locks SOL in Escrow Vault)</span>
      <span class="time-badge">0:51 – 1:00</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Switch Role → Buyer → Lock 0.0500 SOL in escrow vault → Progress bar hits Step 3 of 5.</p>
    <p class="voiceover">"Now the buyer safely locks 0.05 SOL into a program-owned escrow vault with an agreed delivery deadline and waiting window."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 7 · Step 4 (Inspector Confirms Physical Delivery)</span>
      <span class="time-badge">1:00 – 1:07</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Switch Role → Inspector → Confirm delivery arrived → Progress bar hits Step 4 of 5.</p>
    <p class="voiceover">"When the truck arrives, the inspector confirms physical delivery on-chain."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 8 · Step 5 (Buyer Payout &amp; Details Audit)</span>
      <span class="time-badge">1:07 – 1:18</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Switch Role → Buyer → Confirm receipt &amp; pay cooperative → Progress hits Step 5 (Paid) → Expand Details drawer.</p>
    <p class="voiceover">"The buyer confirms receipt and releases payment straight to the cooperative—with every step, escrow balance, and local file fingerprint verifiable inside the ledger."</p>
  </div>

  <div class="scene">
    <div class="scene-top">
      <span class="scene-title">Scene 9 · Closing Call-to-Action</span>
      <span class="time-badge">1:18 – 1:23</span>
    </div>
    <p class="visual-cue"><strong>On Screen:</strong> Slide 4 — Devnet Program ID &amp; harvest-rail.vercel.app.</p>
    <p class="voiceover">"HarvestRail: programmable trust from harvest to payout, live today on Solana Devnet."</p>
  </div>

  <h2>3. Full Copy-Paste Script (Single Block for ElevenLabs / Clueso)</h2>
  <div class="script-box">
    Agriculture moves trillions every year, yet trust still breaks the moment crops leave the farm gate. We built HarvestRail on Solana to fix that. Picture a cooperative like Danjuma Farms shipping two thousand kilograms of maize. Buyers won't wire cash upfront without verified proof, and paper grading slips sent over chat lead to forged claims, disputes, and weeks of delayed payouts. HarvestRail replaces guesswork with one Solana escrow rail: private on-device file fingerprints, registry-approved inspectors, and automatic SOL settlement in five simple steps. Here is the live app in both light and dark mode. First, the cooperative logs a batch of forty bags at 0.05 SOL. Their crop photo stays on-device while its SHA-256 fingerprint is anchored on Solana. Next, an approved inspector attaches the inspection PDF fingerprint and confirms crop quality—advancing the tracker to Step 2. Now the buyer safely locks 0.05 SOL into a program-owned escrow vault with an agreed delivery deadline and waiting window. When the truck arrives, the inspector confirms physical delivery on-chain. The buyer confirms receipt and releases payment straight to the cooperative—with every step, escrow balance, and local file fingerprint verifiable inside the ledger. HarvestRail: programmable trust from harvest to payout, live today on Solana Devnet.
  </div>

  <h2>4. Pre-Submission Hackathon Checklist</h2>
  <ul class="checklist">
    <li>Push your latest frontend updates (dark mode &amp; wide PC layout) so <code>https://harvest-rail.vercel.app/</code> reflects the newest UI.</li>
    <li>Connect the Admin wallet (<code>5KqCHB6oBEnvjzNmwbjqYELxyKQ69ddFVpNiaHhHYFnv</code>) once on Devnet and click <strong>Initialize Registry</strong>.</li>
    <li>Verify your GitHub repository is <strong>Public</strong> and add both your live Vercel URL and demo video link to <code>README.md</code>.</li>
  </ul>
</body>
</html>`;

  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({
    path: '.aistudio/artifacts/computer_use/harvestrail-pitch-script.pdf',
    format: 'A4',
    printBackground: true,
    margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' },
  });
}
