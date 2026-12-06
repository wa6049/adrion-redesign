/* Change 21: sample stays in the shape of the partner API (Adriagate AG-WS v04).
 * Writes content/stays-sample.json. Deterministic (seeded), so a rebuild gives the same file.
 *
 * Per stay:
 *   search  = what POST /SearchListing returns: id, designationCode, name, type, typeId, location
 *             (destination, destinationID, locationPoint), images, units[] (id, name, maxPersons,
 *             type, typeId, images; the price, calculation.total, is worked out for the dates in the browser).
 *   listing = what GET /GetListing?id= returns, used only in the detail panel: detailDescription,
 *             attributeGroups (question/answer), rooms (bedrooms and beds), services (extra fees),
 *             reservationCancellationPolicy.
 *   filter  = the yes/no and number facts the SearchListing filters act on (filterPool, filterAirCondition,
 *             ...). On the real site these stay on the partner's side: the site only sends the switches.
 *   area    = region / riviera / island ids, only so the prototype can filter by area in the browser.
 *             The real site sends them as filterRegionId / filterRivieraId / filterIslandId.
 * IDs that are not documented examples are marked "S-" so nobody mistakes them for real partner ids.
 * Run: node tools/make-stays-sample.js
 */
const fs = require('fs');
const path = require('path');

let seed = 21;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => Math.round(a + rnd() * (b - a));
const jitter = (v, d) => +(v + (rnd() - 0.5) * d).toFixed(5);

// [destination, lat, lon, region, riviera, island, setting, photos, how many stays]
// Hvar's island id HR_00009 and Vrboska's destination id HR_00378 are the partner docs' own examples.
const R = { ist: 'region:HR_001', kva: 'region:HR_002', dal: 'region:HR_003' };
const D = [
  ['Rovinj', 45.081, 13.638, R.ist, null, null, 'town', ['/img/moments/stay.webp', '/img/places/groznjan.webp'], 2],
  ['Bale', 45.04, 13.785, R.ist, null, null, 'country', ['/img/moments/stay-4.webp', '/img/moments/truffle-2.webp'], 1],
  ['Motovun', 45.336, 13.828, R.ist, null, null, 'country', ['/img/places/motovun.webp', '/img/moments/truffle-2.webp'], 1],
  ['Grožnjan', 45.379, 13.723, R.ist, null, null, 'country', ['/img/places/groznjan-2.webp', '/img/places/groznjan.webp'], 1],
  ['Poreč', 45.227, 13.594, R.ist, null, null, 'sea', ['/img/moments/stay-3.webp', '/img/places/brijuni.webp'], 1],
  ['Pula', 44.866, 13.85, R.ist, null, null, 'sea', ['/img/places/brijuni.webp', '/img/moments/stay-5.webp'], 1],
  ['Opatija', 45.338, 14.305, R.kva, null, null, 'sea', ['/img/moments/stay-5.webp', '/img/places/krk-2.webp'], 2],
  ['Krk', 45.027, 14.574, R.kva, 'riviera:HR_005', null, 'town', ['/img/places/krk.webp', '/img/places/krk-3.webp'], 1],
  ['Mali Lošinj', 44.531, 14.468, R.kva, 'riviera:HR_005', null, 'sea', ['/img/places/losinj.webp', '/img/places/losinj-2.webp'], 1],
  ['Cres', 44.96, 14.408, R.kva, 'riviera:HR_005', null, 'town', ['/img/places/cres.webp', '/img/places/cres-2.webp'], 1],
  ['Petrčane', 44.18, 15.16, R.dal, 'riviera:HR_006', null, 'sea', ['/img/places/kornati-2.webp', '/img/places/nin.webp'], 1],
  ['Nin', 44.243, 15.18, R.dal, 'riviera:HR_006', null, 'sea', ['/img/places/nin-2.webp', '/img/places/nin.webp'], 1],
  ['Sali, Dugi otok', 43.937, 15.165, R.dal, 'riviera:HR_014', null, 'sea', ['/img/places/kornati.webp', '/img/places/kornati-3.webp'], 1],
  ['Murter', 43.82, 15.59, R.dal, 'riviera:HR_014', null, 'sea', ['/img/places/kornati-3.webp', '/img/places/kornati-2.webp'], 1],
  ['Primošten', 43.586, 15.923, R.dal, 'riviera:HR_007', null, 'sea', ['/img/moments/stay-3.webp', '/img/places/krka-2.webp'], 2],
  ['Skradin', 43.817, 15.923, R.dal, 'riviera:HR_007', null, 'country', ['/img/places/krka.webp', '/img/places/krka-3.webp'], 1],
  ['Trogir', 43.516, 16.251, R.dal, 'riviera:HR_008', null, 'town', ['/img/places/klis.webp', '/img/moments/stay-2.webp'], 1],
  ['Split', 43.508, 16.44, R.dal, 'riviera:HR_008', null, 'town', ['/img/places/klis.webp', '/img/moments/stay.webp'], 2],
  ['Omiš', 43.444, 16.689, R.dal, 'riviera:HR_008', null, 'country', ['/img/places/omis.webp', '/img/places/omis-2.webp'], 1],
  ['Supetar, Brač', 43.384, 16.552, R.dal, 'riviera:HR_009', 'S-BRAC', 'sea', ['/img/moments/stay-2.webp', '/img/places/brac.webp'], 1],
  ['Bol, Brač', 43.262, 16.655, R.dal, 'riviera:HR_009', 'S-BRAC', 'sea', ['/img/places/brac-2.webp', '/img/places/brac.webp'], 2],
  ['Hvar', 43.172, 16.441, R.dal, 'riviera:HR_009', 'HR_00009', 'town', ['/img/places/hvar-3.webp', '/img/places/hvar-2.webp'], 3],
  ['Stari Grad, Hvar', 43.184, 16.596, R.dal, 'riviera:HR_009', 'HR_00009', 'country', ['/img/places/hvar.webp', '/img/moments/wine-6.webp'], 1],
  ['Vrboska, Hvar', 43.181, 16.669, R.dal, 'riviera:HR_009', 'HR_00009', 'sea', ['/img/places/hvar-2.webp', '/img/moments/stay-2.webp'], 1],
  ['Vis', 43.061, 16.183, R.dal, 'riviera:HR_009', 'S-VIS', 'town', ['/img/places/vis.webp', '/img/places/komiza.webp'], 1],
  ['Komiža, Vis', 43.043, 16.091, R.dal, 'riviera:HR_009', 'S-VIS', 'sea', ['/img/places/komiza.webp', '/img/places/vis.webp'], 1],
  ['Brela', 43.37, 16.93, R.dal, 'riviera:HR_010', null, 'sea', ['/img/places/makarska-2.webp', '/img/places/biokovo.webp'], 1],
  ['Tučepi', 43.27, 17.05, R.dal, 'riviera:HR_010', null, 'sea', ['/img/moments/stay-5.webp', '/img/places/biokovo-2.webp'], 1],
  ['Makarska', 43.297, 17.017, R.dal, 'riviera:HR_010', null, 'town', ['/img/places/makarska.webp', '/img/places/makarska-3.webp'], 1],
  ['Orebić, Pelješac', 42.975, 17.177, R.dal, 'riviera:HR_012', null, 'country', ['/img/places/vis.webp', '/img/moments/wine-6.webp'], 1],
  ['Ston', 42.835, 17.697, R.dal, 'riviera:HR_012', null, 'town', ['/img/moments/oysters.webp', '/img/places/konavle.webp'], 1],
  ['Korčula', 42.96, 17.135, R.dal, 'riviera:HR_011', 'S-KORCULA', 'town', ['/img/places/korcula.webp', '/img/moments/stay.webp'], 2],
  ['Lumbarda, Korčula', 42.924, 17.168, R.dal, 'riviera:HR_011', 'S-KORCULA', 'country', ['/img/moments/wine-6.webp', '/img/places/korcula.webp'], 1],
  ['Polače, Mljet', 42.79, 17.44, R.dal, 'riviera:HR_011', 'S-MLJET', 'sea', ['/img/places/mljet.webp', '/img/places/mljet-2.webp'], 1],
  ['Dubrovnik', 42.649, 18.094, R.dal, 'riviera:HR_013', null, 'town', ['/img/places/dubrovnik-above.webp', '/img/places/dubrovnik-2.webp'], 3],
  ['Cavtat', 42.581, 18.218, R.dal, 'riviera:HR_013', null, 'sea', ['/img/places/cavtat.webp', '/img/places/dubrovnik-above-3.webp'], 1],
  ['Čilipi, Konavle', 42.56, 18.27, R.dal, 'riviera:HR_013', null, 'country', ['/img/places/konavle.webp', '/img/places/dubrovnik-above-2.webp'], 1],
  ['Lopud', 42.682, 17.94, R.dal, 'riviera:HR_013', null, 'sea', ['/img/places/lopud.webp', '/img/places/lopud-2.webp'], 1],
];
const INSIDE = ['/img/moments/stay-2.webp', '/img/moments/stay-3.webp', '/img/moments/stay-4.webp', '/img/moments/stay-5.webp', '/img/moments/stay.webp', '/img/moments/dining-6.webp', '/img/moments/dining-9.webp'];

// Names: the partner gives each property a plain name ("House Lara"). Ours are invented.
const GIVEN = ['Lara', 'Mirna', 'Lavanda', 'Ana', 'Kamen', 'Maslina', 'Bura', 'Galeb', 'Sol', 'Smokva', 'Lovor', 'Ružmarin', 'Jadra', 'Nera', 'Tiha', 'Vala', 'Rta', 'Borova', 'Luce', 'Marea', 'Ivana', 'Zora', 'Mare', 'Cvita', 'Stina', 'Murva', 'Dupin', 'Pinja', 'Mandrač', 'Konoba', 'Školj', 'Rogač', 'Žal', 'Bonaca', 'Lanterna', 'Fortica', 'Kala', 'Vinja', 'Brajda', 'Dolac', 'Gradina', 'Ploča', 'Porat', 'Kampanel', 'Sutvid', 'Vrilo', 'Prosik', 'Mirta', 'Oliva', 'Sika'];
const KIND = {
  town: [['house', 'House'], ['apartment', 'Apartments'], ['villa', 'Villa'], ['room', 'Rooms']],
  sea: [['villa', 'Villa'], ['house', 'House'], ['apartment', 'Apartments']],
  country: [['villa', 'Villa'], ['house', 'Holiday Home'], ['house', 'Stone House']],
};
// One line each, reused across stays (the partner sends a longer text per language).
const DESC = {
  villa: {
    sea: 'A private villa a short walk from the sea, with a pool, a shaded terrace and rooms that open onto the garden.',
    country: 'A restored villa among olive groves and vineyards, with a pool and long views over the countryside.',
    town: 'A villa on the edge of the old town, quiet at night and close to the harbour, with a small pool in a walled garden.',
  },
  house: {
    sea: 'A stone house by the water, with a terrace for long dinners and steps down to a small beach.',
    country: 'A stone house in a quiet village, thick walls that keep it cool, a terrace and a garden of fruit trees.',
    town: 'A town house in the old streets, a few minutes on foot from the harbour, cafés and restaurants.',
  },
  apartment: {
    sea: 'Apartments a few steps from the sea, each with its own kitchen and a balcony over the water.',
    town: 'Apartments in a restored building in the old town, close to the harbour, each with its own kitchen.',
    country: 'Apartments on a family estate, each with its own entrance and a terrace over the garden.',
  },
  room: {
    town: 'Rooms in a family house in the old town, each with its own bathroom; breakfast on the terrace on request.',
  },
};
const UNIT = { villa: ['HOUSE', 'House'], house: ['HOUSE', 'House'], apartment: ['APARTMENT', 'Apartment'], room: ['ROOM', 'Room'] };
const BEDS = ['Double bed', 'King-size bed', 'Two single beds', 'Double bed', 'Two single beds'];
const POLICIES = [
  { policy: 'CUSTOM', policyPeriods: [{ nightsBeforeCheckIn: 35, cancellationFeePercent: 0 }, { nightsBeforeCheckIn: 34, cancellationFeePercent: 80, administrativeCancellationFee: { amount: 25, currency: 'EUR' } }, { nightsBeforeCheckIn: 14, cancellationFeePercent: 100 }] },
  { policy: 'CUSTOM', policyPeriods: [{ nightsBeforeCheckIn: 60, cancellationFeePercent: 0 }, { nightsBeforeCheckIn: 59, cancellationFeePercent: 50 }, { nightsBeforeCheckIn: 30, cancellationFeePercent: 100 }] },
  { policy: 'CUSTOM', policyPeriods: [{ nightsBeforeCheckIn: 21, cancellationFeePercent: 0 }, { nightsBeforeCheckIn: 20, cancellationFeePercent: 100 }] },
];

let n = 0, gi = 0;
const out = [];
for (const [dest, lat, lon, region, riviera, island, setting, photos, count] of D) {
  for (let k = 0; k < count; k++) {
    n++;
    const [kind, word] = pick(KIND[setting]);
    const name = `${word} ${GIVEN[gi++ % GIVEN.length]}`;
    const units = kind === 'apartment' ? between(2, 4) : kind === 'room' ? between(3, 5) : rnd() < 0.15 ? 2 : 1;
    const cap = kind === 'villa' ? pick([6, 8, 8, 10, 12]) : kind === 'house' ? pick([4, 5, 6, 6, 8]) : kind === 'apartment' ? pick([2, 4, 4, 5]) : 2;
    const bedrooms = Math.max(1, Math.ceil(cap / 2) - (cap >= 10 ? 1 : 0));
    const nightBase = { villa: 520, house: 300, apartment: 150, room: 95 }[kind] + cap * between(18, 40);
    const sea = setting === 'sea', country = setting === 'country';
    const filter = {
      pool: kind === 'villa' ? true : kind === 'room' ? false : rnd() < (country ? 0.6 : 0.3),
      airCondition: rnd() < 0.92,
      parking: setting !== 'town' || rnd() < 0.3,
      pets: rnd() < 0.4,
      heating: rnd() < 0.7,
      internet: true,
      boatMooring: sea && rnd() < 0.3,
      stoneHouses: (kind === 'house' || kind === 'villa') && rnd() < 0.6,
      washingMachine: kind !== 'room',
      dishwasher: kind === 'villa' || (kind === 'house' && rnd() < 0.7),
      babyCrib: rnd() < 0.5,
      beachDistance: sea ? between(1, 6) * 50 : setting === 'town' ? between(3, 12) * 100 : between(2, 15) * 1000,
      centerDistance: setting === 'town' ? between(1, 6) * 100 : between(1, 8) * 1000,
      roomNumbers: bedrooms,
    };
    const yes = (on) => (on ? 'Yes' : 'No');
    const id = `S-${9100 + n}-61`;
    const exterior = [photos[0], photos[1]];
    const inside = [pick(INSIDE), pick(INSIDE), pick(INSIDE)].filter((v, i, a) => a.indexOf(v) === i);
    const img = (url, order, unitNo) => ({ id: `S-${30000 + n * 10 + order}-15`, order, url, ...(unitNo ? {} : {}) });
    const uType = UNIT[kind];
    const perUnit = units > 1 ? Math.max(2, Math.round(cap / units)) : cap;
    const unitList = Array.from({ length: units }, (_, u) => ({
      id: `S-${46000 + n * 10 + u}-61`,
      designationCode: `S${11000 + n}-K${u + 1}`,
      name: units > 1 ? `${uType[1]} ${u + 1}` : null,
      maxPersons: units > 1 ? perUnit + (u === 0 ? 1 : 0) : cap,
      type: uType[1],
      typeId: uType[0],
      images: inside.map((p, i) => img(p, 10 + i)),
      night: units > 1 ? Math.round((nightBase / units) * (u === 0 ? 1.15 : 1)) : nightBase,
    }));
    const discount = rnd() < 0.2 ? pick([0.1, 0.15]) : 0;
    out.push({
      search: {
        id, designationCode: `S${11000 + n}`, name,
        type: kind === 'villa' ? 'Villa' : 'Accommodation', typeId: kind === 'villa' ? 'VILLA' : 'OBJECT',
        location: { destination: dest, destinationID: dest === 'Vrboska, Hvar' ? 'HR_00378' : `S-D${String(n).padStart(3, '0')}`, locationPoint: { latitude: jitter(lat, 0.012), longitude: jitter(lon, 0.016) } },
        images: exterior.map((p, i) => img(p, i + 1)),
        units: unitList,
        discount, // sample only: the API returns calculation.discount / oldTotal when a discount applies
      },
      listing: {
        detailDescription: (DESC[kind][setting] || DESC[kind].town || DESC[kind].sea),
        rooms: Array.from({ length: Math.min(bedrooms, 6) }, (_, r) => ({ name: `Bedroom ${r + 1}`, beds: r === 0 ? pick(['Double bed', 'King-size bed']) : pick(BEDS) })),
        attributeGroups: [
          { id: 'UNIT_GENERAL', name: 'General information', attributes: [
            { id: 'UNIT_GENERAL_CATEGORY', question: 'Star rating', answer: String(kind === 'villa' ? pick([4, 4, 5]) : pick([3, 4, 4])) },
            { id: 'UNIT_GENERAL_BATHROOMS', question: 'Bathrooms', answer: String(Math.max(1, Math.ceil(bedrooms * 0.8))) },
            { id: 'UNIT_GENERAL_SIZE', question: 'Living area', answer: `${between(4, 9) * (kind === 'villa' ? 30 : kind === 'house' ? 20 : 10)} m²` },
          ] },
          { id: 'UNIT_EQUIPMENT', name: 'In the house', attributes: [
            ['Air-conditioning', filter.airCondition], ['Heating', filter.heating], ['Internet', filter.internet], ['Washing machine', filter.washingMachine], ['Dishwasher', filter.dishwasher], ['Baby crib', filter.babyCrib],
          ].map(([q, v], i) => ({ id: `UNIT_EQ_${i}`, question: q, answer: yes(v) })) },
          { id: 'OBJECT_OUTSIDE', name: 'Outside', attributes: [
            ['Pool', filter.pool], ['Parking', filter.parking], ['Boat mooring', filter.boatMooring], ['Built of stone', filter.stoneHouses],
          ].map(([q, v], i) => ({ id: `OBJECT_OUT_${i}`, question: q, answer: yes(v) })) },
          { id: 'OBJECT_DISTANCE', name: 'Distances', attributes: [
            { id: 'OBJECT_DISTANCE_BEACH', question: 'Beach', answer: `${filter.beachDistance} m` },
            { id: 'OBJECT_DISTANCE_CENTER', question: 'Town centre', answer: `${filter.centerDistance} m` },
            { id: 'OBJECT_DISTANCE_MARKET', question: 'Shop', answer: `${between(1, 10) * 100} m` },
            { id: 'OBJECT_DISTANCE_RESTAURANT', question: 'Restaurant', answer: `${between(1, 8) * 100} m` },
          ] },
          { id: 'OBJECT_RULES', name: 'House rules', attributes: [
            { id: 'OBJECT_RULES_CHECKIN', question: 'Check-in', answer: 'from 16:00' },
            { id: 'OBJECT_RULES_CHECKOUT', question: 'Check-out', answer: 'by 10:00' },
            { id: 'OBJECT_RULES_PETS', question: 'Pets', answer: filter.pets ? 'Welcome, on request' : 'Not allowed' },
            { id: 'NEW_OBJECT_SMOKING_PERMITTED', question: 'Smoking', answer: 'Outside only' },
          ] },
        ],
        services: [
          { type: 'MAS', name: 'Tourist tax', amount: 2, per: 'per adult, per night' },
          ...(kind === 'villa' || kind === 'house' ? [{ type: 'MAS', name: 'Final cleaning', amount: kind === 'villa' ? 150 : 90, per: 'once per stay' }] : []),
          ...(filter.pets ? [{ type: 'OAS', name: 'Pet', amount: 10, per: 'per night' }] : []),
          ...(kind === 'villa' ? [{ type: 'OAS', name: 'Pool heating', amount: 40, per: 'per night' }] : []),
        ],
        reservationCancellationPolicy: POLICIES[n % POLICIES.length],
      },
      filter,
      area: { region, riviera, island },
    });
  }
}

fs.writeFileSync(path.join(__dirname, '../content/stays-sample.json'), JSON.stringify(out, null, 1));
console.log(`${out.length} sample stays written`);
