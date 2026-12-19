// Residents' trees: sign-in, private links, nothing listed or changed without the helper, AI kept for helpers.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'life-tree-residents-'));
process.env.DATA_DIR = data; process.env.HELPER_PASSWORD = 'test-helper-pass'; process.env.SESSION_SECRET = 'test-secret';
const Model = require('../dist/model.js');
(async () => {
  const { server } = await import('../server.mjs');
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (p, o = {}) => fetch(base + p, { ...o, headers: { 'content-type': 'application/json', ...o.headers } });
  const design = Model.validate({ ...Model.empty(), title: 'Spring by the river' });
  try {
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
    assert.match(id, /^[A-Za-z0-9_-]{22}$/); assert.ok(link.endsWith(`/?tree=${id}`));
    // The link alone opens the tree and its story, but not the resident's name or the helpers' note.
    const open = await (await call(`/api/trees/${id}`)).json();
    assert.deepEqual(Object.keys(open).sort(), ['design', 'id', 'story']); assert.equal(open.story, 'I grew up by a river.'); assert.equal(open.design.title, 'Spring by the river');
    const full = await (await call(`/api/trees/${id}`, as)).json();
    assert.equal(full.name, 'Margaret L., room 12'); assert.equal(full.story, 'I grew up by a river.');
    assert.match(await (await call(`/api/trees/${id}/qr.svg`)).text(), /^<svg/);
    assert.equal((await call('/api/trees/AAAAAAAAAAAAAAAAAAAAAA')).status, 404);
    assert.equal((await call('/api/trees/..%2F..%2Fsession-secret')).status, 404);
    assert.equal((await call(`/api/trees/${id}`, { method: 'PUT', body: JSON.stringify({ name: 'X', design }) })).status, 401, 'nobody else can change it');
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
