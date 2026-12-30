import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spotlight } from '../lib/experience/spotlight.ts';
import { safeRedirect } from '../lib/experience/safeRedirect.ts';
test('Continuité du parcours après identification', () => {
  const local = '/events/123?source=search';
  assert.equal(safeRedirect(local), local);
  for (const url of [
    null,
    'https://example.invalid',
    '//example.invalid',
    '/%2Fexample.invalid',
    '/a%0Db',
  ])
    assert.equal(safeRedirect(url), '/');
});
const now = Date.parse('2027-01-01T12:00:00Z');
const sample = {
  title: 'Fixture',
  image: '/images/fixture.webp',
  href: '/search',
  published: true,
  startsAt: '2027-01-01T12:00:00Z',
  endsAt: '2027-01-02T12:00:00Z',
};
test('Priorité événement éligible', () =>
  assert.equal(spotlight({ id: 1 }, sample, now).kind, 'event'));
test('Sans événement ni source', () =>
  assert.equal(spotlight(undefined), null));
test('Bannière publiée à la borne incluse', () =>
  assert.equal(spotlight(undefined, sample, now).kind, 'editorial'));
for (const [label, patch] of Object.entries({
  expiration: { endsAt: sample.startsAt },
  future: { startsAt: sample.endsAt },
  private: { published: false },
  timezone: { startsAt: '2027-01-01' },
  outside: { href: '//example.invalid' },
  script: { href: 'javascript:void(0)' },
  resource: { image: '/images/../file.svg' },
}))
  test(label, () =>
    assert.equal(spotlight(undefined, { ...sample, ...patch }, now), null),
  );
