// campaign.js — the Senja Air route network, economy and progression.
// Eight island hops across a fictional archipelago; each sortie pays for
// rings threaded, cargo kept dry and a landing worth writing home about.

export const ROUTES = [
  { id: 'laras', from: 'Port Laras', to: 'Batu Keling', nm: 18, rings: 5, pay: 140,
    weather: 'Dawn calm', sky: 'dawn', wind: 2, cargo: 'Mail sacks', unlock: 0,
    note: 'A gentle first hop over the lagoon. Thread the harbour rings, then put her down on the coral strip.' },
  { id: 'sawah', from: 'Batu Keling', to: 'Sawah Rata', nm: 24, rings: 6, pay: 190,
    weather: 'Morning haze', sky: 'morning', wind: 4, cargo: 'Rice seedlings', unlock: 1,
    note: 'Terraced paddies below, thermals off the ridge. Keep the seedlings shaded and the speed honest.' },
  { id: 'karang', from: 'Sawah Rata', to: 'Karang Api', nm: 30, rings: 7, pay: 260,
    weather: 'Trade winds', sky: 'day', wind: 9, cargo: 'Copra bales', unlock: 2,
    note: 'The strait funnels the trades. Expect a crab angle on final and a short, sloping strip.' },
  { id: 'hujan', from: 'Karang Api', to: 'Teluk Hujan', nm: 34, rings: 7, pay: 340,
    weather: 'Rain squalls', sky: 'storm', wind: 13, cargo: 'Clinic supplies', unlock: 4,
    note: 'Squall lines march across the bay. The clinic pays double for every ring in the wet.' },
  { id: 'emas', from: 'Teluk Hujan', to: 'Gunung Emas', nm: 40, rings: 8, pay: 450,
    weather: 'High cloud', sky: 'day', wind: 7, cargo: 'Survey gear', unlock: 6,
    note: 'Climb over the spine of the island. Thin air, thin margins — watch the stall horn.' },
  { id: 'senja', from: 'Gunung Emas', to: 'Kota Senja', nm: 44, rings: 8, pay: 560,
    weather: 'Golden hour', sky: 'dusk', wind: 5, cargo: 'Festival lanterns', unlock: 9,
    note: 'The city lights come up as you cross the headland. Lanterns break if you thump the landing.' },
  { id: 'badai', from: 'Kota Senja', to: 'Pulau Badai', nm: 52, rings: 9, pay: 720,
    weather: 'Storm front', sky: 'storm', wind: 18, cargo: 'Generator parts', unlock: 12,
    note: 'A front is parked on the island. Gusts, rain and a runway that shines like glass.' },
  { id: 'fajar', from: 'Pulau Badai', to: 'Fajar Baru', nm: 60, rings: 10, pay: 950,
    weather: 'First light', sky: 'dawn', wind: 8, cargo: 'The company ledger', unlock: 16,
    note: 'The long dawn leg home. Everything you have learned, in one tank of fuel.' },
];

export const UPGRADES = [
  { id: 'engine', name: 'Merapi-9 Engine', max: 4, base: 220,
    blurb: 'More climb and cruise speed; thirstier at full throttle.' },
  { id: 'wings', name: 'Longwing Kit', max: 4, base: 180,
    blurb: 'Slower stall, crisper roll, kinder landings.' },
  { id: 'tank', name: 'Belly Tank', max: 4, base: 160,
    blurb: '+35% fuel each level for the long legs.' },
  { id: 'avionics', name: 'Glass Instruments', max: 3, base: 200,
    blurb: 'Ring guidance arrow, wind readout and landing predictor.' },
  { id: 'hull', name: 'Reinforced Hull', max: 4, base: 170,
    blurb: 'Forgives hard arrivals and keeps cargo dry.' },
];

export const SEASONS = ['Dry', 'Trade-wind', 'Wet', 'Harvest'];

export function newCampaign() {
  return {
    credits: 320, reputation: 0, sorties: 0, season: 0,
    grades: {}, upgrades: { engine: 0, wings: 0, tank: 0, avionics: 0, hull: 0 },
    log: ['Signed on with Senja Air. The Kutilang-9 is fuelled and waiting at Port Laras.'],
  };
}

export function loadCampaign() {
  try {
    const raw = localStorage.getItem('senja-air-campaign');
    if (raw) return Object.assign(newCampaign(), JSON.parse(raw));
  } catch (e) { /* private mode: fly without saving */ }
  return newCampaign();
}

export function saveCampaign(c) {
  try { localStorage.setItem('senja-air-campaign', JSON.stringify(c)); } catch (e) { /* ignore */ }
}

export function routeUnlocked(campaign, route) {
  return campaign.reputation >= route.unlock;
}

export function upgradeCost(campaign, upg) {
  const lvl = campaign.upgrades[upg.id];
  return lvl >= upg.max ? null : Math.round(upg.base * Math.pow(1.75, lvl));
}

export function buyUpgrade(campaign, upg) {
  const cost = upgradeCost(campaign, upg);
  if (cost === null || campaign.credits < cost) return false;
  campaign.credits -= cost;
  campaign.upgrades[upg.id] += 1;
  campaign.log.unshift(`Fitted ${upg.name} level ${campaign.upgrades[upg.id]} for ${cost} credits.`);
  return true;
}

// Score a finished sortie: rings, landing quality, fuel kept, hull kept.
export function gradeSortie(route, result) {
  const ringShare = route.rings ? result.ringsHit / route.rings : 1;
  const landing = Math.max(0, 1 - result.touchdownSink / 1400); // fpm
  const centre = Math.max(0, 1 - Math.abs(result.touchdownOffset) / 90);
  const fuelKept = Math.max(0, result.fuelLeft / result.fuelStart);
  const score = ringShare * 0.45 + landing * 0.3 + centre * 0.15 + fuelKept * 0.1;
  const letter = score >= 0.9 ? 'S' : score >= 0.78 ? 'A' : score >= 0.62 ? 'B'
    : score >= 0.45 ? 'C' : 'D';
  const stars = letter === 'S' ? 3 : letter === 'A' || letter === 'B' ? 2 : 1;
  const payout = Math.round(route.pay * (0.45 + score * 0.85)
    + result.ringsHit * 12 + Math.round(fuelKept * 40));
  return { score, letter, stars, payout, ringShare, landing, centre, fuelKept };
}

export function settleSortie(campaign, route, result) {
  const g = gradeSortie(route, result);
  campaign.credits += g.payout;
  campaign.sorties += 1;
  const prev = campaign.grades[route.id];
  if (!prev || g.score > prev.score) campaign.grades[route.id] = { letter: g.letter, score: g.score };
  const repGain = Math.max(0, g.stars - (prev ? prev.stars || 0 : 0));
  campaign.grades[route.id].stars = Math.max(g.stars, prev ? prev.stars || 0 : 0);
  campaign.reputation += repGain;
  if (campaign.sorties % 4 === 0) campaign.season = (campaign.season + 1) % SEASONS.length;
  campaign.log.unshift(
    `${route.from} to ${route.to}: grade ${g.letter}, ${result.ringsHit}/${route.rings} rings, `
    + `paid ${g.payout} credits${repGain ? `, reputation +${repGain}` : ''}.`);
  saveCampaign(campaign);
  return g;
}
