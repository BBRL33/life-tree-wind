// People and their trees: sign-in, private links and codes, optional details kept for helpers, nothing listed or changed without the helper, AI kept for helpers.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'life-tree-people-'));
process.env.DATA_DIR = data; process.env.HELPER_PASSWORD = 'test-helper-pass'; process.env.SESSION_SECRET = 'test-secret';
const Model = require('../dist/model.js');
// Exercise the integration between the shared link and the current editor.
// The story must keep its scene variation, played notes and printable parts.
async function checkSharedStory(call, as, id) {
  const Music = require('../dist/music'), Kit = require('../dist/print-kit');
  const example = require('../dist/examples').find(e => e.id === 'cave-mine');
  const tree = Model.plant(example.plan);
  Model.grow(tree, example.entries, { node: null, port: 0 });
  const saved = await call('/api/trees/' + id, { ...as, method: 'PUT',
    body: JSON.stringify({ person: { name: 'Test reader' }, design: tree, story: example.text }) });
  assert.equal(saved.status, 200);
  const response = await call('/?tree=' + id);
  assert.equal(new URL(response.url).pathname, '/viewer');
  assert.equal(new URL(response.url).searchParams.get('tree'), id);
  const page = await response.text();
  assert(page.includes('src="app.js?') && !page.includes('src="people.js?'));
  const source = await (await call('/app.js')).text();
  const noop = () => {}, inputs = {}, requests = [];
  const editor = { window: {}, M: Model, structuredClone, checkpoint: noop,
    $: key => inputs[key] ??= { value: 'Old draft', classList: {remove:noop}, close:noop, showModal:noop },
    viewer:true, sharedId:id, resident:null, markSaved:noop, choose:noop, showKinds:true, syncKinds:noop, history:[], document:{},
    requestAnimationFrame:noop, frame:noop, fillRanges:noop, syncSegs:noop,
    fetch: (url, options) => { requests.push(url); return call(url, options); },
    reportPlacement: noop, budStates: new Map(), look: noop, windAt: noop, leafLevel: new Map(),
    pulses: [], setView: noop, insets: noop, toast: noop, storyNote: noop,
    renderEntries: noop, updateAll: noop, setMode: mode => { editor.mode = mode; },
    diaryEntries: [{ text: 'Previous reading' }], storyPlan: {}, design: Model.empty() };
  require('node:vm').runInNewContext(source.slice(source.indexOf('window.LifeTree={')), editor);
  const api = editor.window.LifeTree;
  assert(await api.ready, inputs.loadReason?.textContent);
  assert.deepEqual(requests, ['/api/trees/' + id], 'opening a QR link only requests the linked tree');
  const loaded = api.current();
  assert.equal(api.story(), example.text);
  assert.equal(editor.mode, 'story');
  assert(inputs.editMode.hidden,'the public viewer never offers editing');
  assert.equal(editor.selected, null);
  assert.equal(editor.diaryEntries.length, 0);
  assert.equal(editor.storyPlan, null);
  assert.equal(api.budStates, editor.budStates);
  assert.equal(api.reportPlacement, editor.reportPlacement);
  assert.equal(Model.sceneOf(loaded).variant, 'mine');
  const midi = d => Music.midiFile(Music.score(d, Model.leafSteps(Model.layout(d))));
  assert.deepEqual(midi(loaded), midi(tree));
  assert.deepEqual(Kit.parts(loaded).map(p => p.poses), Kit.parts(tree).map(p => p.poses));
}
(async () => {
  const { server } = await import('../server.mjs');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (p, o = {}) => fetch(base + p, { ...o, headers: { 'content-type': 'application/json', ...o.headers } });
  const design = Model.validate({ ...Model.empty(), title: 'Spring by the river' });
  // A tree saved before people had codes or details: it is given a code and keeps its name and note.
  const early = 'EARLYEARLYEARLYEARLY00';
  fs.mkdirSync(path.join(data, 'trees'), { recursive: true });
  fs.writeFileSync(path.join(data, 'trees', `${early}.json`), JSON.stringify({ id: early, name: 'An early friend', note: 'first visit', story: 'Before.', design, made: 1, saved: 1 }));
  try {
    const home = await call('/');
    assert.equal(new URL(home.url).pathname, '/home');
    assert.match(await home.text(), /id="openPeople"/);
    assert.equal(new URL((await call('/index.html')).url).pathname, '/editor');
    for (const path of ['/home','/editor','/viewer','/card','/woods','/parts']) {
      const query = '?tree=abc%2Bxyz&from=print';
      for (const suffix of ['.html', '/']) {
        const redirect = await call(path + suffix + query, { redirect: 'manual' });
        assert.equal(redirect.status, 308);
        assert.equal(redirect.headers.get('location'), path + query);
      }
      const page = await call(path + query);
      assert.equal(page.status, 200);
      assert.match(await page.text(), /<title>Dodona( · |<)/);
    }
    assert.match((await call('/previews/lasttrain.webp')).headers.get('content-type'), /image\/webp/);
    assert.equal((await (await call('/parts/inventory.json')).json()).length,252);
    assert.equal((await call('/parts/L01.bin')).status,200);
    assert.match((await call('/dodona.svg')).headers.get('content-type'), /image\/svg\+xml/);
    const favicon = await call('/favicon.png');
    assert.equal(favicon.status, 200);
    assert.equal(favicon.headers.get('content-type'), 'image/png');
    const png = Buffer.from(await favicon.arrayBuffer());
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [192, 192]);
    const fallback = await call('/favicon.ico');
    assert.equal(fallback.status, 200);
    assert.equal(fallback.headers.get('content-type'), 'image/x-icon');
    assert.equal(Buffer.from(await fallback.arrayBuffer()).readUInt32LE(0), 0x00010000);
    assert.deepEqual(await (await call('/api/helper')).json(), { locked: true, signedIn: false });
    assert.equal((await call('/api/trees')).status, 401, 'the list needs a sign-in');
    assert.equal((await call('/api/trees', { method: 'POST', body: JSON.stringify({ design }) })).status, 401);
    assert.equal((await call('/api/read', { method: 'POST', body: '{}' })).status, 401, 'AI readings need a sign-in');
    assert.equal((await call('/api/helper/sign-in', { method: 'POST', body: JSON.stringify({ password: 'wrong' }) })).status, 401);
    const ok = await call('/api/helper/sign-in', { method: 'POST', body: JSON.stringify({ password: 'test-helper-pass' }) });
    assert.equal(ok.status, 200);
    const cookie = ok.headers.get('set-cookie').split(';')[0], as = { headers: { cookie } };
    assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
    assert.equal((await (await call('/api/helper', as)).json()).signedIn, true);
    assert.equal((await call('/api/trees', { ...as, method: 'POST', headers: { cookie, 'content-type': 'text/plain' }, body: JSON.stringify({ design }) })).status, 415);
    assert.equal((await call('/api/trees', { ...as, method: 'POST', body: JSON.stringify({ person: { email: 'not an email' } }) })).status, 400, 'an email that cannot be one is caught');
    const person = { name: 'Margaret L.', from: 'Cork, Ireland', background: 'Taught school for forty years.', color: '#3f73c4', style: 'russian', music: 'folk', email: 'margaret@example.org', phone: '555 0100', note: 'room 12' };
    const made = await call('/api/trees', { ...as, method: 'POST', body: JSON.stringify({ person: { ...person, style: 'no-such-style', extra: 'dropped' }, story: 'I grew up by a river.', design }) });
    assert.equal(made.status, 201);
    const { id, code, link } = await made.json();
    assert.match(id, /^[A-Za-z0-9_-]{22}$/); assert.match(code, /^[2-9A-HJ-NP-Z]{8}$/); assert.ok(link.endsWith(`/viewer?tree=${id}`));
    // The link alone opens the tree and its story, but nothing about the person.
    const open = await (await call(`/api/trees/${id}`)).json();
    assert.deepEqual(Object.keys(open).sort(), ['code', 'design', 'id', 'story']); assert.equal(open.story, 'I grew up by a river.'); assert.equal(open.design.title, 'Spring by the river');
    // So does the code from the card, however it is typed.
    for (const typed of [code, code.toLowerCase(), `${code.slice(0, 4)}-${code.slice(4)}`, ` ${code.slice(0, 4)} ${code.slice(4)} `]) assert.equal((await (await call(`/api/trees/${encodeURIComponent(typed)}`)).json()).id, id, `the code opens the tree when typed as "${typed}"`);
    const full = await (await call(`/api/trees/${id}`, as)).json();
    assert.deepEqual(full.person, { ...person, style: '' }, 'helpers see the person; an unknown choice is dropped'); assert.equal(full.story, 'I grew up by a river.');
    assert.match(await (await call(`/api/trees/${id}/qr.svg`)).text(), /^<svg/);
    assert.equal((await call('/api/trees/AAAAAAAAAAAAAAAAAAAAAA')).status, 404);
    assert.equal((await call('/api/trees/..%2F..%2Fsession-secret')).status, 404);
    assert.equal((await call(`/api/trees/${id}`, { method: 'PUT', body: JSON.stringify({ person: { name: 'X' }, design }) })).status, 401, 'nobody else can change it');
    await checkSharedStory(call, as, id);
    // Saving the tree again without the person keeps what was known about them.
    assert.equal((await call(`/api/trees/${id}`, { ...as, method: 'PUT', body: JSON.stringify({ design, story: 'More.' }) })).status, 200);
    assert.equal((await (await call(`/api/trees/${id}`, as)).json()).person.name, 'Test reader');
    assert.equal((await call(`/api/trees/${id}`, { ...as, method: 'PUT', body: JSON.stringify({ person: { ...person, name: 'Margaret Lee' }, design }) })).status, 200);
    // Nobody has to give a name: a tree can be started with nothing, before there is a story.
    const quiet = await call('/api/trees', { ...as, method: 'POST', body: '{}' });
    assert.equal(quiet.status, 201);
    const nameless = await quiet.json(), bare = await (await call(`/api/trees/${nameless.code}`, as)).json();
    assert.notEqual(nameless.code, code); assert.equal(bare.person.name, ''); assert.equal(bare.design.nodes.length, 0); assert.equal(bare.story, '');
    const list = await (await call('/api/trees', as)).json();
    assert.equal(list.length, 3); assert.equal(list.find(t => t.id === id).person.name, 'Margaret Lee'); assert.equal(list.find(t => t.id === id).code, code); assert.equal(list.find(t => t.id === nameless.id).blocks, 0);
    const kept = list.find(t => t.id === early);
    assert.match(kept.code, /^[2-9A-HJ-NP-Z]{8}$/); assert.equal(kept.person.name, 'An early friend'); assert.equal(kept.person.note, 'first visit');
    assert.equal((await (await call(`/api/trees/${kept.code}`)).json()).story, 'Before.');
    assert.equal((await call(`/api/trees/${id}`, { method: 'DELETE' })).status, 401);
    assert.equal((await call(`/api/trees/${id}`, { ...as, method: 'DELETE' })).status, 200);
    assert.equal((await call(`/api/trees/${id}`)).status, 404, 'a removed tree no longer opens');
    assert.equal((await call(`/api/trees/${code}`)).status, 404, 'nor does its code');
    assert.ok(fs.existsSync(path.join(data, 'trash', `${id}.json`)), 'but it is kept in trash');
    // Codes cannot be found by trying them: after a dozen wrong ones the address has to wait, even for a right one.
    let status = 404; for (let i = 0; i < 11 && status === 404; i++) status = (await call('/api/trees/ZZZZ-ZZZ' + '23456789ABCD'[i])).status;
    assert.equal(status, 404); assert.equal((await call(`/api/trees/${nameless.code}`)).status, 429, 'guessing is slowed down');
    assert.equal((await call(`/api/trees/${nameless.id}`)).status, 200, 'the link on the card still opens');
    assert.equal((await (await call('/api/helper', { headers: { cookie: 'lt_helper=99999999999999.forged' } })).json()).signedIn, false, 'a forged cookie is refused');
    assert.notEqual((await fetch(base + '/painted/%2E%2E%2F%2E%2E%2Fserver.mjs')).status, 200, 'nothing outside the folders is served');
    console.log('PASS people: sign-in, private links and codes, optional details for helpers only, helpers-only list and AI, removal to trash, slowed guessing');
  } finally { server.close(); fs.rmSync(data, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
