// physics.js — a forgiving but honest flight model for the Kutilang-9.
// Speed bleeds in climbs and turns, the stall horn is real, fuel is finite,
// and the runway only forgives so much sink.

export function aircraftStats(upgrades) {
  return {
    maxSpeed: 118 + upgrades.engine * 14,        // knots
    climbRate: 620 + upgrades.engine * 150,      // ft/min at full throttle
    stallSpeed: 52 - upgrades.wings * 4,         // knots
    rollRate: 55 + upgrades.wings * 9,           // deg/sec of bank change
    fuelCapacity: 100 * Math.pow(1.35, upgrades.tank),
    hullStrength: 1 + upgrades.hull * 0.45,
    guidance: upgrades.avionics,
  };
}

export function createFlight(route, upgrades) {
  const stats = aircraftStats(upgrades);
  const rings = [];
  for (let i = 0; i < route.rings; i++) {
    const t = (i + 1) / (route.rings + 1) * 0.72; // leave the last stretch for the approach
    rings.push({
      at: route.nm * t,                                   // nm along route
      lateral: Math.sin(i * 2.35 + route.nm) * 260,      // ft off centreline
      altitude: 750 + ((i * 733 + route.nm * 31) % 1000), // ft
      radius: 190,
      hit: null,
    });
  }
  return {
    route, stats, rings,
    phase: 'flying',           // flying | landed | crashed | ditched
    distance: 0,               // nm flown
    lateral: 0,                // ft right of centreline
    altitude: 650,             // ft
    speed: 86,                 // knots
    heading: 84,               // degrees, drifts with bank and wind
    pitch: 2, bank: 0,        // degrees
    throttle: 0.62, flaps: false,
    fuel: stats.fuelCapacity, fuelStart: stats.fuelCapacity,
    hull: 100, cargo: 100,
    sink: 0, ringsHit: 0, time: 0,
    wind: route.wind, gust: 0,
    message: '', messageAt: 0,
    touchdownSink: 0, touchdownOffset: 0,
  };
}

export function ringGuidance(flight) {
  const next = flight.rings.find((r) => r.hit === null);
  if (!next) return null;
  return {
    ring: next,
    ahead: next.at - flight.distance,
    lateralError: next.lateral - flight.lateral,
    altitudeError: next.altitude - flight.altitude,
  };
}

function say(flight, text) {
  flight.message = text;
  flight.messageAt = flight.time;
}

export function stepFlight(flight, input, dt) {
  if (flight.phase !== 'flying') return;
  const s = flight.stats;
  flight.time += dt;

  // Controls: pitch and bank ease toward the pilot's hands.
  const pitchTarget = input.pitch * 16;
  flight.pitch += (pitchTarget - flight.pitch) * Math.min(1, dt * 2.6);
  const bankTarget = input.roll * 46;
  const bankStep = s.rollRate * dt;
  flight.bank += Math.max(-bankStep, Math.min(bankStep, bankTarget - flight.bank));
  flight.throttle = Math.max(0, Math.min(1, flight.throttle + input.throttle * dt * 0.55));
  flight.flaps = input.flaps;

  // Gusts in bad weather shove the wings around.
  flight.gust = Math.sin(flight.time * 1.7) * flight.wind * 0.35
    + Math.sin(flight.time * 4.3) * flight.wind * 0.12;
  flight.bank += flight.gust * dt * 1.4;

  // Speed: thrust against drag, gravity and flap drag.
  const thrust = flight.throttle * s.maxSpeed * 1.18;
  const drag = flight.speed * (flight.flaps ? 1.22 : 1.0)
    + Math.abs(flight.bank) * 0.16;
  flight.speed += (thrust - drag) * dt * 0.55;
  flight.speed -= Math.sin(flight.pitch * Math.PI / 180) * 34 * dt;
  flight.speed = Math.max(28, Math.min(s.maxSpeed + 34, flight.speed));

  const stalled = flight.speed < s.stallSpeed;
  if (stalled) say(flight, 'STALL — nose down, add power');

  // Vertical speed from pitch and spare power; a stall drops the nose.
  const climb = Math.sin(flight.pitch * Math.PI / 180) * flight.speed * 114
    + (flight.throttle - 0.45) * s.climbRate * 0.3;
  flight.sink = stalled ? -2400 : climb;
  flight.altitude += flight.sink * dt / 60;

  // Heading and track: bank turns, wind drifts the aeroplane sideways.
  flight.heading = (flight.heading + flight.bank * dt * 0.62 + 360) % 360;
  const nmPerSec = flight.speed / 3600 * 5; // route time compressed for play
  flight.distance += nmPerSec * dt * Math.cos(flight.bank * Math.PI / 180 * 0.4);
  flight.lateral += (Math.sin(flight.bank * Math.PI / 180) * flight.speed * 2.1
    + flight.wind * 1.15) * dt;

  // Fuel burn grows with throttle; an empty tank is a glider.
  flight.fuel -= dt * (0.16 + flight.throttle * flight.throttle * 0.85)
    * (100 / s.fuelCapacity) * 0.9;
  if (flight.fuel <= 0) {
    flight.fuel = 0;
    flight.throttle = 0;
    say(flight, 'TANK DRY — glide her in');
  } else if (flight.fuel < flight.fuelStart * 0.18) {
    say(flight, 'LOW FUEL');
  }

  // Rings: judged as the aeroplane crosses their plane.
  for (const ring of flight.rings) {
    if (ring.hit === null && flight.distance >= ring.at) {
      const dy = flight.altitude - ring.altitude;
      const dx = flight.lateral - ring.lateral;
      ring.hit = Math.hypot(dx, dy) <= ring.radius;
      if (ring.hit) {
        flight.ringsHit += 1;
        flight.cargo = Math.min(100, flight.cargo + 2);
        say(flight, `RING ${flight.ringsHit} OF ${flight.rings.length} — +12 credits`);
      } else {
        say(flight, 'RING MISSED');
      }
    }
  }

  // Ground contact: the destination strip, open water, or the hills.
  const remaining = flight.route.nm - flight.distance;
  if (flight.altitude <= 6) { // floats touch
    flight.altitude = 0;
    flight.touchdownSink = Math.abs(Math.min(0, flight.sink));
    flight.touchdownOffset = flight.lateral;
    const onStrip = remaining < 0.55 && remaining > -2.6 && Math.abs(flight.lateral) < 150;
    if (onStrip && flight.speed < 96 && flight.touchdownSink < 1250 * s.hullStrength) {
      flight.phase = 'landed';
      flight.hull -= Math.max(0, (flight.touchdownSink - 520) / 28) / s.hullStrength;
      flight.cargo -= Math.max(0, (flight.touchdownSink - 680) / 18) / s.hullStrength;
      say(flight, flight.touchdownSink < 360 ? 'GREASED IT' : 'DOWN — she held together');
    } else if (!onStrip && flight.speed < 78 && flight.touchdownSink < 850) {
      flight.phase = 'ditched';
      flight.cargo -= 35;
      say(flight, 'DITCHED IN THE LAGOON — cargo soaked, crew fine');
    } else {
      flight.phase = 'crashed';
      flight.hull = Math.max(0, flight.hull - 70);
      flight.cargo = Math.max(0, flight.cargo - 80);
      say(flight, 'CRASHED — the mechanics will have words');
    }
  }
  if (remaining < -3 && flight.phase === 'flying') {
    // Overshot the island: swing back for another approach.
    flight.distance = flight.route.nm - 4.5;
    flight.lateral *= 0.4;
    say(flight, 'OVERSHOT — coming around for another approach');
  }
}

export function approachQuality(flight) {
  const remaining = flight.route.nm - flight.distance;
  const glideAltitude = Math.max(0, remaining) * 62;
  return {
    remaining,
    glideError: flight.altitude - glideAltitude,
    aligned: Math.abs(flight.lateral) < 150,
    fast: flight.speed > 96,
  };
}
