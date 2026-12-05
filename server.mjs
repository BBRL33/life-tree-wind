// Local helper server: serves the app and lets an AI read a diary into Life Tree blocks.
// API keys come only from .env (git-ignored) and never reach the browser. Listens on localhost only.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { createRequire } from 'node:module';
const Music = createRequire(import.meta.url)('./dist/music.js'), Model = createRequire(import.meta.url)('./dist/model.js');

try { process.loadEnvFile(new URL('.env', import.meta.url)); } catch { /* no .env: only the offline reader is offered */ }
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist'), PORT = Number(process.env.PORT) || 8000;
const TYPES = ['growth', 'success', 'failure', 'conflict', 'sadness', 'friendship', 'hope', 'pause', 'leaf'];

const READERS = {
  claude: { label: 'Claude', model: process.env.CLAUDE_MODEL || 'claude-opus-5-5', ready: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) },
  chatgpt: { label: 'ChatGPT', model: process.env.OPENAI_MODEL || 'gpt-5.5', ready: !!process.env.OPENAI_API_KEY },
  deepseek: { label: 'DeepSeek', model: process.env.DEEPSEEK_MODEL || 'deepseek-flash', ready: !!process.env.DEEPSEEK_API_KEY },
};

const SYSTEM = `You are a biographer and a composer. You turn a person's life story into a "life tree" that is also played as music: each event becomes one block of the tree and one two-bar phrase of the score, from roots (earliest) to tips (now).

READ FOR FEELING, NOT FACTS. A personal statement is rarely a list of steady progress. Look for the pressure, doubt, pain, setbacks, people, pride and turning points behind each sentence, and keep them. Split a sentence that holds two moments ("I failed the test, but my coach believed in me" is a failure and a friendship). Keep the person's order. Aim for 8 to 30 events.

BLOCK TYPES (choose the one that carries the feeling of the moment):
- growth: steady, mostly neutral progress: starting, learning, routine training. Use sparingly: at most about a third of events. If a moment has a clear feeling, choose that feeling instead.
- success: achievement, being chosen, a result, pride, a personal best.
- failure: losing, falling short, a mistake, rejection, injury, being cut.
- conflict: struggle and tension: pushing through pain, rivalry, arguments, inner conflict, pressure from others or oneself.
- sadness: grief, loneliness, homesickness, missing someone, disappointment that lingers.
- friendship: a bond that matters: a teammate, coach, mentor, friend, family member who shaped them.
- hope: looking forward, resolve, recovery, a new start, a dream.
- pause: something stopped, quit, put on hold or blocked.
- leaf: the person's present-day voice: who they are or what they say now. Use only for the present, usually last.

FOR EACH EVENT ALSO GIVE:
- intensity: 1 (quiet), 2 (clear), 3 (life-changing). It sets the limb's thickness and the music's loudness.
- bloom: what grows on that part of the tree. "fruit" = a result harvested (a medal, admission, a finished race, a record); "flowers" = joy, love, gratitude, beauty; "leaves" = everyday vitality, practice that nourishes; "none" otherwise. Use them generously where they fit.
- label: a short title, at most 28 characters, in the story's language.
- text: the person's own words for this event, quoted from the story (lightly trimmed), in the original language.
- friend: for friendship, the other person's first name if given; otherwise "".
- reason: a few words on why this type fits, in the story's language.
- thread: the part of life this event belongs to, as a short name (for example "rowing", "family", "Maya", "school"). Use exactly the same name for every event of that thread. Each thread grows as its own branch of the tree and its own voice in the music, so find the real threads: usually 2 to 5. The first event's thread is the trunk.

THE KIND OF TREE:
- tree: the one kind of tree this life grows as. Choose by what the whole story is about, not by a tree it happens to mention in passing; but if a particular tree is at the heart of the story, choose that one.
${Object.entries(Model.TREES).map(([id, tr]) => `  - ${id}: ${tr.meaning}`).join('\n')}
- treeReason: one short sentence, in the story's language, saying why this tree fits this person. Speak to them as "you" and about their story, not about trees in general.

THE MUSIC FOR THE WHOLE STORY:
- title: a short poetic title for the tree, in the story's language.
- key: the key that fits the story's arc. Major keys (C, G, D, A, F, Bb, Eb) for a mostly bright story; minor keys (Am, Em, Bm, Dm, Gm, Cm) when struggle carries much of it.
- tempo: quarter notes per minute, 50 to 140, matching the story's energy.
- theme: the story's main musical idea, one 4/4 measure in eighth-note units: a list of [step, length] pairs. step is a scale degree relative to the tonic (0 = tonic, 1 = next scale note, -1 = below; from -4 to 7). length is in eighth notes (1 to 6). The lengths must add up to exactly 8. Shape it to the person: an upward leap for ambition, a steady pulse for endurance, a sigh for longing. It will be developed through the piece: raised for successes, inverted for failures, broken up for conflicts, slowed for sadness, reversed and rising for hope.
- mood: a few words describing the music.`;

const KEY_IDS = Object.keys(Music.KEYS), BLOOMS = ['none', 'leaves', 'flowers', 'fruit'];
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['title', 'tree', 'treeReason', 'music', 'entries'],
  properties: {
    title: { type: 'string' }, tree: { type: 'string', enum: Object.keys(Model.TREES) }, treeReason: { type: 'string' },
    music: { type: 'object', additionalProperties: false, required: ['key', 'tempo', 'theme', 'mood'], properties: {
      key: { type: 'string', enum: KEY_IDS }, tempo: { type: 'integer' }, mood: { type: 'string' },
      theme: { type: 'array', items: { type: 'array', items: { type: 'integer' } } } } },
    entries: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['type', 'label', 'text', 'friend', 'reason', 'intensity', 'bloom', 'thread'],
      properties: { type: { type: 'string', enum: TYPES }, label: { type: 'string' }, text: { type: 'string' }, friend: { type: 'string' }, reason: { type: 'string' }, thread: { type: 'string' }, intensity: { type: 'integer', enum: [1, 2, 3] }, bloom: { type: 'string', enum: BLOOMS } },
    } },
  },
};

// Model output is untrusted: keep only well-formed entries with known types and bounded strings; repair or drop the theme.
function cleanTheme(theme) {
  if (!Array.isArray(theme)) return null;
  const out = []; let total = 0;
  for (const pair of theme) {
    if (!Array.isArray(pair) || total >= 8) continue;
    const step = Math.max(-4, Math.min(7, Math.round(Number(pair[0])))), len = Math.max(1, Math.min(6, Math.round(Number(pair[1])), 8 - total));
    if (Number.isFinite(step) && Number.isFinite(len)) { out.push([step, len]); total += len; }
  }
  if (out.length && total < 8) out[out.length - 1][1] += 8 - total;
  return Music.validTheme(out) ? out : null;
}
function clean(data) {
  const list = Array.isArray(data?.entries) ? data.entries : [];
  const entries = list.slice(0, 30).filter(e => e && TYPES.includes(e.type) && typeof e.text === 'string' && e.text.trim())
    .map(e => ({ type: e.type, label: String(e.label || e.text).slice(0, 60), text: e.text.slice(0, 600), friend: typeof e.friend === 'string' && e.friend.trim() ? e.friend.trim().slice(0, 30) : null, reason: String(e.reason || '').slice(0, 120), intensity: [1, 2, 3].includes(e.intensity) ? e.intensity : 2, bloom: BLOOMS.includes(e.bloom) ? e.bloom : 'none', thread: typeof e.thread === 'string' && e.thread.trim() ? e.thread.trim().slice(0, 30) : 'life' }));
  const m = data?.music || {};
  return { entries, title: typeof data?.title === 'string' ? data.title.slice(0, 90) : null,
    tree: Model.TREES[data?.tree] ? data.tree : null, treeReason: typeof data?.treeReason === 'string' ? data.treeReason.slice(0, 200) : '',
    music: { key: KEY_IDS.includes(m.key) ? m.key : null, tempo: Number.isFinite(Number(m.tempo)) ? Math.max(50, Math.min(140, Math.round(Number(m.tempo)))) : null, theme: cleanTheme(m.theme), mood: typeof m.mood === 'string' ? m.mood.slice(0, 120) : '' } };
}

async function readWithClaude(text) {
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: READERS.claude.model, max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: SYSTEM, messages: [{ role: 'user', content: text }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
  });
  if (response.stop_reason === 'refusal') throw Object.assign(new Error('Claude declined to read this story.'), { status: 422 });
  if (response.stop_reason === 'max_tokens') throw Object.assign(new Error('The story is too long to read in one go. Try a shorter part.'), { status: 413 });
  const block = response.content.find(b => b.type === 'text');
  return clean(JSON.parse(block?.text || '{}'));
}

async function readWithOpenAICompatible(text, reader) {
  const client = reader === 'deepseek' ? new OpenAI({ apiKey: process.env.DEEPSEEK_API_KEY, baseURL: 'https://api.deepseek.com' }) : new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.chat.completions.create({
    model: READERS[reader].model, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: `${SYSTEM}\nReply with JSON only, matching this JSON Schema:\n${JSON.stringify(SCHEMA)}` }, { role: 'user', content: text }],
  });
  return clean(JSON.parse(response.choices[0]?.message?.content || '{}'));
}

function errorStatus(error) {
  if (error instanceof Anthropic.RateLimitError || error?.status === 429) return [429, 'The AI service is busy (rate limited). Try again in a minute.'];
  if (error instanceof Anthropic.AuthenticationError || error?.status === 401) return [401, 'The API key in .env was rejected. Check it and restart the server.'];
  if (error instanceof Anthropic.APIConnectionError || error instanceof OpenAI.APIConnectionError) return [502, 'Could not reach the AI service. Check your internet connection.'];
  if (error instanceof SyntaxError) return [502, 'The AI replied with something that was not valid JSON. Try again.'];
  return [error?.status && error.status < 600 ? error.status : 500, error?.message || 'Reading failed.'];
}

// A cap on AI readings, so a shared link (for example through ngrok) cannot run up the bill.
const READS_PER_HOUR = Number(process.env.READS_PER_HOUR) || 20, reads = [];

const TYPES_BY_EXT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
// The app's own files are never cached, so a new version is never mixed with an old one. Vendored libraries and the instrument sounds do not change, and are large, so the browser keeps them.
function send(res, status, body, type = 'application/json', cache = 'no-store') { res.writeHead(status, { 'content-type': type, 'cache-control': cache }); res.end(typeof body === 'string' || body instanceof Buffer ? body : JSON.stringify(body)); }

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/readers') return send(res, 200, Object.entries(READERS).map(([id, r]) => ({ id, label: `${r.label} · ${r.model}`, ready: r.ready })));
    if (url.pathname === '/api/read' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 40000) return send(res, 413, { error: 'This story is too long to send at once.' }); }
      const { text, reader } = JSON.parse(raw || '{}');
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, { error: 'Write a few sentences first.' });
      if (!READERS[reader]?.ready) return send(res, 400, { error: `No API key for ${READERS[reader]?.label || reader} in .env.` });
      const now = Date.now(); while (reads.length && now - reads[0] > 3600000) reads.shift();
      if (reads.length >= READS_PER_HOUR) return send(res, 429, { error: `This copy has reached its limit of ${READS_PER_HOUR} AI readings an hour.` });
      reads.push(now);
      try {
        const result = reader === 'claude' ? await readWithClaude(text) : await readWithOpenAICompatible(text, reader);
        return send(res, 200, { ...result, model: READERS[reader].model });
      } catch (error) { const [status, message] = errorStatus(error); console.error(`[${reader}]`, error?.message || error); return send(res, status, { error: message }); }
    }
    const file = path.normalize(path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(root + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
    send(res, 200, await fs.readFile(file), TYPES_BY_EXT[path.extname(file)] || 'application/octet-stream', file.startsWith(path.join(root, 'vendor') + path.sep) ? 'public, max-age=604800' : 'no-store');
  } catch (error) { send(res, error?.code === 'ENOENT' ? 404 : 500, error?.code === 'ENOENT' ? 'Not found' : 'Server error', 'text/plain'); }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`Life Tree: http://localhost:${PORT}`);
  for (const [id, r] of Object.entries(READERS)) console.log(`  ${r.label.padEnd(8)} ${r.ready ? `ready (${r.model})` : `no key in .env`}`);
});
