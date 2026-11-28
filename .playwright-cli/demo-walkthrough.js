async (page) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  // Rasterize /favicon.svg to a crisp 2x PNG data URI so showOverlay renders the exact emblem
  const logoPngDataUrl = await page.evaluate(async () => {
    const res = await fetch('/favicon.svg');
    const svgText = await res.text();
    const img = new Image();
    const blob = new Blob([svgText], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 128, 128);
    URL.revokeObjectURL(url);
    return canvas.toDataURL('image/png');
  });

  await page.screencast.start({
    path: '.aistudio/artifacts/computer_use/harvestrail-demo-walkthrough.webm',
    size: { width: 1280, height: 800 },
    fps: 30,
  });

  const logoImg = (size = 44) =>
    `<img src="${logoPngDataUrl}" width="${size}" height="${size}" style="width:${size}px;height:${size}px;border-radius:10px;display:block;flex-shrink:0;" alt="HarvestRail logo" />`;

  const baseStyle = `
    font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    position: fixed;
    inset: 0;
    background: #020617;
    color: #f8fafc;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 64px 84px;
    box-sizing: border-box;
    animation: hrFadeSlide 0.35s cubic-bezier(0.16, 1, 0.3, 1) both;
  `;

  const animStyleTag = `
    <style>
      @keyframes hrFadeSlide {
        from { opacity: 0.4; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes hrCardPop {
        from { opacity: 0; transform: translateY(12px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes hrLogoPulse {
        0% { transform: scale(0.86); opacity: 0; }
        100% { transform: scale(1); opacity: 1; }
      }
    </style>
  `;

  // Slide 1 (0:00 - 0:06): Startup Pitch Hook with new animated logo
  const slide1 = await page.screencast.showOverlay(`
    ${animStyleTag}
    <div style="${baseStyle}">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:14px; animation: hrLogoPulse 0.5s cubic-bezier(0.16,1,0.3,1) both;">
          ${logoImg(46)}
          <span style="font-size:24px; font-weight:700; letter-spacing:-0.02em; color:#f8fafc;">HarvestRail</span>
        </div>
        <span style="font-size:13px; font-weight:600; color:#34d399; border:1px solid #065f46; background:#022c22; padding:6px 14px; border-radius:8px; letter-spacing:0.04em; text-transform:uppercase;">Solana Devnet</span>
      </div>

      <div style="max-width:920px; animation: hrCardPop 0.5s 0.08s cubic-bezier(0.16,1,0.3,1) both;">
        <p style="font-size:15px; font-weight:600; color:#34d399; text-transform:uppercase; letter-spacing:0.12em; margin:0 0 20px 0;">Agricultural Provenance &amp; Escrow Rail</p>
        <h1 style="font-size:64px; font-weight:800; line-height:1.06; letter-spacing:-0.03em; margin:0 0 28px 0; color:#ffffff;">
          Trust shouldn't break<br/>at the farm gate.
        </h1>
        <p style="font-size:24px; line-height:1.45; color:#cbd5e1; margin:0; max-width:780px;">
          Helping agricultural cooperatives, independent inspectors, and buyers trade crops with verifiable proof and programmable SOL escrow.
        </p>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; border-top:1px solid #1e293b; padding-top:24px; color:#94a3b8; font-size:14px;">
        <span>01 · The Opportunity</span>
        <span>Built with Anchor Rust on Solana</span>
      </div>
    </div>
  `);
  await page.waitForTimeout(5800);
  await slide1.dispose();

  // Slide 2 (0:06 - 0:15): Problem Story with staggered animated bottleneck cards
  const slide2 = await page.screencast.showOverlay(`
    ${animStyleTag}
    <div style="${baseStyle}">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <span style="font-size:15px; font-weight:600; color:#34d399; text-transform:uppercase; letter-spacing:0.12em;">The Problem</span>
        <div style="display:flex; align-items:center; gap:10px;">
          ${logoImg(30)}
          <span style="font-size:15px; font-weight:600; color:#cbd5e1;">HarvestRail</span>
        </div>
      </div>

      <div>
        <h2 style="font-size:44px; font-weight:800; line-height:1.14; letter-spacing:-0.025em; margin:0 0 18px 0; max-width:960px;">
          Every harvest season, smallholder trade stalls on two broken promises.
        </h2>
        <p style="font-size:20px; color:#94a3b8; margin:0 0 40px 0; max-width:820px;">
          Consider a cooperative like Danjuma Farms shipping 2,000 kg of Grade A maize to a regional buyer:
        </p>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:28px;">
          <div style="background:#0f172a; border:1px solid #1e293b; border-radius:16px; padding:32px; animation: hrCardPop 0.45s 0.1s cubic-bezier(0.16,1,0.3,1) both;">
            <p style="font-size:13px; font-weight:700; color:#f87171; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 12px 0;">Bottleneck 01 · Payment Risk</p>
            <h3 style="font-size:24px; font-weight:700; color:#f8fafc; margin:0 0 12px 0;">Weeks of waiting or upfront risk</h3>
            <p style="font-size:17px; line-height:1.55; color:#cbd5e1; margin:0;">
              Buyers refuse to wire cash before delivery arrives, while farmers cannot afford to ship harvests on verbal promises alone.
            </p>
          </div>

          <div style="background:#0f172a; border:1px solid #1e293b; border-radius:16px; padding:32px; animation: hrCardPop 0.45s 0.25s cubic-bezier(0.16,1,0.3,1) both;">
            <p style="font-size:13px; font-weight:700; color:#fbbf24; text-transform:uppercase; letter-spacing:0.08em; margin:0 0 12px 0;">Bottleneck 02 · Paper Trail</p>
            <h3 style="font-size:24px; font-weight:700; color:#f8fafc; margin:0 0 12px 0;">Forged or missing inspection slips</h3>
            <p style="font-size:17px; line-height:1.55; color:#cbd5e1; margin:0;">
              Grading sheets and delivery receipts live in siloed chats—leading to costly grade disputes and frozen payouts.
            </p>
          </div>
        </div>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; border-top:1px solid #1e293b; padding-top:24px; color:#94a3b8; font-size:14px;">
        <span>02 · Why Existing Trade Breaks</span>
        <span>Farmer · Inspector · Buyer</span>
      </div>
    </div>
  `);
  await page.waitForTimeout(9000);
  await slide2.dispose();

  // Slide 3 (0:15 - 0:23): Solution with staggered 3-card entrance
  const slide3 = await page.screencast.showOverlay(`
    ${animStyleTag}
    <div style="${baseStyle}">
      <div style="display:flex; align-items:center; justify-content:space-between;">
        <span style="font-size:15px; font-weight:600; color:#34d399; text-transform:uppercase; letter-spacing:0.12em;">Our Solution</span>
        <div style="display:flex; align-items:center; gap:10px;">
          ${logoImg(30)}
          <span style="font-size:15px; font-weight:600; color:#cbd5e1;">HarvestRail</span>
        </div>
      </div>

      <div>
        <h2 style="font-size:44px; font-weight:800; line-height:1.14; letter-spacing:-0.025em; margin:0 0 16px 0; max-width:960px;">
          One Solana escrow rail. Five verifiable steps from farm to payout.
        </h2>
        <p style="font-size:20px; color:#94a3b8; margin:0 0 38px 0; max-width:820px;">
          Every role sees one clear action on any device—backed by a custom Rust program.
        </p>

        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:24px;">
          <div style="background:#0f172a; border:1px solid #065f46; border-radius:16px; padding:28px; animation: hrCardPop 0.45s 0.08s cubic-bezier(0.16,1,0.3,1) both;">
            <p style="font-size:13px; font-weight:700; color:#34d399; margin:0 0 10px 0;">01 · PRIVATE PROOF</p>
            <h3 style="font-size:21px; font-weight:700; color:#ffffff; margin:0 0 10px 0;">On-device file fingerprints</h3>
            <p style="font-size:16px; line-height:1.5; color:#cbd5e1; margin:0;">
              Photos and lab PDFs stay local; only cryptographic SHA-256 fingerprints are anchored on Solana.
            </p>
          </div>

          <div style="background:#0f172a; border:1px solid #065f46; border-radius:16px; padding:28px; animation: hrCardPop 0.45s 0.22s cubic-bezier(0.16,1,0.3,1) both;">
            <p style="font-size:13px; font-weight:700; color:#34d399; margin:0 0 10px 0;">02 · VERIFIED CHECKPOINTS</p>
            <h3 style="font-size:21px; font-weight:700; color:#ffffff; margin:0 0 10px 0;">Approved inspectors</h3>
            <p style="font-size:16px; line-height:1.5; color:#cbd5e1; margin:0;">
              Registry-approved inspectors attest crop grade before funding and confirm physical arrival at delivery.
            </p>
          </div>

          <div style="background:#0f172a; border:1px solid #065f46; border-radius:16px; padding:28px; animation: hrCardPop 0.45s 0.36s cubic-bezier(0.16,1,0.3,1) both;">
            <p style="font-size:13px; font-weight:700; color:#34d399; margin:0 0 10px 0;">03 · PROGRAM ESCROW</p>
            <h3 style="font-size:21px; font-weight:700; color:#ffffff; margin:0 0 10px 0;">Automatic SOL settlement</h3>
            <p style="font-size:16px; line-height:1.5; color:#cbd5e1; margin:0;">
              Buyer SOL locks inside a program escrow vault with built-in inspection windows and dispute resolution.
            </p>
          </div>
        </div>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; border-top:1px solid #1e293b; padding-top:24px; color:#94a3b8; font-size:14px;">
        <span>03 · Live Product Walkthrough</span>
        <span>Let's see it in action →</span>
      </div>
    </div>
  `);
  await page.waitForTimeout(7500);
  await slide3.dispose();

  // Live Product Walkthrough (0:23 - 1:24)
  await page.screencast.showActions({
    duration: 650,
    style: {
      point:
        'width: 24px; height: 24px; border-radius: 50%; background: rgba(16, 185, 129, 0.5); border: 2px solid #10b981;',
      highlight:
        'outline: 2px solid #10b981; background: rgba(16, 185, 129, 0.08);',
      title: 'display: none',
    },
  });

  // Hover logo to show subtle leaf/rail micro-animation, then toggle dark mode + practice mode
  await page.getByRole('button', { name: 'HarvestRail' }).hover();
  await page.waitForTimeout(1300);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await page.waitForTimeout(1500);

  await page.getByLabel('Practice mode').check();
  await page.waitForTimeout(1400);

  await page.getByRole('button', { name: /^Cooperative\b/ }).hover();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /^Cooperative\b/ }).click();
  await page.waitForTimeout(1400);

  await page.getByRole('button', { name: 'Fill sample values' }).click();
  await page.waitForTimeout(1600);

  const registerBtn = page.getByRole('button', { name: 'Register crop batch' });
  await registerBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  await registerBtn.click();
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(2200);

  // Step 2: Inspector confirms crop quality
  await page.getByRole('button', { name: 'Switch role' }).click();
  await page.waitForTimeout(1000);

  await page.getByRole('button', { name: /^Inspector\b/ }).click();
  await page.waitForTimeout(1400);

  await page.getByRole('button', { name: 'Fill sample report' }).click();
  await page.waitForTimeout(1200);

  const confirmQualityBtn = page.getByRole('button', { name: 'Confirm quality' });
  await confirmQualityBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await confirmQualityBtn.click();
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(2200);

  // Step 3: Buyer locks SOL in escrow vault
  await page.getByRole('button', { name: 'Switch role' }).click();
  await page.waitForTimeout(1000);

  await page.getByRole('button', { name: /^Buyer\b/ }).click();
  await page.waitForTimeout(1600);

  const lockBtn = page.getByRole('button', { name: /Lock .* SOL in escrow vault/i });
  await lockBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await lockBtn.click();
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(2200);

  // Step 4: Inspector confirms physical delivery
  await page.getByRole('button', { name: 'Switch role' }).click();
  await page.waitForTimeout(1000);

  await page.getByRole('button', { name: /^Inspector\b/ }).click();
  await page.waitForTimeout(1400);

  await page.getByRole('button', { name: 'Confirm delivery arrived' }).click();
  await page.waitForTimeout(2200);

  // Step 5: Buyer confirms receipt & releases payout
  await page.getByRole('button', { name: 'Switch role' }).click();
  await page.waitForTimeout(1000);

  await page.getByRole('button', { name: /^Buyer\b/ }).click();
  await page.waitForTimeout(1600);

  await page
    .getByRole('button', {
      name: /Confirm receipt & pay cooperative|Release payment to cooperative/i,
    })
    .click();
  await page.waitForTimeout(2200);

  // Details drawer + Devnet audit
  const detailsSummary = page.locator('details > summary').first();
  await detailsSummary.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  await detailsSummary.click();
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.scrollBy({ top: 480, behavior: 'smooth' }));
  await page.waitForTimeout(2400);

  await page.screencast.hideActions();

  // Closing Pitch Slide with new animated logo
  const slideOutro = await page.screencast.showOverlay(`
    ${animStyleTag}
    <div style="${baseStyle}">
      <div style="display:flex; align-items:center; gap:14px; animation: hrLogoPulse 0.5s cubic-bezier(0.16,1,0.3,1) both;">
        ${logoImg(42)}
        <span style="font-size:22px; font-weight:700; color:#f8fafc;">HarvestRail</span>
      </div>

      <div style="max-width:900px; animation: hrCardPop 0.5s 0.08s cubic-bezier(0.16,1,0.3,1) both;">
        <p style="font-size:15px; font-weight:600; color:#34d399; text-transform:uppercase; letter-spacing:0.12em; margin:0 0 18px 0;">Live on Solana Devnet</p>
        <h2 style="font-size:52px; font-weight:800; line-height:1.1; letter-spacing:-0.03em; margin:0 0 24px 0; color:#ffffff;">
          Programmable trust from harvest to payout.
        </h2>
        <div style="display:inline-block; background:#0f172a; border:1px solid #1e293b; border-radius:12px; padding:16px 22px;">
          <p style="font-size:13px; color:#94a3b8; margin:0 0 6px 0;">Deployed Anchor Program ID (Devnet)</p>
          <code style="font-size:18px; color:#34d399; font-family:'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;">9z6trZSUyzUecKa4NuCBBjhNR89o2dZQsCjQzZc38rbW</code>
        </div>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; border-top:1px solid #1e293b; padding-top:24px; color:#94a3b8; font-size:14px;">
        <span>harvest-rail.vercel.app</span>
        <span>Thank you</span>
      </div>
    </div>
  `);
  await page.waitForTimeout(4800);
  await slideOutro.dispose();

  await page.screencast.stop();
}
