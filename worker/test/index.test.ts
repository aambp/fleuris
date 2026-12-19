import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, simplify } from '../src/index.ts';

const SAMPLE = {
  bestMatch: 'Quercus robur L.',
  results: [
    {
      score: 0.91,
      species: {
        scientificNameWithoutAuthor: 'Quercus robur',
        commonNames: ['Chêne pédonculé', 'Chêne commun'],
        genus: { scientificNameWithoutAuthor: 'Quercus' },
        family: { scientificNameWithoutAuthor: 'Fagaceae' },
      },
      gbif: { id: '2878688' },
    },
    { score: 0.05, species: { scientificNameWithoutAuthor: 'Quercus petraea', commonNames: [], genus: {}, family: {} } },
    { score: 0.02, species: { scientificNameWithoutAuthor: 'Quercus pubescens' } },
    { score: 0.01, species: { scientificNameWithoutAuthor: 'Quercus cerris' } },
  ],
  remainingIdentificationRequests: 498,
};

const ENV = { PLANTNET_API_KEY: 'k' };

function photoRequest(opts: { token?: string; type?: string; organ?: string; method?: string } = {}) {
  const form = new FormData();
  form.append('image', new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: opts.type ?? 'image/jpeg' }), 'p.jpg');
  if (opts.organ) form.append('organ', opts.organ);
  const headers: Record<string, string> = {};
  if (opts.token) headers['x-fleuris-token'] = opts.token;
  return new Request('https://fleuris.test/identify', { method: opts.method ?? 'POST', body: form, headers });
}

test('simplify garde 3 résultats et les champs utiles', () => {
  const out = simplify(SAMPLE);
  assert.equal(out.results.length, 3);
  assert.deepEqual(out.results[0], {
    scientificName: 'Quercus robur',
    commonNames: ['Chêne pédonculé', 'Chêne commun'],
    family: 'Fagaceae',
    genus: 'Quercus',
    score: 0.91,
    gbifId: '2878688',
  });
  assert.equal(out.results[2].family, '');
  assert.equal(out.remaining, 498);
});

test('simplify tolère une réponse vide', () => {
  assert.deepEqual(simplify({}), { results: [], remaining: null });
});

test('identify relaie vers Pl@ntNet avec la clé et la langue fr', async () => {
  let calledUrl = '';
  let organ: FormDataEntryValue | null = null;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    calledUrl = url;
    organ = (init.body as FormData).get('organs');
    return new Response(JSON.stringify(SAMPLE), { status: 200 });
  }) as unknown as typeof fetch;
  const res = await handle(photoRequest({ organ: 'leaf' }), ENV, fakeFetch);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.results[0].commonNames[0], 'Chêne pédonculé');
  const u = new URL(calledUrl);
  assert.equal(u.searchParams.get('api-key'), 'k');
  assert.equal(u.searchParams.get('lang'), 'fr');
  assert.equal(organ, 'leaf');
});

test('organe inconnu remplacé par auto', async () => {
  let organ: FormDataEntryValue | null = null;
  const fakeFetch = (async (_u: string, init: RequestInit) => {
    organ = (init.body as FormData).get('organs');
    return new Response(JSON.stringify(SAMPLE));
  }) as unknown as typeof fetch;
  await handle(photoRequest({ organ: 'racine' }), ENV, fakeFetch);
  assert.equal(organ, 'auto');
});

test('404 Pl@ntNet = aucune plante reconnue', async () => {
  const fakeFetch = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch;
  const res = await handle(photoRequest(), ENV, fakeFetch);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { results: [], remaining: null });
});

test('quota atteint renvoie 429', async () => {
  const fakeFetch = (async () => new Response('{}', { status: 429 })) as unknown as typeof fetch;
  const res = await handle(photoRequest(), ENV, fakeFetch);
  assert.equal(res.status, 429);
});

test('jeton exigé quand APP_TOKEN est défini', async () => {
  const fakeFetch = (async () => new Response(JSON.stringify(SAMPLE))) as unknown as typeof fetch;
  const env = { ...ENV, APP_TOKEN: 'secret' };
  assert.equal((await handle(photoRequest(), env, fakeFetch)).status, 401);
  assert.equal((await handle(photoRequest({ token: 'secret' }), env, fakeFetch)).status, 200);
});

test('refuse les mauvais formats et méthodes', async () => {
  const never = (async () => { throw new Error('ne doit pas être appelé'); }) as unknown as typeof fetch;
  assert.equal((await handle(photoRequest({ type: 'image/gif' }), ENV, never)).status, 415);
  assert.equal((await handle(new Request('https://fleuris.test/identify'), ENV, never)).status, 405);
  assert.equal((await handle(new Request('https://fleuris.test/autre'), ENV, never)).status, 404);
  assert.equal((await handle(photoRequest(), { PLANTNET_API_KEY: '' }, never)).status, 500);
});

test('health répond ok', async () => {
  const res = await handle(new Request('https://fleuris.test/health'), ENV);
  assert.deepEqual(await res.json(), { ok: true });
});
