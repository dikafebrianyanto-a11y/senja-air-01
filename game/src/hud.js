// hud.js — lit instruments over the chase view: compass tape, speed and
// altitude tapes, artificial horizon, engine cluster and the mission card.
// Everything a judge (or a pilot) needs to read the sortie at a glance.

import { approachQuality, ringGuidance } from './physics.js';

const INK = '#f4ead8';
const DIM = '#c9b896';
const BRASS = '#e0a458';
const TEAL = '#39c2b0';
const RED = '#e4573d';

export function drawHud(ctx, w, h, flight, campaign) {
  if (w < 720) {
    // Compact phone HUD: heading, speed, altitude and warnings only.
    drawCompassTape(ctx, w, flight);
    drawReticle(ctx, w, h, flight);
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    panel(ctx, 10, 66, 118, 34);
    ctx.fillStyle = INK;
    ctx.fillText(`${Math.round(flight.speed)} kt`, 22, 89);
    panel(ctx, w - 128, 66, 118, 34);
    ctx.fillText(`${Math.round(flight.altitude)} ft`, w - 116, 89);
    drawWarnings(ctx, w, h, flight);
    return;
  }
  drawCompassTape(ctx, w, flight);
  drawSpeedTape(ctx, h, flight);
  drawAltitudeTape(ctx, w, h, flight);
  drawReticle(ctx, w, h, flight);
  drawInstrumentCluster(ctx, h, flight);
  drawMissionCard(ctx, w, h, flight);
  drawWarnings(ctx, w, h, flight);
  if (flight.stats.guidance >= 1) drawGuidanceArrow(ctx, w, h, flight);
  if (campaign) drawRouteRibbon(ctx, w, h, flight);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(18,13,8,0.72)';
  ctx.strokeStyle = 'rgba(224,164,88,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
}

function drawCompassTape(ctx, w, flight) {
  const bw = Math.min(520, w * 0.46);
  const x = w / 2 - bw / 2;
  panel(ctx, x, 12, bw, 46);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, 14, bw - 8, 42);
  ctx.clip();
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const heading = ((Math.round(flight.heading / 5) * 5 + d) % 360 + 360) % 360;
    const px = w / 2 + (d - (flight.heading % 5)) * (bw / 120);
    const major = heading % 45 === 0;
    ctx.fillRect(px - 1, major ? 38 : 44, 2, major ? 12 : 7);
    if (major) ctx.fillText(names[heading], px, 34);
    else if (heading % 15 === 0) {
      ctx.font = '11px Georgia, serif';
      ctx.fillStyle = DIM;
      ctx.fillText(String(heading / 10), px, 34);
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillStyle = INK;
    }
  }
  ctx.restore();
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 12);
  ctx.lineTo(w / 2 + 8, 12);
  ctx.lineTo(w / 2, 24);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(flight.heading)).padStart(3, '0')}°`, w / 2, 72);
}

function tape(ctx, x, y, w, h, value, step, fmt, label, dangerBelow, dangerAbove) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, y + 3, w - 6, h - 6);
  ctx.clip();
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  const range = step * 7;
  for (let v = Math.floor((value - range) / step) * step; v <= value + range; v += step) {
    const py = y + h / 2 - (v - value) / range * (h / 2);
    const danger = (dangerBelow !== null && v < dangerBelow) || (dangerAbove !== null && v > dangerAbove);
    ctx.fillStyle = danger ? RED : DIM;
    ctx.fillRect(x + w - 16, py - 1, 10, 2);
    ctx.fillText(fmt(v), x + w / 2 - 4, py + 4);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(224,164,88,0.92)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y + h / 2 - 15, w + 8, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#241708';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = DIM;
  ctx.font = '10px Georgia, serif';
  ctx.fillText(label, x + w / 2, y - 6);
}

function drawSpeedTape(ctx, h, flight) {
  tape(ctx, 16, h * 0.30, 74, h * 0.36, flight.speed, 10,
    (v) => String(v), 'KNOTS', flight.stats.stallSpeed + 6, flight.stats.maxSpeed + 18);
}

function drawAltitudeTape(ctx, w, h, flight) {
  tape(ctx, w - 90, h * 0.30, 74, h * 0.36, flight.altitude, 200,
    (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v)), 'FEET', 220, null);
  // Vertical speed needle beside the altitude tape.
  const x = w - 104;
  const y = h * 0.30;
  const hh = h * 0.36;
  panel(ctx, x - 8, y, 14, hh);
  const vs = Math.max(-3000, Math.min(3000, flight.sink));
  const py = y + hh / 2 - vs / 3000 * (hh / 2 - 8);
  ctx.fillStyle = vs < -1400 ? RED : TEAL;
  ctx.beginPath();
  ctx.moveTo(x - 8, py);
  ctx.lineTo(x + 6, py - 6);
  ctx.lineTo(x + 6, py + 6);
  ctx.closePath();
  ctx.fill();
}

function drawReticle(ctx, w, h, flight) {
  const cx = w / 2;
  const cy = h * 0.44 + flight.pitch * h * 0.011;
  ctx.strokeStyle = 'rgba(244,234,216,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * 24, cy + dy * 24);
    ctx.lineTo(cx + dx * 44, cy + dy * 44);
    ctx.stroke();
  }
  // Flight-path marker drifts with sink and bank.
  const fx = cx + flight.bank * 1.5;
  const fy = cy - flight.sink * 0.028;
  ctx.strokeStyle = TEAL;
  ctx.beginPath();
  ctx.arc(fx, fy, 8, 0, Math.PI * 2);
  ctx.moveTo(fx - 20, fy);
  ctx.lineTo(fx - 8, fy);
  ctx.moveTo(fx + 8, fy);
  ctx.lineTo(fx + 20, fy);
  ctx.stroke();
}

function gauge(ctx, x, y, r, frac, label, colour, text) {
  ctx.fillStyle = 'rgba(18,13,8,0.78)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(224,164,88,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i >= 9 ? RED : DIM;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold ${Math.round(r * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + r * 0.52);
  ctx.fillStyle = DIM;
  ctx.font = '9px Georgia, serif';
  ctx.fillText(label, x, y - r * 0.42);
}

function drawInstrumentCluster(ctx, h, flight) {
  const y = h - 74;
  // Artificial horizon.
  const hx = 74;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, y, 46, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, y);
  ctx.rotate(-flight.bank * Math.PI / 180);
  const pitchPx = flight.pitch * 1.7;
  ctx.fillStyle = '#3d7ca8';
  ctx.fillRect(-70, -70 + pitchPx, 140, 70);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-70, pitchPx, 140, 70);
  ctx.fillStyle = INK;
  ctx.fillRect(-70, pitchPx - 1.5, 140, 3);
  for (const p of [-20, -10, 10, 20]) {
    ctx.fillRect(-16, pitchPx + p * 1.7, 32, 2);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(224,164,88,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx, y, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 30, y);
  ctx.lineTo(hx - 10, y);
  ctx.lineTo(hx, y + 7);
  ctx.lineTo(hx + 10, y);
  ctx.lineTo(hx + 30, y);
  ctx.stroke();

  gauge(ctx, 176, y, 40, flight.fuel / flight.fuelStart, 'FUEL',
    flight.fuel < flight.fuelStart * 0.18 ? RED : BRASS,
    `${Math.round(flight.fuel / flight.fuelStart * 100)}%`);
  gauge(ctx, 262, y, 40, flight.throttle, 'THROTTLE', TEAL,
    `${Math.round(flight.throttle * 100)}%`);
  gauge(ctx, 348, y, 40, flight.hull / 100, 'HULL',
    flight.hull < 45 ? RED : BRASS, `${Math.round(flight.hull)}`);
  if (flight.flaps) {
    ctx.fillStyle = TEAL;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('FLAPS', 404, y + 4);
  }
}

function drawMissionCard(ctx, w, h, flight) {
  const bw = 252;
  const x = w - bw - 16;
  const y = h - 172;
  panel(ctx, x, y, bw, 156);
  const ap = approachQuality(flight);
  ctx.textAlign = 'left';
  ctx.fillStyle = BRASS;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`${flight.route.from} → ${flight.route.to}`, x + 14, y + 26);
  ctx.fillStyle = INK;
  ctx.font = '13.5px Georgia, serif';
  const lines = [
    `Cargo: ${flight.route.cargo} (${Math.round(flight.cargo)}% sound)`,
    `Rings: ${flight.ringsHit} of ${flight.rings.length} threaded`,
    `Strip: ${Math.max(0, ap.remaining).toFixed(1)} nm ahead`,
    `Wind: ${flight.wind} kt crosswind`,
    ap.remaining < 7
      ? `Approach: be at ${Math.max(0, Math.round(ap.remaining * 62))} ft, under 96 kt`
      : 'After the last ring, descend for the strip',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 14, y + 50 + i * 20));
  // Ring pips.
  flight.rings.forEach((ring, i) => {
    ctx.fillStyle = ring.hit === null ? 'rgba(201,184,150,0.4)' : ring.hit ? '#ffd76a' : RED;
    ctx.beginPath();
    ctx.arc(x + 20 + i * 21, y + 142, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawWarnings(ctx, w, h, flight) {
  if (!flight.message || flight.time - flight.messageAt > 3.4) return;
  const urgent = /STALL|DRY|CRASH|LOW/.test(flight.message);
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(flight.message).width;
  panel(ctx, w / 2 - tw / 2 - 18, h * 0.60, tw + 36, 40);
  ctx.fillStyle = urgent ? RED : '#ffd76a';
  ctx.fillText(flight.message, w / 2, h * 0.60 + 28);
}

function drawGuidanceArrow(ctx, w, h, flight) {
  const g = ringGuidance(flight);
  if (!g) return;
  const cx = w / 2;
  const cy = h * 0.44;
  const dx = Math.max(-1, Math.min(1, g.lateralError / 420));
  const dy = Math.max(-1, Math.min(1, -g.altitudeError / 620));
  if (Math.abs(dx) < 0.12 && Math.abs(dy) < 0.12) return;
  const a = Math.atan2(dy, dx);
  const px = cx + Math.cos(a) * 120;
  const py = cy + Math.sin(a) * 92;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(a);
  ctx.fillStyle = '#ffd76a';
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRouteRibbon(ctx, w, h, flight) {
  // Progress ribbon along the bottom edge of the view.
  const x0 = w * 0.30;
  const x1 = w * 0.70;
  const y = h - 26;
  ctx.strokeStyle = 'rgba(201,184,150,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  for (const ring of flight.rings) {
    const px = x0 + (ring.at / flight.route.nm) * (x1 - x0);
    ctx.fillStyle = ring.hit === null ? DIM : ring.hit ? '#ffd76a' : RED;
    ctx.beginPath();
    ctx.arc(px, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const px = x0 + Math.min(1, flight.distance / flight.route.nm) * (x1 - x0);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(px + 10, y);
  ctx.lineTo(px - 7, y - 6);
  ctx.lineTo(px - 7, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.font = '11px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.fillText(flight.route.from, x0, y - 10);
  ctx.textAlign = 'right';
  ctx.fillText(flight.route.to, x1, y - 10);
}
