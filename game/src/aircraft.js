// aircraft.js — the Kutilang-9, a high-wing amphibian cargo plane, drawn
// from the chase camera: striped wings, twin floats, a spinning prop disc
// ahead of the cowling and contrails when she is working hard.

export function drawAircraft(ctx, w, h, flight, time, camera) {
  const bob = Math.sin(time * 2.1) * h * 0.006 + flight.gust * 0.35;
  const cx = w / 2 + flight.bank * w * 0.0016;
  const cy = h * (camera === 'cockpit' ? 0.86 : 0.665) + bob;
  const s = h * (camera === 'cockpit' ? 0.00115 : 0.00102); // px per unit
  const bank = flight.bank * Math.PI / 180;

  drawShadow(ctx, w, h, flight);
  if (flight.throttle > 0.55 && flight.altitude > 500) drawContrails(ctx, cx, cy, s, flight);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.82);
  ctx.scale(s, s);

  drawWing(ctx, flight, time);
  drawFloats(ctx);
  drawFuselage(ctx, flight);
  drawTail(ctx, flight);
  drawPropeller(ctx, flight, time);
  drawDetails(ctx, flight, time);

  ctx.restore();
}

function drawShadow(ctx, w, h, flight) {
  if (flight.altitude > 1600) return;
  const t = 1 - flight.altitude / 1600;
  ctx.save();
  ctx.fillStyle = `rgba(10,24,20,${0.10 + t * 0.30})`;
  ctx.beginPath();
  ctx.ellipse(w / 2 + flight.altitude * 0.05, h * 0.90, 150 * t + 30, 20 * t + 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawContrails(ctx, cx, cy, s, flight) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,250,240,0.5)';
  for (const side of [-1, 1]) {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + side * 300 * s, cy + 6 * s);
    ctx.quadraticCurveTo(cx + side * 360 * s, cy + 90 * s, cx + side * 330 * s, cy + 240 * s);
    ctx.stroke();
    ctx.lineWidth = 11;
    ctx.strokeStyle = 'rgba(255,250,240,0.16)';
    ctx.beginPath();
    ctx.moveTo(cx + side * 300 * s, cy + 30 * s);
    ctx.quadraticCurveTo(cx + side * 380 * s, cy + 130 * s, cx + side * 345 * s, cy + 290 * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,240,0.5)';
  }
  ctx.restore();
}

function drawWing(ctx, flight, time) {
  // Main wing with dihedral, cream over teal, brass tips, flaps that droop.
  const flap = flight.flaps ? 16 : 0;
  for (const side of [-1, 1]) {
    const tipY = -34 + Math.abs(flight.bank) * 0.12;
    const grad = ctx.createLinearGradient(0, -60, 0, 30);
    grad.addColorStop(0, '#f6ecd7');
    grad.addColorStop(0.55, '#e3d3ae');
    grad.addColorStop(1, '#b49b6d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -46);
    ctx.lineTo(side * 318, tipY - 14);
    ctx.lineTo(side * 330, tipY + 8);
    ctx.lineTo(side * 300, tipY + 30 + flap * 0.4);
    ctx.lineTo(side * 120, 16 + flap);
    ctx.lineTo(side * 30, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,52,30,0.55)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Teal stripe and brass tip.
    ctx.fillStyle = '#1f7d74';
    ctx.beginPath();
    ctx.moveTo(side * 196, -40 + (tipY + 34) * 0.4);
    ctx.lineTo(side * 238, -44 + (tipY + 34) * 0.55);
    ctx.lineTo(side * 226, 12 + flap * 0.55);
    ctx.lineTo(side * 188, 8 + flap * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0a458';
    ctx.beginPath();
    ctx.moveTo(side * 300, tipY - 12);
    ctx.lineTo(side * 330, tipY + 8);
    ctx.lineTo(side * 300, tipY + 30 + flap * 0.4);
    ctx.closePath();
    ctx.fill();
    // Aileron hinge lines and rivet rows.
    ctx.strokeStyle = 'rgba(90,70,44,0.5)';
    ctx.lineWidth = 1.6;
    for (const fx of [0.36, 0.58, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(side * 330 * fx, -46 + (tipY + 32) * fx);
      ctx.lineTo(side * 300 * fx, 14 + flap * fx);
      ctx.stroke();
    }
    // Wing strut down to the float.
    ctx.strokeStyle = '#5d4a30';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 150, -6);
    ctx.lineTo(side * 84, 96);
    ctx.stroke();
    // Navigation light: red left, green right, blinking strobe.
    const blink = Math.sin(time * 5.2) > 0.86;
    ctx.fillStyle = side < 0 ? '#ff5040' : '#3dff7a';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = blink ? 26 : 9;
    ctx.beginPath();
    ctx.arc(side * 324, tipY + 2, blink ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawFloats(ctx) {
  for (const side of [-1, 1]) {
    const x = side * 84;
    ctx.strokeStyle = '#5d4a30';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 34, 44);
    ctx.lineTo(x, 92);
    ctx.moveTo(side * 30, 74);
    ctx.lineTo(x, 98);
    ctx.stroke();
    const grad = ctx.createLinearGradient(x - 20, 0, x + 20, 0);
    grad.addColorStop(0, '#8c6a44');
    grad.addColorStop(0.5, '#e8dcc0');
    grad.addColorStop(1, '#7a5a38');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 19, 96);
    ctx.quadraticCurveTo(x - 21, 128, x, 136);
    ctx.quadraticCurveTo(x + 21, 128, x + 19, 96);
    ctx.quadraticCurveTo(x, 86, x - 19, 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,52,30,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#b8433a';
    ctx.fillRect(x - 19, 106, 38, 7);
  }
}

function drawFuselage(ctx, flight) {
  // Rounded hull seen from behind-above, tapering to the tail cone.
  const grad = ctx.createLinearGradient(-58, 0, 58, 0);
  grad.addColorStop(0, '#9a7c52');
  grad.addColorStop(0.32, '#f2e6cc');
  grad.addColorStop(0.55, '#fff8e8');
  grad.addColorStop(1, '#8a6c44');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -118);                       // cowling top, far ahead
  ctx.bezierCurveTo(40, -112, 56, -70, 58, -18);
  ctx.bezierCurveTo(59, 34, 44, 82, 20, 112);
  ctx.quadraticCurveTo(0, 126, -20, 112);
  ctx.bezierCurveTo(-44, 82, -59, 34, -58, -18);
  ctx.bezierCurveTo(-56, -70, -40, -112, 0, -118);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,52,30,0.6)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Teal cheatline sweeping to the tail.
  ctx.fillStyle = '#1f7d74';
  ctx.beginPath();
  ctx.moveTo(-57, -6);
  ctx.quadraticCurveTo(0, 16, 57, -6);
  ctx.lineTo(52, 14);
  ctx.quadraticCurveTo(0, 34, -52, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e0a458';
  ctx.fillRect(-54, 16, 108, 4);

  // Cabin windows with lit interiors, cargo door, registration.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = -64 + i * 30;
      const x = side * (40 - i * 3);
      ctx.fillStyle = '#20343e';
      roundRect(ctx, x - 11, y - 10, 22, 20, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,205,130,0.85)';
      roundRect(ctx, x - 8, y - 7, 16, 14, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(70,44,26,0.9)';
      ctx.beginPath();
      ctx.arc(x, y + 3, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(90,70,44,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, -30, 38, 60, 52, 8);
  ctx.stroke();
  ctx.fillStyle = '#5d4a30';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SA-9', 0, 68);
  ctx.font = '10px Georgia, serif';
  ctx.fillText('SENJA AIR', 0, 83);

  // Cowling and exhaust stacks ahead.
  ctx.fillStyle = '#7a2f28';
  ctx.beginPath();
  ctx.ellipse(0, -112, 34, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#93392f';
  ctx.beginPath();
  ctx.ellipse(0, -116, 27, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  if (flight.throttle > 0.7) {
    ctx.fillStyle = 'rgba(90,84,78,0.35)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 40, -96, 9, 16, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTail(ctx, flight) {
  // Horizontal stabiliser and the tall brass fin with the sun-roundel.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e9dcbc';
    ctx.beginPath();
    ctx.moveTo(side * 14, 92);
    ctx.lineTo(side * 118, 78);
    ctx.lineTo(side * 124, 96);
    ctx.lineTo(side * 20, 116);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,52,30,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#b8433a';
    ctx.beginPath();
    ctx.moveTo(side * 96, 82);
    ctx.lineTo(side * 124, 96);
    ctx.lineTo(side * 98, 102);
    ctx.closePath();
    ctx.fill();
  }
  const rudder = flight.bank * 0.35;
  ctx.save();
  ctx.translate(0, 104);
  ctx.rotate(rudder * Math.PI / 180);
  const grad = ctx.createLinearGradient(0, -96, 0, 18);
  grad.addColorStop(0, '#e8b26a');
  grad.addColorStop(1, '#b8433a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-7, 16);
  ctx.lineTo(-9, -62);
  ctx.quadraticCurveTo(-8, -94, 10, -96);
  ctx.quadraticCurveTo(26, -94, 24, -58);
  ctx.lineTo(16, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,26,0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Sun roundel.
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath();
  ctx.arc(7, -58, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e4573d';
  ctx.beginPath();
  ctx.arc(7, -58, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2.4;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(7 + Math.cos(a) * 12, -58 + Math.sin(a) * 12);
    ctx.lineTo(7 + Math.cos(a) * 17, -58 + Math.sin(a) * 17);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPropeller(ctx, flight, time) {
  // Translucent prop disc ahead of the cowling, blurred blades inside.
  const spin = time * (14 + flight.throttle * 46);
  ctx.save();
  ctx.translate(0, -122);
  ctx.fillStyle = 'rgba(40,36,34,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 88, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,44,40,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 88, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 3; k++) {
    const a = spin + k * Math.PI * 2 / 3;
    ctx.strokeStyle = 'rgba(46,40,36,0.55)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 84, Math.sin(a) * 28);
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 82, Math.sin(a) * 27, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#3a3430';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDetails(ctx, flight, time) {
  // Beacon, antenna wire, pitot and cargo netting hints.
  const beacon = Math.sin(time * 3.4) > 0.55;
  ctx.fillStyle = beacon ? '#ff4030' : '#7a2018';
  ctx.shadowColor = '#ff4030';
  ctx.shadowBlur = beacon ? 18 : 0;
  ctx.beginPath();
  ctx.arc(0, 30, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(50,42,32,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(6, -88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-196, -18);
  ctx.lineTo(-196, 6);
  ctx.stroke();
  if (flight.hull < 72) {
    ctx.fillStyle = 'rgba(40,34,30,0.5)';
    ctx.beginPath();
    ctx.ellipse(26, 54, 15, 22, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
