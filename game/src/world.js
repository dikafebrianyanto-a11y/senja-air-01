// world.js — painting the archipelago: sky, sea, terraces, towns, the
// destination strip and the guidance rings, all projected from the
// aeroplane's own position so the world moves the way flight feels.

export const SKIES = {
  dawn:    { top: '#2e3a63', mid: '#b85c6e', low: '#f2a65e', sun: '#ffd9a0', sea: '#2c5a72', land: '#4a6b46' },
  morning: { top: '#5f9fd6', mid: '#a8cfe8', low: '#e8f0e2', sun: '#fff3c8', sea: '#2e7d96', land: '#5d8a4c' },
  day:     { top: '#2f7fc4', mid: '#7db9e2', low: '#d9edf2', sun: '#ffffff', sea: '#1f7f9e', land: '#4e8a48' },
  dusk:    { top: '#33305e', mid: '#9c4a63', low: '#f08a4b', sun: '#ffb37a', sea: '#274b66', land: '#3f5c40' },
  storm:   { top: '#2c343c', mid: '#4d5a63', low: '#7d8a8c', sun: '#c8cfc9', sea: '#22444e', land: '#3a5440' },
};

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function makeProjector(w, h, flight) {
  const horizon = h * 0.44 + flight.pitch * h * 0.011;
  const cx = w / 2;
  return {
    horizon, cx,
    // ahead: nm in front; lateral/altitude in feet (absolute).
    point(ahead, lateral, altitude) {
      const d = Math.max(0.04, ahead);
      const scale = 2.7 / (d * 2.6 + 0.55);
      return {
        x: cx + (lateral - flight.lateral) * scale * 0.62,
        y: horizon + (flight.altitude - altitude) * scale * 0.30,
        scale,
      };
    },
  };
}

export function drawSky(ctx, w, h, flight, proj) {
  const sky = SKIES[flight.route.sky] || SKIES.day;
  const g = ctx.createLinearGradient(0, 0, 0, proj.horizon * 1.25);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.62, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.3, -h * 0.3, w * 1.6, proj.horizon + h * 0.3);

  // Sun low over the water, drifting with heading.
  const sunX = proj.cx + (84 - flight.heading) * 6 - flight.lateral * 0.02;
  const sunY = proj.horizon - h * (flight.route.sky === 'day' ? 0.30 : 0.13);
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.34);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(0.18, sky.sun + '88');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - h * 0.34, sunY - h * 0.34, h * 0.68, h * 0.68);
  ctx.beginPath();
  ctx.arc(sunX, sunY, h * 0.032, 0, Math.PI * 2);
  ctx.fillStyle = sky.sun;
  ctx.fill();

  drawClouds(ctx, w, h, flight, proj, sky);
  drawRidge(ctx, w, h, flight, proj, 0.55, 'rgba(46,58,84,0.55)');
  drawRidge(ctx, w, h, flight, proj, 1.0, 'rgba(34,52,52,0.85)');
}

function drawClouds(ctx, w, h, flight, proj, sky) {
  const storm = flight.route.sky === 'storm';
  for (let i = 0; i < 26; i++) {
    const seed = i * 17.3;
    const ahead = ((hash(seed) * 9 - flight.distance * 0.55) % 9 + 9) % 9 + 0.4;
    const lat = (hash(seed + 1) - 0.5) * 5200;
    const alt = 1500 + hash(seed + 2) * 2200;
    const p = proj.point(ahead, lat, alt);
    const r = Math.min(185, (90 + hash(seed + 3) * 170) * p.scale);
    if (p.x < -r * 2 || p.x > w + r * 2 || p.y > proj.horizon) continue;
    ctx.fillStyle = storm ? 'rgba(52,60,66,0.88)' : 'rgba(255,246,235,0.82)';
    for (const [dx, dy, s] of [[0, 0, 1], [-0.8, 0.16, 0.66], [0.85, 0.14, 0.72], [0.2, -0.3, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + dx * r, p.y + dy * r * 0.5, r * s, r * 0.34 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = sky.low + '55';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + r * 0.22, r * 0.95, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRidge(ctx, w, h, flight, proj, depth, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, proj.horizon + 2);
  const shift = flight.distance * 30 * depth + flight.lateral * 0.05 * depth;
  for (let x = -w * 0.3; x <= w * 1.3; x += 26) {
    const n = hash(Math.floor((x + shift) / 130) + depth * 91);
    const n2 = hash(Math.floor((x + shift) / 47) + depth * 57);
    const peak = (n * 0.75 + n2 * 0.25) * h * 0.16 * depth;
    ctx.lineTo(x, proj.horizon - peak);
  }
  ctx.lineTo(w * 1.3, proj.horizon + 2);
  ctx.closePath();
  ctx.fill();
}

export function drawGround(ctx, w, h, flight, proj) {
  const sky = SKIES[flight.route.sky] || SKIES.day;
  const g = ctx.createLinearGradient(0, proj.horizon, 0, h * 1.3);
  g.addColorStop(0, sky.sea);
  g.addColorStop(0.35, shade(sky.sea, -18));
  g.addColorStop(1, shade(sky.land, -34));
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.3, proj.horizon, w * 1.6, h * 1.3);

  drawIslandsAndFields(ctx, w, h, flight, proj, sky);
  drawSeaSparkle(ctx, w, h, flight, proj);
  drawTownLights(ctx, w, h, flight, proj);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${gg},${b})`;
}

function drawIslandsAndFields(ctx, w, h, flight, proj, sky) {
  // Patches of land, paddies and reef laid out in route space; each cell
  // is a projected quad so the ground streams past convincingly.
  const cellNm = 0.55;
  const startRow = Math.floor(flight.distance / cellNm);
  for (let row = startRow + 14; row >= startRow; row--) {
    for (let col = -5; col <= 5; col++) {
      const seed = row * 31.7 + col * 7.9;
      const kind = hash(seed);
      if (kind < 0.42) continue; // open water
      const aheadNear = row * cellNm - flight.distance;
      const aheadFar = aheadNear + cellNm * 0.96;
      const latNear = col * 620 + (hash(seed + 1) - 0.5) * 160;
      const widthFt = 380 + hash(seed + 2) * 420;
      const corners = [
        proj.point(aheadFar, latNear - widthFt / 2, 0),
        proj.point(aheadFar, latNear + widthFt / 2, 0),
        proj.point(aheadNear, latNear + widthFt / 2, 0),
        proj.point(aheadNear, latNear - widthFt / 2, 0),
      ];
      if (corners.every((p) => p.y > h * 1.25 || p.x < -w * 0.3 || p.x > w * 1.3)) continue;
      const palette = kind < 0.62
        ? [sky.land, shade(sky.land, 22), shade(sky.land, -14)]
        : kind < 0.8
          ? ['#7fae56', '#a9c46a', '#5d8a4c']            // paddies
          : ['#c9a86a', '#e0c184', '#a98a52'];           // sand and copra
      ctx.fillStyle = palette[Math.floor(hash(seed + 3) * 3)];
      ctx.beginPath();
      corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      // Tree speckle on near cells.
      if (aheadNear < 2.2) {
        ctx.fillStyle = 'rgba(24,54,30,0.75)';
        for (let t = 0; t < 7; t++) {
          const fx = hash(seed + 10 + t), fy = hash(seed + 30 + t);
          const top = lerpPoint(corners[0], corners[1], fx);
          const bot = lerpPoint(corners[3], corners[2], fx);
          const p = lerpPoint(top, bot, fy);
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function lerpPoint(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, scale: a.scale + (b.scale - a.scale) * t };
}

function drawSeaSparkle(ctx, w, h, flight, proj) {
  ctx.strokeStyle = 'rgba(255,240,210,0.35)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const seed = i * 3.71;
    const ahead = ((hash(seed) * 6 - flight.distance) % 6 + 6) % 6 + 0.15;
    const lat = (hash(seed + 1) - 0.5) * 3600;
    const p = proj.point(ahead, lat, 0);
    if (p.y < proj.horizon + 3 || p.y > h) continue;
    const len = 5 + p.scale * 16;
    ctx.beginPath();
    ctx.moveTo(p.x - len, p.y);
    ctx.lineTo(p.x + len, p.y);
    ctx.stroke();
  }
}

function drawTownLights(ctx, w, h, flight, proj) {
  const lit = ['dusk', 'dawn', 'storm'].includes(flight.route.sky);
  if (!lit) return;
  for (let i = 0; i < 90; i++) {
    const seed = i * 9.13;
    const ahead = ((hash(seed) * 5 - flight.distance) % 5 + 5) % 5 + 0.2;
    const lat = (hash(seed + 1) - 0.5) * 3000;
    const p = proj.point(ahead, lat, 0);
    if (p.y < proj.horizon + 2 || p.y > h) continue;
    ctx.fillStyle = hash(seed + 2) > 0.3 ? 'rgba(255,196,110,0.9)' : 'rgba(190,230,255,0.85)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.9, p.scale * 2.4), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawRings(ctx, w, h, flight, proj, time) {
  const upcoming = flight.rings.filter((r) => r.hit === null).slice(0, 3);
  // Farthest first so the next ring paints on top.
  for (const ring of [...upcoming].reverse()) {
    const ahead = ring.at - flight.distance;
    if (ahead < -0.05 || ahead > 7) continue;
    const p = proj.point(Math.max(0.06, ahead), ring.lateral, ring.altitude);
    const r = Math.max(8, ring.radius * p.scale * 0.42);
    const isNext = ring === upcoming[0];
    const pulse = isNext ? 1 + Math.sin(time * 4) * 0.045 : 1;
    ctx.save();
    ctx.shadowColor = isNext ? '#ffd76a' : '#39c2b0';
    ctx.shadowBlur = isNext ? 22 : 10;
    ctx.strokeStyle = isNext ? '#ffd76a' : 'rgba(57,194,176,0.85)';
    ctx.lineWidth = Math.max(2.5, r * 0.075);
    ctx.setLineDash(isNext ? [] : [r * 0.22, r * 0.14]);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * pulse, r * 0.92 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Corner beacons on the ring.
    ctx.fillStyle = '#fff6e0';
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + time * (isNext ? 0.9 : 0.3);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r * pulse, p.y + Math.sin(a) * r * 0.92 * pulse,
        Math.max(2, r * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext && ahead > 0.25) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,246,224,0.95)';
      ctx.font = `bold ${Math.max(12, r * 0.16)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${ahead.toFixed(1)} nm`, p.x, p.y - r - 10);
    }
    ctx.restore();
  }
}

export function drawRunway(ctx, w, h, flight, proj) {
  const remaining = flight.route.nm - flight.distance;
  if (remaining > 6) return;
  const far = Math.max(0.08, remaining + 0.85);
  const near = Math.max(0.05, remaining - 0.25);
  const half = 95;
  const fl = proj.point(far, -half, 0), fr = proj.point(far, half, 0);
  const nr = proj.point(near, half, 0), nl = proj.point(near, -half, 0);
  // Apron and strip.
  ctx.fillStyle = '#8a7a5c';
  ctx.beginPath();
  [proj.point(far + 0.3, -half * 2.6, 0), proj.point(far + 0.3, half * 2.6, 0),
   proj.point(near, half * 2.6, 0), proj.point(near, -half * 2.6, 0)]
    .forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d3a38';
  ctx.beginPath();
  [fl, fr, nr, nl].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Threshold stripes, centreline dashes, edge lights.
  ctx.fillStyle = '#f4ead8';
  for (let i = -3; i <= 3; i++) {
    const a = proj.point(remaining + 0.04, i * 24 - 7, 0);
    const b = proj.point(remaining + 0.30, i * 24 + 7, 0);
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let d = 0.35; d < 0.85; d += 0.12) {
    const a = proj.point(remaining + d, -5, 0);
    const b = proj.point(remaining + d + 0.06, 5, 0);
    ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
      Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
  }
  for (let d = -0.1; d <= 0.9; d += 0.14) {
    for (const side of [-1, 1]) {
      const p = proj.point(Math.max(0.05, remaining + d), side * (half + 14), 0);
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 4.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawStripBuildings(ctx, flight, proj, remaining);
  // Destination name board.
  const board = proj.point(Math.max(0.1, remaining), -half - 190, 60);
  if (remaining < 3.2) {
    ctx.fillStyle = 'rgba(20,14,8,0.85)';
    const label = flight.route.to.toUpperCase();
    ctx.font = `bold ${Math.max(12, board.scale * 17)}px Georgia, serif`;
    const tw = ctx.measureText(label).width;
    ctx.fillRect(board.x - tw / 2 - 8, board.y - board.scale * 21, tw + 16, board.scale * 26);
    ctx.fillStyle = '#ffd76a';
    ctx.textAlign = 'center';
    ctx.fillText(label, board.x, board.y);
  }
}

function drawStripBuildings(ctx, flight, proj, remaining) {
  // Hangar, tower and a windsock beside the strip.
  const base = proj.point(Math.max(0.12, remaining + 0.45), 330, 0);
  const s = base.scale * 30;
  if (s < 7) return;
  ctx.fillStyle = '#6b4a33';
  ctx.fillRect(base.x, base.y - s * 0.85, s * 2.4, s * 0.85);
  ctx.fillStyle = '#8c3f2e';
  ctx.beginPath();
  ctx.moveTo(base.x - s * 0.15, base.y - s * 0.85);
  ctx.lineTo(base.x + s * 1.2, base.y - s * 1.5);
  ctx.lineTo(base.x + s * 2.55, base.y - s * 0.85);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(base.x + s * 0.55, base.y - s * 0.72, s * 1.3, s * 0.72);
  const tower = proj.point(Math.max(0.12, remaining + 0.7), 560, 0);
  const ts = tower.scale * 30;
  ctx.fillStyle = '#d8cbb2';
  ctx.fillRect(tower.x, tower.y - ts * 2.0, ts * 0.5, ts * 2.0);
  ctx.fillStyle = '#274b66';
  ctx.fillRect(tower.x - ts * 0.12, tower.y - ts * 2.45, ts * 0.74, ts * 0.5);
  const sock = proj.point(Math.max(0.1, remaining + 0.1), -260, 0);
  const ss = sock.scale * 30;
  ctx.strokeStyle = '#e8e0cc';
  ctx.lineWidth = Math.max(1.5, ss * 0.06);
  ctx.beginPath();
  ctx.moveTo(sock.x, sock.y);
  ctx.lineTo(sock.x, sock.y - ss * 1.1);
  ctx.stroke();
  ctx.fillStyle = '#e4573d';
  ctx.beginPath();
  const flap = Math.sin(flight.time * 6) * ss * 0.08;
  ctx.moveTo(sock.x, sock.y - ss * 1.1);
  ctx.lineTo(sock.x + ss * (0.4 + flight.wind * 0.045), sock.y - ss * 1.02 + flap);
  ctx.lineTo(sock.x, sock.y - ss * 0.9);
  ctx.closePath(); ctx.fill();
}

export function drawWeather(ctx, w, h, flight, time) {
  if (flight.route.sky !== 'storm') return;
  ctx.strokeStyle = 'rgba(200,220,235,0.4)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const x = (hash(i * 1.31) * w + time * 260) % w;
    const y = (hash(i * 2.17) * h + time * 720) % h;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}
