// main.js — Senja Air glue: the render loop, campaign panels, sortie
// lifecycle (briefing, flight, debrief) and the attract-mode autopilot
// that keeps the archipelago alive behind the route board.

import {
  ROUTES, UPGRADES, SEASONS, loadCampaign, saveCampaign,
  routeUnlocked, upgradeCost, buyUpgrade, settleSortie,
} from './campaign.js';
import { createFlight, stepFlight, ringGuidance } from './physics.js';
import { makeProjector, drawSky, drawGround, drawRings, drawRunway, drawWeather } from './world.js';
import { drawAircraft } from './aircraft.js';
import { drawHud } from './hud.js';
import { createInput } from './input.js';
import { ensureAudio, updateAudio, ringChime, thud, toggleMute } from './audio.js';

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const panel = document.getElementById('panel');
const banner = document.getElementById('banner');
const btnFly = document.getElementById('btn-fly');
const btnPause = document.getElementById('btn-pause');
const input = createInput(canvas);

const campaign = loadCampaign();
let selected = ROUTES.find((r) => routeUnlocked(campaign, r)) || ROUTES[0];
let tab = 'routes';
let flight = createFlight(selected, campaign.upgrades);
let mode = 'attract'; // attract | sortie | debrief
let paused = false;
let camera = 'chase';
let settled = false;
let lastRingsHit = 0;
let clock = 0;

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);

function setupShot(kind) {
  // Deterministic showcase states so screenshots show the real game at
  // its best: dawn rings, the route map, a dusk final, the hangar.
  campaign.credits = 1480;
  campaign.reputation = 11;
  campaign.sorties = 14;
  campaign.grades = {
    laras: { letter: 'S', score: 0.94, stars: 3 },
    sawah: { letter: 'A', score: 0.84, stars: 2 },
    karang: { letter: 'A', score: 0.81, stars: 2 },
    hujan: { letter: 'B', score: 0.71, stars: 2 },
    emas: { letter: 'B', score: 0.66, stars: 2 },
  };
  campaign.upgrades = { engine: 2, wings: 2, tank: 1, avionics: 2, hull: 1 };
  mode = 'shot';
  if (kind === 'map') {
    selected = ROUTES[5];
    tab = 'routes';
    flight = createFlight(selected, campaign.upgrades);
    Object.assign(flight, { distance: 21, altitude: 2100, speed: 124, bank: 14, pitch: 3, throttle: 0.72, ringsHit: 4 });
    flight.rings.forEach((r, i) => { if (i < 4) r.hit = true; });
  } else if (kind === 'landing') {
    selected = ROUTES[5];
    flight = createFlight(selected, campaign.upgrades);
    Object.assign(flight, {
      distance: selected.nm - 1.55, altitude: 265, speed: 82, bank: -5,
      pitch: -3, throttle: 0.34, flaps: true, lateral: 36, ringsHit: 7,
      fuel: flight.fuelStart * 0.42, sink: -620,
    });
    flight.rings.forEach((r, i) => { r.hit = i !== 5; });
    showBanner('KOTA SENJA — FINAL APPROACH', 'Lanterns aboard · wind 5 kt · strip in sight');
  } else if (kind === 'hangar') {
    selected = ROUTES[4];
    tab = 'hangar';
    flight = createFlight(selected, campaign.upgrades);
    Object.assign(flight, { distance: 16, altitude: 2600, speed: 131, bank: -17, pitch: 5, throttle: 0.8, ringsHit: 3 });
    flight.rings.forEach((r, i) => { if (i < 3) r.hit = true; });
  } else {
    selected = ROUTES[0];
    flight = createFlight(selected, campaign.upgrades);
    Object.assign(flight, {
      distance: 3.9, altitude: 1060, speed: 104, bank: 19, pitch: 4,
      throttle: 0.68, lateral: 130, ringsHit: 1, fuel: flight.fuelStart * 0.78,
    });
    flight.rings[0].hit = true;
    showBanner('PORT LARAS → BATU KELING', 'Mail sacks aboard · dawn calm · ring 2 ahead');
  }
  syncTabs();
  renderPanel();
  renderHeader();
}

function showBanner(title, sub) {
  banner.innerHTML = `${title}<small>${sub || ''}</small>`;
  banner.style.display = 'block';
  clearTimeout(showBanner._t);
  if (mode !== 'shot') {
    showBanner._t = setTimeout(() => { banner.style.display = 'none'; }, 4200);
  }
}

function renderHeader() {
  document.getElementById('h-credits').textContent = campaign.credits;
  document.getElementById('h-rep').textContent = `★ ${campaign.reputation}`;
  document.getElementById('h-season').textContent = SEASONS[campaign.season];
  document.getElementById('h-sorties').textContent = campaign.sorties;
}

function syncTabs() {
  for (const b of document.querySelectorAll('nav.tabs button')) {
    b.classList.toggle('on', b.dataset.tab === tab);
  }
}

for (const b of document.querySelectorAll('nav.tabs button')) {
  b.addEventListener('click', () => { tab = b.dataset.tab; syncTabs(); renderPanel(); });
}

function renderPanel() {
  renderHeader();
  if (tab === 'routes') renderRoutes();
  else if (tab === 'hangar') renderHangar();
  else renderLog();
}

function renderRoutes() {
  const rows = ROUTES.map((route) => {
    const open = routeUnlocked(campaign, route);
    const grade = campaign.grades[route.id];
    return `<div class="route ${route === selected ? 'sel' : ''} ${open ? '' : 'lock'}" data-route="${route.id}">
      <div class="nm"><span>${route.from} → ${route.to}</span>
      ${grade ? `<span class="grade ${grade.letter}">${grade.letter}</span>` : ''}</div>
      <div class="meta">${route.nm} nm · ${route.rings} rings · ${route.weather} · wind ${route.wind} kt
      · pays ~${route.pay} · cargo: ${route.cargo}${open ? '' : ` · needs ★${route.unlock}`}</div>
    </div>`;
  }).join('');
  panel.innerHTML = `<h2>Route board — ${SEASONS[campaign.season]} season</h2>
    <p>Eight island hops, one amphibian, every credit earned in the air.
    Rings pay, fuel costs, and the landing grade decides the rest.</p>
    ${rows}
    <h2>Briefing: ${selected.to}</h2>
    <p>${selected.note}</p>
    <p>Best grade so far: <b>${campaign.grades[selected.id]?.letter || '—'}</b>.
    Thread rings for +12 each, land slow and centred for an S.</p>`;
  for (const el of panel.querySelectorAll('.route')) {
    el.addEventListener('click', () => {
      const route = ROUTES.find((r) => r.id === el.dataset.route);
      if (!route || !routeUnlocked(campaign, route)) return;
      selected = route;
      if (mode === 'attract') flight = createFlight(selected, campaign.upgrades);
      renderPanel();
    });
  }
}

function renderHangar() {
  const rows = UPGRADES.map((upg) => {
    const lvl = campaign.upgrades[upg.id];
    const cost = upgradeCost(campaign, upg);
    const pips = '●'.repeat(lvl) + '○'.repeat(upg.max - lvl);
    return `<div class="upg">
      <div class="nm"><span>${upg.name}</span><span class="pips">${pips}</span></div>
      <div class="meta">${upg.blurb}</div>
      ${cost === null
        ? '<button class="ghost" disabled>Maxed out</button>'
        : `<button class="act" data-buy="${upg.id}" ${campaign.credits < cost ? 'disabled' : ''}>Fit level ${lvl + 1} — ${cost} cr</button>`}
    </div>`;
  }).join('');
  panel.innerHTML = `<h2>Hangar — Kutilang-9</h2>
    <p>Credits in hand: <b>${campaign.credits}</b>. Every fitting is permanent
    and shows up in how she flies: climb, stall, range, guidance, forgiveness.</p>
    ${rows}
    <p>Fuel and repairs are settled from each sortie's payout, so a clean
    landing is also a cheaper one.</p>`;
  for (const el of panel.querySelectorAll('[data-buy]')) {
    el.addEventListener('click', () => {
      const upg = UPGRADES.find((u) => u.id === el.dataset.buy);
      if (buyUpgrade(campaign, upg)) {
        saveCampaign(campaign);
        if (mode === 'attract') flight = createFlight(selected, campaign.upgrades);
        renderPanel();
      }
    });
  }
}

function renderLog() {
  const entries = campaign.log.slice(0, 18)
    .map((line) => `<div class="log">${line}</div>`).join('');
  const done = Object.keys(campaign.grades).length;
  panel.innerHTML = `<h2>Pilot log</h2>
    <p>${campaign.sorties} sorties flown · ${done} of ${ROUTES.length} routes graded ·
    reputation ★${campaign.reputation}. Reach ★16 and grade Fajar Baru to finish the campaign.</p>
    ${entries}`;
}

function startSortie() {
  ensureAudio();
  flight = createFlight(selected, campaign.upgrades);
  mode = 'sortie';
  settled = false;
  lastRingsHit = 0;
  paused = false;
  btnFly.textContent = 'Abort sortie';
  showBanner(`${selected.from.toUpperCase()} → ${selected.to.toUpperCase()}`,
    `${selected.cargo} aboard · ${selected.weather} · ${selected.rings} rings · pays ~${selected.pay}`);
}

function finishSortie() {
  if (settled) return;
  settled = true;
  mode = 'debrief';
  btnFly.textContent = 'Take off again';
  thud(flight.phase === 'crashed');
  if (flight.phase === 'landed') {
    const g = settleSortie(campaign, selected, {
      ringsHit: flight.ringsHit, touchdownSink: flight.touchdownSink,
      touchdownOffset: flight.touchdownOffset,
      fuelLeft: flight.fuel, fuelStart: flight.fuelStart,
    });
    showBanner(`GRADE ${g.letter} — PAID ${g.payout} CREDITS`,
      `${flight.ringsHit}/${selected.rings} rings · touchdown ${Math.round(flight.touchdownSink)} fpm`);
    campaign.log.unshift(`Debrief ${selected.to}: grade ${g.letter}, score ${Math.round(g.score * 100)}%.`);
  } else {
    const repair = flight.phase === 'crashed' ? 180 : 90;
    campaign.credits = Math.max(0, campaign.credits - repair);
    campaign.sorties += 1;
    campaign.log.unshift(`${selected.from} to ${selected.to}: ${flight.phase}. Repairs ${repair} credits.`);
    saveCampaign(campaign);
    showBanner(flight.phase === 'crashed' ? 'CRASHED' : 'DITCHED',
      `Repairs ${repair} credits · the cargo did not make it`);
  }
  renderPanel();
}

btnFly.addEventListener('click', () => {
  if (mode === 'sortie') {
    mode = 'attract';
    flight = createFlight(selected, campaign.upgrades);
    btnFly.textContent = 'Take off';
    banner.style.display = 'none';
  } else {
    startSortie();
  }
});
btnPause.addEventListener('click', () => {
  paused = !paused;
  btnPause.textContent = paused ? 'Resume' : 'Pause';
});
window.addEventListener('pointerdown', ensureAudio, { once: true });
window.addEventListener('keydown', ensureAudio, { once: true });

function autopilotInput() {
  const g = ringGuidance(flight);
  const targetAlt = g ? g.ring.altitude : 900;
  const targetLat = g ? g.ring.lateral : 0;
  return {
    pitch: Math.max(-0.7, Math.min(0.7, (targetAlt - flight.altitude) / 700)),
    roll: Math.max(-0.8, Math.min(0.8, (targetLat - flight.lateral) / 500)),
    throttle: flight.speed < 102 ? 0.7 : flight.speed > 122 ? -0.7 : 0,
    flaps: false,
  };
}

function drawCampaignMap(w, h) {
  // Archipelago chart over the flight view for the route-board shot.
  ctx.fillStyle = 'rgba(16,26,38,0.88)';
  ctx.strokeStyle = 'rgba(224,164,88,0.8)';
  ctx.lineWidth = 2;
  const x = w * 0.07, y = h * 0.10, mw = w * 0.62, mh = h * 0.72;
  ctx.beginPath();
  ctx.roundRect(x, y, mw, mh, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f4ead8';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA AIR ROUTE CHART', x + 24, y + 40);
  ctx.fillStyle = '#c9b896';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`${SEASONS[campaign.season]} season · reputation ★${campaign.reputation} · ${campaign.sorties} sorties`, x + 24, y + 64);
  const stops = [
    [0.10, 0.78], [0.24, 0.60], [0.36, 0.72], [0.47, 0.50], [0.58, 0.62],
    [0.68, 0.40], [0.80, 0.52], [0.88, 0.30], [0.94, 0.16],
  ];
  const names = ['Port Laras', ...ROUTES.map((r) => r.to)];
  // Islands.
  stops.forEach(([fx, fy], i) => {
    const px = x + fx * mw;
    const py = y + fy * mh;
    ctx.fillStyle = i % 2 ? '#4e7a4a' : '#5d8a4c';
    ctx.beginPath();
    ctx.ellipse(px, py, 44 - i * 1.5, 20, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.ellipse(px, py, 30 - i, 12, 0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  // Route legs with grades.
  for (let i = 0; i < ROUTES.length; i++) {
    const [ax, ay] = stops[i];
    const [bx, by] = stops[i + 1];
    const open = routeUnlocked(campaign, ROUTES[i]);
    ctx.strokeStyle = ROUTES[i] === selected ? '#ffd76a' : open ? 'rgba(57,194,176,0.9)' : 'rgba(150,140,120,0.45)';
    ctx.lineWidth = ROUTES[i] === selected ? 4 : 2.4;
    ctx.setLineDash(open ? [] : [7, 7]);
    ctx.beginPath();
    ctx.moveTo(x + ax * mw, y + ay * mh);
    ctx.quadraticCurveTo(x + (ax + bx) / 2 * mw, y + Math.min(ay, by) * mh - 34,
      x + bx * mw, y + by * mh);
    ctx.stroke();
    ctx.setLineDash([]);
    const grade = campaign.grades[ROUTES[i].id];
    if (grade) {
      ctx.fillStyle = '#ffd76a';
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(grade.letter, x + (ax + bx) / 2 * mw, y + Math.min(ay, by) * mh - 40);
    }
  }
  stops.forEach(([fx, fy], i) => {
    const px = x + fx * mw;
    const py = y + fy * mh;
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(names[i], px, py + 38);
  });
}

function resize() {
  const stage = document.getElementById('stage');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(stage.clientWidth * dpr);
  canvas.height = Math.round(stage.clientHeight * dpr);
}
window.addEventListener('resize', resize);
resize();
renderPanel();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;

  if (input.pressed('KeyC')) camera = camera === 'chase' ? 'cockpit' : 'chase';
  if (input.pressed('KeyM')) toggleMute();
  if (input.pressed('KeyP')) btnPause.click();

  if (!paused && mode !== 'shot') {
    if (mode === 'attract') {
      stepFlight(flight, autopilotInput(), dt);
      if (flight.phase !== 'flying' || flight.distance > selected.nm - 3) {
        flight = createFlight(selected, campaign.upgrades);
      }
    } else if (mode === 'sortie') {
      stepFlight(flight, input.read(), dt);
      if (flight.ringsHit > lastRingsHit) {
        lastRingsHit = flight.ringsHit;
        ringChime();
      }
      if (flight.phase !== 'flying') finishSortie();
    }
    updateAudio(flight);
  }
  if (mode === 'shot') flight.time += dt;

  const w = canvas.width;
  const h = canvas.height;
  const proj = makeProjector(w, h, flight);
  ctx.save();
  // The whole world rolls against the bank; the aeroplane rolls with it less.
  ctx.translate(w / 2, h * 0.52);
  ctx.rotate(-flight.bank * Math.PI / 180 * 0.55);
  ctx.translate(-w / 2, -h * 0.52);
  drawSky(ctx, w, h, flight, proj);
  drawGround(ctx, w, h, flight, proj);
  drawRunway(ctx, w, h, flight, proj);
  drawRings(ctx, w, h, flight, proj, clock);
  ctx.restore();

  drawAircraft(ctx, w, h, flight, clock, camera);
  drawWeather(ctx, w, h, flight, clock);
  drawHud(ctx, w, h, flight, campaign);
  if (shot === 'map') drawCampaignMap(w, h);
}
requestAnimationFrame(frame);
