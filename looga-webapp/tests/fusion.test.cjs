const test = require('node:test');
const assert = require('node:assert/strict');
const read = (file) => require('fs').readFileSync(file, 'utf8');
test('navigation publique et largeur du footer', () => {
  const header = read('components/PublicHeader.tsx');
  for (const route of [
    '/tickets',
    '/profile',
    '/favorites',
    '/search',
    '/auth/login',
    '/organisateur',
  ])
    assert.ok(header.includes(route));
  assert.match(header, /city-catalog/);
  assert.doesNotMatch(header, /geolocation/);
  assert.doesNotMatch(read('components/PublicFooter.tsx'), /w-screen/);
});
test('carte sans lieu secret et coeur indépendant', () => {
  const card = read('components/EventCard.tsx');
  assert.match(card, /secretLocation\s*\?\s*['"]Lieu secret/);
  assert.ok(card.indexOf('</Link>') < card.indexOf('<button'));
  assert.match(card, /aria-pressed/);
  assert.match(card, /Prix non renseigné/);
  for (const file of ['EventCard', 'EventCardSkeleton'])
    for (const ratio of ['16/10', '4/5'])
      assert.ok(read('components/' + file + '.tsx').includes(ratio));
});
test('accueil réel, raccourcis et recommandations', () => {
  const page = read('app/page.tsx');
  assert.doesNotMatch(page, /ABIDJAN NE/);
  for (const key of [
    'period=tonight',
    'period=weekend',
    'price=free',
    'cities=Abidjan',
    'C’EST QUOI TON MOOD ?',
    'Événements à découvrir',
  ])
    assert.ok(page.includes(key));
  assert.match(
    read('components/home/Recommendations.tsx'),
    /EventCard portrait/,
  );
});
test('tri stable, prix inconnus et indisponibles en dernier', () => {
  const { comparePrice } = require('../lib/experience/price-order.ts');
  for (const desc of [true, false]) {
    assert.deepEqual(
      [null, 900, 0, null, 100].sort((a, b) => comparePrice(a, b, desc)),
      desc ? [900, 100, 0, null, null] : [0, 100, 900, null, null],
    );
  }
});
test('LOC10 garde les recherches par lieu sur les lieux publics', () => {
  const terms = read('lib/api/events.ts').match(
    /[^\x60]*location_(name|address)\.ilike/g,
  );
  assert.equal(terms.length, 3);
  for (const term of terms) assert.match(term, /is_location_secret.is.false/);
});
