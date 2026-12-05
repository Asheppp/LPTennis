/**
 * Membuat public/og.png (1200×630) untuk Open Graph & Twitter dari logo dan warna DESIGN.md.
 * Tanpa foto pihak lain: lapangan dan papan jadwal digambar dengan HTML/CSS.
 *
 * Pemakaian: node scripts/generate-og.mjs
 * Butuh Playwright (devDependency) dan Microsoft Edge atau Chrome terpasang. Font diambil
 * dari Google Fonts saat render.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const logo = readFileSync(resolve('public/lp-logo.png')).toString('base64');

// Papan jadwal mini: k = kosong, t = terisi, p = prime time kosong
const rows = ['kktkpp', 'tkkkpt', 'kktkkp'];
const cell = (c) => `<span class="cell ${c}">${c === 't' ? '' : c === 'p' ? 'Rp' : ''}</span>`;
const board = rows.map((r) => `<div class="row">${[...r].map(cell).join('')}</div>`).join('');

const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@700;800&family=Inter:wght@500;600&family=Kanit:ital,wght@1,500&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #0B2545; color: #fff;
    font-family: Inter, sans-serif; position: relative; }
  .court { position: absolute; right: -60px; top: 50%; width: 560px; height: 760px;
    transform: translateY(-50%) rotate(-8deg); background: #13315C; border: 4px solid rgba(255,255,255,.22);
    border-radius: 6px; }
  .court::before { content: ''; position: absolute; left: 60px; right: 60px; top: 0; bottom: 0;
    border-left: 3px solid rgba(255,255,255,.16); border-right: 3px solid rgba(255,255,255,.16); }
  .court .net { position: absolute; left: -10px; right: -10px; top: 50%; height: 6px; background: rgba(255,255,255,.3); }
  .court .svc { position: absolute; left: 60px; right: 60px; top: 25%; bottom: 25%;
    border-top: 3px solid rgba(255,255,255,.16); border-bottom: 3px solid rgba(255,255,255,.16); }
  .court .mid { position: absolute; left: 50%; top: 25%; bottom: 25%; border-left: 3px solid rgba(255,255,255,.16); }
  .content { position: absolute; left: 80px; top: 72px; width: 640px; }
  .brand { display: flex; align-items: center; gap: 22px; }
  .box { width: 96px; height: 96px; border-radius: 24px; background: #F4F7FB; display: grid; place-items: center; }
  .box img { width: 80px; height: 80px; object-fit: contain; }
  .lp { font-family: 'Plus Jakarta Sans'; font-weight: 800; font-size: 64px; letter-spacing: -2px; line-height: 1; }
  .tennis { font-family: Kanit; font-style: italic; font-weight: 500; font-size: 58px; color: #8FD0FF; line-height: 1; margin-left: 6px; }
  h1 { font-family: 'Plus Jakarta Sans'; font-weight: 800; font-size: 58px; line-height: 1.08; letter-spacing: -1.5px; margin-top: 64px; }
  h1 span { color: #8FD0FF; }
  p { font-size: 26px; line-height: 1.4; color: #C3D3E8; margin-top: 22px; font-weight: 500; }
  .pill { position: absolute; left: 80px; bottom: 56px; display: inline-flex; align-items: center; gap: 10px;
    border: 2px solid #24497A; border-radius: 999px; padding: 10px 20px; font-size: 20px; font-weight: 600; color: #C3D3E8; }
  .pill i { width: 10px; height: 10px; border-radius: 50%; background: #8FD0FF; }
  .board { position: absolute; right: 70px; bottom: 60px; background: rgba(11,37,69,.92); border: 2px solid #24497A;
    border-radius: 18px; padding: 20px 22px; }
  .board .title { font-size: 17px; font-weight: 600; color: #C3D3E8; margin-bottom: 14px; }
  .row { display: flex; gap: 10px; margin-top: 10px; }
  .cell { width: 52px; height: 38px; border-radius: 9px; display: grid; place-items: center; font-size: 13px; font-weight: 600; }
  .cell.k { background: #8FD0FF; }
  .cell.p { background: #F3E9C8; color: #0B2545; }
  .cell.t { background: #24497A; }
</style></head>
<body>
  <div class="court"><div class="svc"></div><div class="mid"></div><div class="net"></div></div>
  <div class="content">
    <div class="brand">
      <div class="box"><img src="data:image/png;base64,${logo}" alt=""></div>
      <div><span class="lp">LP</span><span class="tennis">Tennis</span></div>
    </div>
    <h1>Booking lapangan tenis<br>di <span>Semarang</span></h1>
    <p>Cari venue, bandingkan jadwal kosong,<br>dan pesan tanpa chat admin.</p>
  </div>
  <div class="pill"><i></i>Prototipe · data contoh</div>
  <div class="board"><div class="title">Jadwal kosong malam ini</div>${board}</div>
</body></html>`;

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png', type: 'png' });
await browser.close();
console.log('public/og.png dibuat (1200×630).');
