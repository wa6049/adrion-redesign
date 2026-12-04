/* The three Adrion styles, one source for every page.
 *
 * Rules from Tomislav, 4 Dec 2026 (vault: 03 Decisions/2026-12-04 Tier rules):
 *  - Classic keeps the same quality as every Adrion journey: same hotels, same restaurants.
 *    The only difference: no Adrion tour leader travelling with the guests; local guides and a driver instead.
 *  - Signature: an Adrion tour leader with the guests the whole journey. Private chef is optional.
 *  - Reserve: only journeys with a charter, plus a few of the best day trips. Private chef is standard.
 *
 * Prices here are SAMPLES until Tomislav sends the real numbers.
 */

// Reserve is only for journeys with a charter. Proposed from the catalog text (the three
// Land & Sea journeys mention a charter); waiting for Tomislav to confirm, and to name the day trips.
const RESERVE_PROPOSED = ['M12', 'M13', 'M19'];

// Sample prices, per group.
const LEADER_PER_DAY = 380; // Adrion tour leader travelling with the guests
const CHEF_PER_DAY = 450; // private chef, one meal a day
const NIGHT_PP = 260; // extra night per person: the same hotels in every style

const TIERS = {
  classic: {
    name: 'Classic',
    promise: 'The same hotels, restaurants and care as every Adrion journey, with local guides at each place.',
    includes: [
      'The same hand-picked hotels and restaurants as Signature',
      'Private Mercedes-Benz transportation with your driver',
      'Licensed local guides at each place you visit',
      'No Adrion tour leader travelling with you',
    ],
  },
  signature: {
    name: 'Signature',
    promise: 'An Adrion tour leader travels with you for the whole journey.',
    includes: [
      'Everything in Classic',
      'An Adrion tour leader with you every day',
      'A private chef if you would like one',
    ],
  },
  reserve: {
    name: 'Reserve',
    promise: 'Signature, with days on a private charter and a private chef.',
    includes: [
      'Everything in Signature',
      'Days on a private charter, part of the journey',
      'A private chef throughout the journey',
    ],
    note: 'Reserve comes with a private charter, so it is offered on Land & Sea journeys. Confirmed by personal offer.',
  },
};

const ORDER = ['classic', 'signature', 'reserve'];

/* Small marks that carry meaning, not decoration:
   Signature = a route with a person along it (the tour leader), Reserve = a wave (the charter). */
const GLYPH = {
  classic: '',
  signature: '<svg class="ax-tier__glyph" viewBox="0 0 16 8" aria-hidden="true"><circle cx="2" cy="4" r="1.6"/><path d="M4 4h8" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="14" cy="4" r="1.6"/></svg>',
  reserve: '<svg class="ax-tier__glyph" viewBox="0 0 16 8" aria-hidden="true"><path d="M1 5c2-3 3.5-3 5 0s3 3 5 0 3-3 4 0" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>',
};

const tierMark = (t, inline = false) =>
  t ? `<span class="ax-tier ax-tier--${t}${inline ? ' ax-tier--inline' : ''}">${GLYPH[t]}<span class="ax-tier__name">${TIERS[t].name}</span></span>` : '';

module.exports = { TIERS, ORDER, RESERVE_PROPOSED, LEADER_PER_DAY, CHEF_PER_DAY, NIGHT_PP, tierMark };
