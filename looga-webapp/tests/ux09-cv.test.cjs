const test = require('node:test');
const assert = require('node:assert/strict');
const { groupPoints, publicPoint } = require('../lib/mapGroups.ts');
const {
  paymentReference,
  sessionReference,
  numberedHeading,
} = require('../lib/ux09.ts');
for (const n of [0, 1, 6, 27])
  test('projection ' + n, () => {
    const rows = Array.from({ length: n }, (_, i) => ({
      id: String(i),
      x: 43 + i,
      y: 20,
    }));
    const group = (k) =>
      groupPoints([...rows, ...rows], (r) => ({ x: r.x * k, y: r.y }));
    assert.equal(group(1).length, Number(!!n));
    assert.equal(group(50).length, n);
    assert.deepEqual(
      group(1),
      groupPoints(rows.reverse(), (r) => r),
    );
  });
test('LOC10', () => {
  const ok = { latitude: 5, longitude: -4 };
  assert.ok(publicPoint(ok));
  for (const invalid of [
    { secretLocation: true },
    { latitude: null },
    { latitude: 91 },
    { longitude: -181 },
    { longitude: NaN },
    { latitude: Infinity },
  ])
    assert.ok(!publicPoint({ ...ok, ...invalid }));
});
test('titres éditoriaux', () => {
  for (const v of [
    'Article 2',
    '2. Titre',
    '2.1',
    '2.1 Section',
    '2.1. Détails',
  ])
    assert.ok(numberedHeading(v), v);
  assert.ok(!numberedHeading('Introduction'));
});
test('priorité et espaces', () => {
  for (const [q, v] of [
    ['', ''],
    ['reference=++', ''],
    ['ref=a', 'a'],
    ['reference=+&ref=a', 'a'],
    ['ref=a&reference=b', 'b'],
  ])
    assert.equal(paymentReference(new URLSearchParams(q)), v);
});
test('session inaccessible ou vide', () => {
  global.sessionStorage = {
    getItem() {
      throw Error();
    },
  };
  assert.equal(sessionReference(), '');
  global.sessionStorage = {
    getItem: (key) => (key === 'looga_last_payment_ref' ? ' fixture ' : null),
  };
  assert.equal(sessionReference(), 'fixture');
  delete global.sessionStorage;
});
test('horaires Abidjan et changement d’année', () => {
  const {formatEventHours}=require(process.env.EVENT_TIME_BUILD);
  for (const [time,label] of [['00:00:00','00h'],['16:00:00','16h'],['16:25:00','16h25']])
    assert.equal(formatEventHours({event_date:'2027-01-02',event_time:time,timezone:'Africa/Abidjan'}),label);
  assert.equal(formatEventHours({start_at:'2026-12-31T23:00:00Z',end_at:'2027-01-01T00:35:00Z',timezone:'Africa/Abidjan'}),'23h-00h35');
});
test('contraste texte et boutons',()=>{
  function light(hex){
    const [r,g,b]=hex.match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  }
  for(const [bg,fg] of [['ffffff','bf4119'],['ffffff','a93715'],['ffffff','622cbd'],['f8f7fa','665b70'],['f1e9ff','351850'],['ffffff','b91c1c']])
    assert.ok((light(bg)+.05)/(light(fg)+.05)>=4.5);
});
