// Residents' trees: sign-in, private links, nothing listed or changed without the helper, AI kept for helpers.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'life-tree-residents-'));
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
    body: JSON.stringify({ name: 'Test reader', design: tree, story: example.text }) });
  assert.equal(saved.status, 200);
  const response = await call('/?tree=' + id);
  assert.equal(new URL(response.url).pathname, '/viewer');
  assert.equal(new URL(response.url).searchParams.get('tree'), id);
  const page = await response.text();
  assert(page.includes('src="app.js?') && !page.includes('src="residents.js?'));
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
  try {
    const home = await call('/');
    assert.equal(new URL(home.url).pathname, '/home');
    assert.match(await home.text(), /id="openResidents"/);
    assert.equal(new URL((await call('/index.html')).url).pathname, '/editor');
    for (const path of ['/home','/editor','/viewer','/card','/woods']) {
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
    assert.match((await call('/dodona.svg')).headers.get('content-type'), /image\/svg\+xml/);
    assert.deepEqual(await (await call('/api/helper')).json(), { locked: true, signedIn: false });
    assert.equal((await call('/api/trees')).status, 401, 'the list needs a sign-in');
    assert.equal((await call('/api/trees', { method: 'POST', body: JSON.stringify({ name: 'A', design }) })).status, 401);
    assert.equal((await call('/api/read', { method: 'POST', body: '{}' })).status, 401, 'AI readings need a sign-in');
    assert.equal((await call('/api/helper/sign-in', { method: 'POST', body: JSON.stringify({ password: 'wrong' }) })).status, 401);
    const ok = await call('/api/helper/sign-in', { method: 'POST', body: JSON.stringify({ password: 'test-helper-pass' }) });
    assert.equal(ok.status, 200);
    const cookie = ok.headers.get('set-cookie').split(';')[0], as = { headers: { cookie } };
    assert.match(ok.headers.get('set-cookie'), /HttpOnly/);
    assert.equal((await (await call('/api/helper', as)).json()).signedIn, true);
    assert.equal((await call('/api/trees', { ...as, method: 'POST', body: JSON.stringify({ name: '', design }) })).status, 400, 'a tree needs a name');
    assert.equal((await call('/api/trees', { ...as, method: 'POST', headers: { cookie, 'content-type': 'text/plain' }, body: JSON.stringify({ name: 'A', design }) })).status, 415);
    const made = await call('/api/trees', { ...as, method: 'POST', body: JSON.stringify({ name: 'Margaret L., room 12', note: 'likes the river', story: 'I grew up by a river.', design }) });
    assert.equal(made.status, 201);
    const { id, link } = await made.json();
    assert.match(id, /^[A-Za-z0-9_-]{22}$/); assert.ok(link.endsWith(`/viewer?tree=${id}`));
    // The link alone opens the tree and its story, but not the resident's name or the helpers' note.
    const open = await (await call(`/api/trees/${id}`)).json();
    assert.deepEqual(Object.keys(open).sort(), ['design', 'id', 'story']); assert.equal(open.story, 'I grew up by a river.'); assert.equal(open.design.title, 'Spring by the river');
    const full = await (await call(`/api/trees/${id}`, as)).json();
    assert.equal(full.name, 'Margaret L., room 12'); assert.equal(full.story, 'I grew up by a river.');
    assert.match(await (await call(`/api/trees/${id}/qr.svg`)).text(), /^<svg/);
    assert.equal((await call('/api/trees/AAAAAAAAAAAAAAAAAAAAAA')).status, 404);
    assert.equal((await call('/api/trees/..%2F..%2Fsession-secret')).status, 404);
    assert.equal((await call(`/api/trees/${id}`, { method: 'PUT', body: JSON.stringify({ name: 'X', design }) })).status, 401, 'nobody else can change it');
    await checkSharedStory(call, as, id);
    assert.equal((await call(`/api/trees/${id}`, { ...as, method: 'PUT', body: JSON.stringify({ name: 'Margaret Lee', design }) })).status, 200);
    const list = await (await call('/api/trees', as)).json();
    assert.equal(list.length, 1); assert.equal(list[0].name, 'Margaret Lee');
    assert.equal((await call(`/api/trees/${id}`, { method: 'DELETE' })).status, 401);
    assert.equal((await call(`/api/trees/${id}`, { ...as, method: 'DELETE' })).status, 200);
    assert.equal((await call(`/api/trees/${id}`)).status, 404, 'a removed tree no longer opens');
    assert.ok(fs.existsSync(path.join(data, 'trash', `${id}.json`)), 'but it is kept in trash');
    assert.equal((await (await call('/api/helper', { headers: { cookie: 'lt_helper=99999999999999.forged' } })).json()).signedIn, false, 'a forged cookie is refused');
    assert.notEqual((await fetch(base + '/painted/%2E%2E%2F%2E%2E%2Fserver.mjs')).status, 200, 'nothing outside the folders is served');
    console.log('PASS residents: sign-in, private links, helpers-only list and AI, removal to trash');
  } finally { server.close(); fs.rmSync(data, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
