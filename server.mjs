// The app's server: serves the app, lets an AI read a diary into Dodona blocks, and keeps each person's tree.
// API keys come only from .env (git-ignored) or the host's settings, and never reach the browser. Listens on localhost unless HOST is set.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { createRequire } from 'node:module';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import QRCode from 'qrcode';
const Music = createRequire(import.meta.url)('./dist/music.js'), Model = createRequire(import.meta.url)('./dist/model.js'), Narrative = createRequire(import.meta.url)('./dist/narrative.js');

try { process.loadEnvFile(new URL('.env', import.meta.url)); } catch { /* no .env: only the offline reader is offered */ }
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, 'dist'), PORT = Number(process.env.PORT) || 8000;
const TYPES = ['growth', 'success', 'failure', 'conflict', 'sadness', 'friendship', 'hope', 'pause', 'leaf'];

// The readers the app offers have names of their own. Which AI service and model stands behind each is set here (or in .env) and nowhere else, so it can be changed without the app or its users knowing a vendor's name.
// READER_SAGE, READER_SCRIBE and READER_SWIFT take "service:model", where service is anthropic, openai or deepseek. The older CLAUDE_MODEL, OPENAI_MODEL and DEEPSEEK_MODEL still set the model.
const SERVICES = {
  anthropic: { ready: () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN), model: () => process.env.CLAUDE_MODEL || 'claude-opus-5-5' },
  openai: { ready: () => !!process.env.OPENAI_API_KEY, model: () => process.env.OPENAI_MODEL || 'gpt-6.3-astra' },
  deepseek: { ready: () => !!process.env.DEEPSEEK_API_KEY, model: () => process.env.DEEPSEEK_MODEL || 'deepseek-flash' },
};
const behind = (setting, fallback) => { const [service, ...rest] = String(setting || fallback).split(':'), s = SERVICES[service] ? service : fallback; return { service: s, model: rest.join(':') || SERVICES[s].model(), ready: SERVICES[s].ready() }; };
const READERS = {
  sage: { label: 'Sage', about: 'The most careful reader.', ...behind(process.env.READER_SAGE, 'anthropic') },
  scribe: { label: 'Scribe', about: 'A second reader, for another view of the same story.', ...behind(process.env.READER_SCRIBE, 'openai') },
  swift: { label: 'Swift', about: 'The quickest reader.', ...behind(process.env.READER_SWIFT, 'deepseek') },
};
// Names used before the readers had their own.
const OLD_NAMES = { claude: 'sage', chatgpt: 'scribe', deepseek: 'swift' };

const SYSTEM = `You are a biographer and a composer. You turn a story (a person's own life, or a tale about someone) into a "life tree" that is also played as music: each event becomes one block of the tree and one two-bar phrase of the score, from roots (earliest) to tips (now).

READ FOR FEELING, NOT FACTS. A personal statement is rarely a list of steady progress. Look for the pressure, doubt, pain, setbacks, people, pride and turning points behind each sentence, and keep them. Split a sentence that holds two moments ("I failed the test, but my coach believed in me" is a failure and a friendship). Keep the story's order: events come in the order the text tells them, never regrouped by theme.

HOW MANY EVENTS. Let the length of the text decide: about one event for every sentence or two, and never more than 30. A story of three or four sentences gives 3 to 6 events. Do not cut a short story into fragments to reach a number, and never use the same words for two events.

USE ONLY WHAT IS WRITTEN. You may recognise the story, the book it retells or its author. Even so, work only from the text in front of you: do not add names, places, quotations or details that the text does not contain.

READ THE WHOLE STORY BEFORE DIVIDING IT. Return analysis first: centralIdea is a specific statement about what this story discovers, never a list of moods. Identify protagonist, desire (external goal and inner need where supported), obstacle, stakes, turningPoint (a consequential choice), resolution and transformation (what belief changes or remains unresolved). Do not invent a happy ending, a motivation or a causal link. Use empty strings for missing facts and questions for the reader to clarify. Include evidence as exact short source quotes mapped to these fields. Choose at most three recurring motifs with an image and its meaning. The arc gives named dramatic phases with role, tension from 0 to 1 and a causal summary. Follow the actual story: quiet stories need not have a violent climax.
For each entry, also return role (setup, desire, pressure, turn, consequence, resolution), tension from 0 to 1 (unresolved pressure, not loudness) and motivation (what drives this act, or empty if unstated). Distinguish an emotional label from a dramatic function. Events should show causes and consequences around the central idea.
The music.composition object explains identity (the central idea expressed in sound), gesture (rising, falling, circling, hesitant, leaping, rocking or marching), development (how that gesture changes at the turning point and returns), and ending (resolved, open or transformed). The one-bar theme must embody that gesture. Ensemble should reflect the story's particular voice and setting, never be assigned solely by language or nationality. Leave space: entry, withdrawal and return of voices should follow the dramatic arc.
The scene.set must express a supported motif or the decisive choice. Related objects share a position. Never supply a prop merely because its keyword appeared. An empty set is preferable when no built object carries the central idea.

LANGUAGE. Write the title, labels, reasons, thread names, treeReason and mood in the language the text is written in. An English retelling of a Russian, German, French or Chinese work gets English, not the language of the original work or of its author.

BLOCK TYPES (choose the one that carries the feeling of the moment):
- growth: steady, mostly neutral progress: starting, learning, routine training. Use sparingly: at most about a third of events. If a moment has a clear feeling, choose that feeling instead.
- success: achievement, being chosen, a result, pride, a personal best.
- failure: losing, falling short, a mistake, rejection, injury, being cut.
- conflict: struggle and tension: pushing through pain, rivalry, arguments, inner conflict, pressure from others or oneself.
- sadness: grief, loneliness, homesickness, missing someone, disappointment that lingers.
- friendship: a bond with someone that matters: a teammate, coach, mentor, friend, family member, a loved animal. Not a bond with a thing or a place.
- hope: looking forward, resolve, recovery, a new start, a dream.
- pause: something stopped, was given up, put on hold or blocked: a silence in the life. Not for a loss, a sacrifice, a death or a decisive act (those are sadness, failure, conflict or success), and never for the story's climax.
- leaf: the person's present-day voice: who they are or what they say now. Use only for the present, usually last.

FOR EACH EVENT ALSO GIVE:
- intensity: 1 (quiet), 2 (clear), 3 (life-changing). It sets the limb's thickness and the music's loudness.
- bloom: what grows on that part of the tree. "fruit" = a result harvested (a medal, admission, a finished race, a record); "flowers" = joy, love, gratitude, beauty; "leaves" = everyday vitality, practice that nourishes; "none" otherwise. Use them generously where they fit.
- label: a short title, at most 28 characters, in the story's language.
- text: the person's own words for this event, quoted from the story (lightly trimmed), in the original language.
- friend: for friendship, the other one's name exactly as the text gives it; otherwise "".
- reason: a few words on why this type fits, in the story's language.
- thread: the part of life this event belongs to, as a short name (for example "rowing", "family", "Maya", "school"). Use exactly the same name for every event of that thread. Each thread grows as its own branch of the tree and its own voice in the music, so find the real threads: usually 2 to 5. The first event's thread is the trunk.

THE KIND OF TREE:
- tree: the one kind of tree this life grows as. Choose by what the whole story is finally about, not by a tree it happens to mention in passing; but if a particular tree is at the heart of the story, choose that one. Weigh all nine. Most stories hold some hardship and some loss; that alone does not make them a pine or a willow. Never invent a detail (water, a garden, a home) to justify the choice.
${Object.entries(Model.TREES).map(([id, tr]) => `  - ${id}: ${tr.meaning}`).join('\n')}
  Match the species to extreme habitats. For a reef choose tideglass, for a volcano choose ember, for acid waste choose litmus, and for the moon or an alien world choose alien.
- treeReason: one short sentence saying why this tree fits this story, about the story and not about trees in general. If the text is told in the first person, speak to the teller as "you"; otherwise speak about the main character by name.

THE MUSIC FOR THE WHOLE STORY:
- title: a short poetic title for the tree, in the language of the text. Not simply the name of the story.
- key: choose by where the story arrives, not only by what it passes through. A story that ends in joy, rescue, reunion, forgiveness, wisdom or a joke is in a major key even if it travels through fear and loss (the dark moments get their own colour from their block types). A story that ends in loss, ruin or unresolved dread is in a minor key. Then choose the colour: C plain, open, innocent; G pastoral, walking; D bright, triumphant; A radiant, youthful; F gentle, homely; Bb warm, noble; Eb solemn, heroic; Am plain folk-like sorrow; Em wistful, restless; Bm lonely, patient; Dm grave, tragic; Gm uneasy, driven; Cm fateful struggle. D minor is not a default: use it only for a story that is truly grave.
- tempo: quarter notes per minute, 50 to 140, matching the story's energy.
- theme: the story's main musical idea, one 4/4 measure in eighth-note units: a list of [step, length] pairs. step is a scale degree relative to the tonic (0 = tonic, 1 = next scale note, -1 = below; from -4 to 7). length is in eighth notes (1 to 6). The lengths must add up to exactly 8. Shape it to this story and no other: first name the story's central gesture (a climb, a fall, a circling, a hesitation, a leap and a sigh, a march, a rocking), then write that contour. Give it a rhythm of its own with long and short notes (a dotted 3+1, a long first note, a held last note, repeated notes), not only even pairs. Do not write the stock arch that rises 0, 2, 4 and steps back down. It will be developed through the piece: raised for successes, inverted for failures, broken up for conflicts, slowed for sadness, reversed and rising for hope.
- mood: a few words describing the music.
- ensemble: who plays it. Choose by the world, the scale and the voice of this story, and weigh all eight: how large is it, how many people, is it public or private, grave or playful, old or modern? Do not choose by a genre label (a fable or a legend is not thereby folk music: a war legend is for an orchestra or a band, a comic tale may be jazz or a band). If the story is itself about making music, choose the ensemble that music is made in. Let the story decide, not habit: a city story is jazz or song; a story of the countryside or a village is folk; a school or a team is band or song; grief is quartet or piano. Two stories of different worlds should not get the same ensemble.
${Object.entries(Music.ENSEMBLES).map(([id, e]) => `  - ${id} (${e.name.toLowerCase()}): ${e.fits}.`).join('\n')}

Also choose the scene the tree stands in, as a picture of the whole story's feeling. Start with the actual setting: downtown streets, apartments and a subway belong in city; a small railway town, village station or rural rail line belongs in town. City evidence takes precedence over the mere presence of a train. City and town are complete built environments with connected streets, paving and buildings: never suggest a skyline or isolated building fragments scattered in a field. A town has two- and three-storey shops and homes beside a station and railway; a city has varied connected blocks around a planted square. If the story plainly belongs at sea, in mountains, in a desert, by a lake or river, or in a courtyard, use that place; otherwise choose by feeling. The season and the sky are the story's emotional weather, weighted toward how it ends: do not leave a story of loss or defeat in summer under a clear sky.
- style (the hand the scene is painted in; vary the style with the era, emotion and references of the story. Choose forest for pure growth, cliff for a hard start above a valley, river for a riverbank or waterfall for a cascade unless a specific setting takes precedence):
${Object.entries(Model.STYLES).map(([id, e]) => `  - ${id}: ${e.fits}.`).join('\n')}
- place:
${Object.entries(Model.PLACES).map(([id, e]) => `  - ${id}: ${e.fits}.`).join('\n')}
- season:
${Object.entries(Model.SEASONS).map(([id, e]) => `  - ${id}: ${e.fits}.`).join('\n')}
- sky:
${Object.entries(Model.SKIES).map(([id, e]) => `  - ${id}: ${e.fits}.`).join('\n')}
- set: choose one meaningful object and at most one quieter companion from the kit below, grounded in the chosen place. A bench or bicycle can belong beside a city pavement; luggage can wait by a town station; a boat belongs beside its shore or pier. City/town architecture already includes buildings, doors, recessed windows, street lighting and paving, and town includes rails and platforms. Do not request city, house, window, doorway, wall, rails or platform as separate parts in these built places. Do not place a skyline, a detached window or a piece of a building in a natural landscape. Choose furniture only when the story needs that deliberate room setting, not merely because the words occur. Use one to four parts in all, in one or two positions, plus one far position only if something truly belongs in the distance. Parts at the same position stand together as one group. Prefer what the ending rests on to what the beginning lists; no shelf because someone owned books, no house because someone had a home, no flag because someone won. Only when the story is itself about two worlds, give each one group, left and right, in different tones. Give each part a position (at) and a tone: the colour the story gives it, or plain. If no object adds meaning to the place, return an empty list.
  parts:
${Object.entries(Model.PARTS).map(([id, e]) => `  - ${id}: ${e.fits}.`).join('\n')}
  at: ${Object.entries(Model.SPOTS).map(([id, e]) => `${id} (${e})`).join('; ')}.
  tone: ${Model.TONES.join(', ')}, or plain.
- picture: the same setting in words, shown to the person as a caption. Write 40 to 80 words of plain English, whatever language the story is in. Say where we are (the country, street, yard or land, and period), consistent with place. For city, describe the connected neighbourhood and its architectural character; for town, describe the low-rise main street and railway station. Name only the one or two objects you chose for the set and where they belong. Give the time of day, weather and light so they agree with season and sky. End with one sentence on the manner of painting that suits how the story is written: its period, tradition and voice (plain and documentary, lyrical, comic, dreamlike, epic), agreeing with style. Do not describe a tree in the middle, any person's face, or any writing.`;

const KEY_IDS = Object.keys(Music.KEYS), BLOOMS = ['none', 'leaves', 'flowers', 'fruit'];
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['analysis', 'title', 'tree', 'treeReason', 'music', 'scene', 'entries'],
  properties: {
    analysis: Narrative.schema,
    title: { type: 'string' }, tree: { type: 'string', enum: Object.keys(Model.TREES) }, treeReason: { type: 'string' },
    music: { type: 'object', additionalProperties: false, required: ['key', 'tempo', 'theme', 'mood', 'ensemble', 'composition'], properties: { composition: Narrative.compositionSchema,
      key: { type: 'string', enum: KEY_IDS }, tempo: { type: 'integer' }, mood: { type: 'string' }, ensemble: { type: 'string', enum: Object.keys(Music.ENSEMBLES) },
      theme: { type: 'array', items: { type: 'array', items: { type: 'integer' } } } } },
    entries: { type: 'array', items: {
      type: 'object', additionalProperties: false, required: ['type', 'label', 'text', 'friend', 'reason', 'intensity', 'bloom', 'thread', 'role', 'tension', 'motivation'],
      properties: { role: {type:'string',enum:Narrative.ROLES}, tension:{type:'number'}, motivation:{type:'string'}, type: { type: 'string', enum: TYPES }, label: { type: 'string' }, text: { type: 'string' }, friend: { type: 'string' }, reason: { type: 'string' }, thread: { type: 'string' }, intensity: { type: 'integer', enum: [1, 2, 3] }, bloom: { type: 'string', enum: BLOOMS } },
    } },
    // The scene comes last, so that it is written with the whole story already read.
    scene: { type: 'object', additionalProperties: false, required: ['style', 'place', 'season', 'sky', 'set', 'picture'], properties: { picture: { type: 'string' }, set: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['part', 'at', 'tone'], properties: { part: { type: 'string', enum: Object.keys(Model.PARTS) }, at: { type: 'string', enum: Object.keys(Model.SPOTS) }, tone: { type: 'string', enum: [...Model.TONES, 'plain'] } } } }, style: { type: 'string', enum: Object.keys(Model.STYLES) }, place: { type: 'string', enum: Object.keys(Model.PLACES) }, season: { type: 'string', enum: Object.keys(Model.SEASONS) }, sky: { type: 'string', enum: Object.keys(Model.SKIES) } } },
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
// Cut a long name at a word or a comma, never mid-word.
const brief = (t, n) => t.length <= n ? t : (t.slice(0, n + 1).replace(/[\s,，、;；]+[^\s,，、;；]*$/, '') || t.slice(0, n));
// A set is kept spare whatever the reader sends: four parts at most, in two positions near the tree and one far off.
function spare(set) { const near = new Set(), far = new Set(), out = []; for (const p of Model.setOf(set)) { const group = p.at.startsWith('far') ? far : near; if (out.length >= 4 || (!group.has(p.at) && group.size >= (group === far ? 1 : 2))) continue; group.add(p.at); out.push(p); } return out; }
function clean(data, source) {
  const list = Array.isArray(data?.entries) ? data.entries : [];
  const entries = list.slice(0, 30).filter(e => e && TYPES.includes(e.type) && typeof e.text === 'string' && e.text.trim())
    .map(e => ({ ...Narrative.event(e), type: e.type, label: String(e.label || e.text).slice(0, 60), text: e.text.slice(0, 600), friend: typeof e.friend === 'string' && e.friend.trim() ? brief(e.friend.trim(), 30) : null, reason: String(e.reason || '').slice(0, 120), intensity: [1, 2, 3].includes(e.intensity) ? e.intensity : 2, bloom: BLOOMS.includes(e.bloom) ? e.bloom : 'none', thread: typeof e.thread === 'string' && e.thread.trim() ? e.thread.trim().slice(0, 30) : 'life' }));
  const m = data?.music || {}, chosen = data?.scene || {}, picture = typeof chosen.picture === 'string' ? chosen.picture.trim().slice(0, 900) : '';
  const special = Model.specialPlace(source) || Model.specialPlace(picture);
  const namedPlace = special || Model.settlementOf(picture) || Model.settlementOf(source) || Model.landscapeOf(source);
  let place = Object.hasOwn(Model.PLACES, chosen.place) ? chosen.place : namedPlace;
  if(special && ['meadow','city','town'].includes(place))place=special;
  if(!Model.PLACES[place]?.land && !['west','waste','apocalypse','liminal','city','town','courtyard','rooftop','cave','orbit','aurora'].includes(place) && (Model.setOf(chosen.set).some(p=>p.part==='city') || place==='meadow' && namedPlace))place=namedPlace||'city';
  const integrated = ['city', 'house', 'window', 'doorway', 'wall', 'rails', 'platform'], built = ['city','town','rooftop'].includes(place);
  const set = Array.isArray(chosen.set) ? spare(Model.setOf(chosen.set).filter(p => (built ? !integrated.includes(p.part) : !['city', 'window', 'doorway', 'wall'].includes(p.part)))) : null;
  const adapted = Model.habitatTree(place);
  return { entries, analysis: Narrative.normalize(data?.analysis, source), title: typeof data?.title === 'string' ? data.title.slice(0, 90) : null,
    tree: adapted || (Object.hasOwn(Model.TREES,data?.tree) ? data.tree : null),
    treeReason: adapted && data?.tree !== adapted ? Model.TREES[adapted].meaning : typeof data?.treeReason === 'string' ? data.treeReason.slice(0, 200) : '',
    music: { composition: Narrative.composition(m.composition), key: KEY_IDS.includes(m.key) ? m.key : null, tempo: Number.isFinite(Number(m.tempo)) ? Math.max(50, Math.min(140, Math.round(Number(m.tempo)))) : null, theme: cleanTheme(m.theme), mood: typeof m.mood === 'string' ? m.mood.slice(0, 120) : '', ensemble: Object.hasOwn(Music.ENSEMBLES, m.ensemble) ? m.ensemble : null },
    scene: { ...Model.sceneDetails(place,source,chosen.sky), ...(Object.hasOwn(Model.STYLES, chosen.style) ? { style: chosen.style } : {}), ...(place ? { place } : {}), ...(Object.hasOwn(Model.SEASONS, chosen.season) ? { season: chosen.season } : {}), ...(Object.hasOwn(Model.SKIES, chosen.sky) ? { sky: chosen.sky } : {}), ...(picture ? { picture } : {}), ...(set ? { set } : {}) } };
}

// What a helper wrote about the person telling the story. It may tip a choice the story leaves open; it is never part of the story.
const teller = about => about ? `\n\nABOUT THE TELLER (written by a helper; it is not part of the story). Never quote it as evidence, never turn it into events, and never let it override what the story itself says. Where the story leaves the music, the painting style or the scene open, let it guide the choice:\n${about}` : '';
async function readWithAnthropic(text, reader, about) {
  const client = new Anthropic();
  const response = await client.beta.messages.create({
    model: READERS[reader].model, max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    system: SYSTEM + teller(about), messages: [{ role: 'user', content: text }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
  });
  if (response.stop_reason === 'refusal') throw Object.assign(new Error('The reader declined to read this story.'), { status: 422 });
  if (response.stop_reason === 'max_tokens') throw Object.assign(new Error('The story is too long to read in one go. Try a shorter part.'), { status: 413 });
  const block = response.content.find(b => b.type === 'text');
  return clean(JSON.parse(block?.text || '{}'), text);
}

async function readWithOpenAICompatible(text, reader, about) {
  const client = READERS[reader].service === 'deepseek' ? new OpenAI({ apiKey: process.env.DEEPSEEK_API_KEY, baseURL: 'https://api.deepseek.com' }) : new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.chat.completions.create({
    model: READERS[reader].model, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: `${SYSTEM}${teller(about)}\nReply with JSON only, matching this JSON Schema:\n${JSON.stringify(SCHEMA)}` }, { role: 'user', content: text }],
  });
  return clean(JSON.parse(response.choices[0]?.message?.content || '{}'), text);
}

function errorStatus(error) {
  if (error instanceof Anthropic.RateLimitError || error?.status === 429) return [429, 'The AI service is busy (rate limited). Try again in a minute.'];
  if (error instanceof Anthropic.AuthenticationError || error?.status === 401) return [401, 'The reader\'s key was rejected. Whoever runs this copy should check .env and restart the server.'];
  if (error instanceof Anthropic.APIConnectionError || error instanceof OpenAI.APIConnectionError) return [502, 'Could not reach the AI service. Check your internet connection.'];
  if (error instanceof SyntaxError) return [502, 'The AI replied with something that was not valid JSON. Try again.'];
  return [error?.status && error.status < 600 ? error.status : 500, error?.message || 'Reading failed.'];
}

// The painter: an image service paints the setting the reader described, once for each picture, and the file is kept (dist/painted/) so the same picture is never paid for twice.
// PAINTER takes "service:model"; only openai is known. The frame is ours and always the same: a wide stage backdrop with a low horizon and an open middle, where the 3D tree will stand.
const PAINTER = (() => { const [service, ...rest] = String(process.env.PAINTER || 'openai').split(':'); return { service, model: rest.join(':') || 'gpt-image-2', ready: service === 'openai' && !!process.env.OPENAI_API_KEY }; })();
const FRAME = 'A very wide backdrop for a stage, seen at eye level with a level camera. The horizon runs straight across at about two fifths of the height from the bottom; below it is open ground that comes toward the viewer. The middle third of the picture is left open, with nothing tall in it, because a real tree will be stood there in front of the backdrop: paint no tree, no person and no writing in the middle. What belongs to the story stands to the left, to the right and in the distance. No frame, no border, no caption, no lettering anywhere. ';
const PAINTS_PER_HOUR = Number(process.env.PAINTS_PER_HOUR) || 12, paints = [], painting = new Map();
async function paint(picture, hints, again) {
  const prompt = FRAME + picture + (hints ? ` ${hints}` : ''), id = createHash('sha256').update(PAINTER.model + prompt + (again || '')).digest('hex').slice(0, 20), rel = `painted/${id}.jpg`, file = path.join(PAINTED, `${id}.jpg`);
  try { await fs.access(file); return rel; } catch { /* not painted yet */ }
  if (painting.has(id)) return painting.get(id);
  const now = Date.now(); while (paints.length && now - paints[0] > 3600000) paints.shift();
  if (paints.length >= PAINTS_PER_HOUR) throw Object.assign(new Error(`This copy has reached its limit of ${PAINTS_PER_HOUR} paintings an hour.`), { status: 429 });
  paints.push(now);
  const job = (async () => { const out = await new OpenAI({ apiKey: process.env.OPENAI_API_KEY }).images.generate({ model: PAINTER.model, prompt, size: '1536x1024', quality: process.env.PAINT_QUALITY || 'medium', output_format: 'jpeg', n: 1 });
    await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, Buffer.from(out.data[0].b64_json, 'base64')); return rel; })().finally(() => painting.delete(id));
  painting.set(id, job); return job;
}

// People and their trees. A helper (Brendan) signs in with HELPER_PASSWORD and starts a tree for each person who shares a story.
// What is kept about the person is all optional: a name or nickname, where they are from, a few words about them, a favourite colour, the picture style and music they like, an email and a phone number. Only signed-in helpers ever see it.
// Each tree gets a long random id (its private link /viewer?tree=id, the QR code on the card) and a short code to type (ABCD-2345). Either opens that one tree and its story; nobody can list the trees without signing in.
// Without HELPER_PASSWORD (a copy run on one's own computer) there is no sign-in and the AI readers stay open, as before.
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(here, 'data'), TREES_DIR = path.join(DATA, 'trees'), TRASH_DIR = path.join(DATA, 'trash');
const PAINTED = process.env.DATA_DIR ? path.join(DATA, 'painted') : path.join(root, 'painted');
const LOCKED = !!process.env.HELPER_PASSWORD;
let SECRET = process.env.SESSION_SECRET;
async function secret() {
  if (SECRET) return SECRET;
  const file = path.join(DATA, 'session-secret');
  try { SECRET = (await fs.readFile(file, 'utf8')).trim(); } catch { SECRET = randomBytes(32).toString('base64url'); await fs.mkdir(DATA, { recursive: true }); await fs.writeFile(file, SECRET, { mode: 0o600 }); }
  return SECRET;
}
const DAYS_SIGNED_IN = 30;
async function sessionToken() { const until = Date.now() + DAYS_SIGNED_IN * 86400000; return `${until}.${createHmac('sha256', await secret()).update(`helper.${until}`).digest('base64url')}`; }
async function signedIn(req) {
  if (!LOCKED) return true;
  const token = /(?:^|;\s*)lt_helper=([^;]+)/.exec(req.headers.cookie || '')?.[1] || '', [until, mac] = token.split('.');
  if (!(Number(until) > Date.now()) || !mac) return false;
  const want = createHmac('sha256', await secret()).update(`helper.${until}`).digest();
  const got = Buffer.from(mac, 'base64url'); return got.length === want.length && timingSafeEqual(got, want);
}
const samePassword = given => { const h = v => createHash('sha256').update(String(v)).digest(); return timingSafeEqual(h(given), h(process.env.HELPER_PASSWORD)); };
const tries = []; // sign-in attempts, to slow down guessing: 10 in 15 minutes
const secure = req => req.headers['x-forwarded-proto'] === 'https' || !!req.socket.encrypted;
const origin = req => process.env.PUBLIC_URL?.replace(/\/$/, '') || `${secure(req) ? 'https' : 'http'}://${req.headers.host}`;
const TREE_ID = /^[A-Za-z0-9_-]{22}$/, CODE_LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', CODE = /^[2-9A-HJ-NP-Z]{8}$/; // no 0, 1, I or O: they are misread on a printed card
const treeFile = id => path.join(TREES_DIR, `${id}.json`);
// A tree saved before people had more than a name keeps that name and note.
async function readTree(id) { if (!TREE_ID.test(id)) return null; try { const t = JSON.parse(await fs.readFile(treeFile(id), 'utf8')); if (!t.person) { t.person = checkedPerson({ name: t.name, note: t.note }); delete t.name; delete t.note; } return t; } catch { return null; } }
async function writeTree(tree) { await fs.mkdir(TREES_DIR, { recursive: true }); const tmp = `${treeFile(tree.id)}.${randomBytes(4).toString('hex')}.tmp`; await fs.writeFile(tmp, JSON.stringify(tree)); await fs.rename(tmp, treeFile(tree.id)); }
// The short codes, read once from the saved trees. A tree saved before codes existed is given one.
let codes = null;
async function codeIndex() {
  if (codes) return codes;
  const found = new Map(); let names = []; try { names = (await fs.readdir(TREES_DIR)).filter(f => f.endsWith('.json')); } catch { /* none yet */ }
  for (const f of names) { const t = await readTree(f.slice(0, -5)); if (!t) continue; if (!CODE.test(t.code || '') || found.has(t.code)) { t.code = newCode(found); await writeTree(t); } found.set(t.code, t.id); }
  return codes = found;
}
function newCode(taken) { for (;;) { const code = [...randomBytes(8)].map(b => CODE_LETTERS[b & 31]).join(''); if (!taken.has(code)) return code; } }
// Wrong codes from one address: 12 in 15 minutes, so the codes cannot be guessed by trying them all.
const guesses = new Map();
function guesser(req) {
  const who = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?', now = Date.now();
  if (guesses.size > 5000) guesses.clear();
  const list = (guesses.get(who) || []).filter(t => now - t < 900000); guesses.set(who, list);
  return { blocked: list.length >= 12, wrong: () => list.push(now) };
}
// The id for what was asked: an id as it is, or a typed code (any case, with or without its dash).
async function treeId(key, req) {
  if (TREE_ID.test(key)) return key;
  const code = String(key).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!CODE.test(code)) return null;
  const g = guesser(req); if (g.blocked) throw Object.assign(new Error('Too many tries. Wait a few minutes.'), { status: 429 });
  const id = (await codeIndex()).get(code); if (!id) g.wrong(); return id || null;
}
async function body(req, limit) { let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > limit) throw Object.assign(new Error('That is too large to save.'), { status: 413 }); } try { return JSON.parse(raw || '{}'); } catch { throw Object.assign(new Error('That could not be read.'), { status: 400 }); } }
const bad = message => Object.assign(new Error(message), { status: 400 });
// Everything about a person is optional. Unknown choices are dropped; an email that cannot be one is refused, so a typing slip is caught while the person is still there.
function checkedPerson(p) {
  const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '', email = text(p?.email, 120);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw bad('That email address does not look right.');
  return { name: text(p?.name, 80), from: text(p?.from, 80), background: text(p?.background, 600), color: /^#[0-9a-f]{6}$/.test(p?.color) ? p.color : '',
    style: Object.hasOwn(Model.STYLES, p?.style) ? p.style : '', music: p?.music === 'solo' || Object.hasOwn(Music.ENSEMBLES, p?.music) ? p.music : '',
    email, phone: text(p?.phone, 40), note: text(p?.note, 300) };
}
function checkedDesign(given) { try { return Model.validate(given); } catch (e) { throw bad(e.message); } }
const checkedStory = story => typeof story === 'string' ? story.slice(0, 60000) : '';
async function trees(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean), key = parts[2], helper = await signedIn(req);
  if (url.pathname === '/api/helper') return send(res, 200, { locked: LOCKED, signedIn: helper });
  if (url.pathname === '/api/helper/sign-in' && req.method === 'POST') {
    if (!LOCKED) return send(res, 200, { signedIn: true });
    const now = Date.now(); while (tries.length && now - tries[0] > 900000) tries.shift();
    if (tries.length >= 10) return send(res, 429, { error: 'Too many tries. Wait a few minutes.' });
    tries.push(now);
    const { password } = await body(req, 2000);
    if (typeof password !== 'string' || !samePassword(password)) return send(res, 401, { error: 'That password is not right.' });
    res.setHeader('set-cookie', `lt_helper=${await sessionToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS_SIGNED_IN * 86400}${secure(req) ? '; Secure' : ''}`);
    return send(res, 200, { signedIn: true });
  }
  if (url.pathname === '/api/helper/sign-out' && req.method === 'POST') { res.setHeader('set-cookie', 'lt_helper=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'); return send(res, 200, { signedIn: false }); }
  if (parts[1] !== 'trees') return false;
  let asked = key || ''; try { asked = decodeURIComponent(asked); } catch { /* not a link or a code */ }
  const id = key ? await treeId(asked, req) : null, link = `${origin(req)}/viewer?tree=${id}`;
  // The QR code and the tree itself open with the link or the code alone: that is what the person is given.
  if (key && parts[3] === 'qr.svg') { if (!id || !await readTree(id)) return send(res, 404, { error: 'No such tree.' }); return send(res, 200, await QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }), 'image/svg+xml'); }
  if (key && req.method === 'GET') { const tree = id && await readTree(id); if (!tree) return send(res, 404, { error: TREE_ID.test(asked) ? 'This tree link is not right, or the tree was taken away.' : 'No tree has that code. Check the card and try again.' }); return send(res, 200, helper ? { ...tree, link } : { id, code: tree.code, design: tree.design, story: tree.story }); }
  if (!helper) return send(res, 401, { error: 'Sign in first.' });
  if (!key && req.method === 'GET') {
    const list = (await Promise.all([...(await codeIndex()).values()].map(readTree))).filter(Boolean).map(t => ({ id: t.id, code: t.code, person: t.person, title: t.design.title, blocks: t.design.nodes.length, saved: t.saved, link: `${origin(req)}/viewer?tree=${t.id}` }));
    return send(res, 200, list.sort((a, b) => b.saved - a.saved));
  }
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'Send JSON.' });
  // A person's tree can be started before there is a story: it is saved empty and grows from there.
  if (!key && req.method === 'POST') { const asked = await body(req, 400000), index = await codeIndex(), tree = { id: randomBytes(16).toString('base64url'), code: newCode(index), person: checkedPerson(asked.person), story: checkedStory(asked.story), design: checkedDesign(asked.design ?? Model.empty()), made: Date.now(), saved: Date.now() }; await writeTree(tree); index.set(tree.code, tree.id); return send(res, 201, { id: tree.id, code: tree.code, link: `${origin(req)}/viewer?tree=${tree.id}` }); }
  const old = id && await readTree(id); if (!old) return send(res, 404, { error: 'No such tree.' });
  if (req.method === 'PUT') { const asked = await body(req, 400000), tree = { ...old, person: asked.person === undefined ? old.person : checkedPerson(asked.person), story: checkedStory(asked.story), design: checkedDesign(asked.design), saved: Date.now() }; await writeTree(tree); return send(res, 200, { id, code: tree.code, link }); }
  // Taking a tree away moves it to trash/ on the server, so a mistake can be undone there.
  if (req.method === 'DELETE') { await fs.mkdir(TRASH_DIR, { recursive: true }); await fs.rename(treeFile(id), path.join(TRASH_DIR, `${id}.json`)); (await codeIndex()).delete(old.code); return send(res, 200, { removed: id }); }
  return send(res, 405, { error: 'Not allowed.' });
}

// A cap on AI readings, so a shared link (for example through ngrok) cannot run up the bill.
const READS_PER_HOUR = Number(process.env.READS_PER_HOUR) || 20, reads = [];

const TYPES_BY_EXT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
// The app's own files are never cached, so a new version is never mixed with an old one. Vendored libraries and the instrument sounds do not change, and are large, so the browser keeps them.
function send(res, status, body, type = 'application/json', cache = 'no-store') { res.writeHead(status, { 'content-type': type, 'cache-control': cache }); res.end(typeof body === 'string' || body instanceof Buffer ? body : JSON.stringify(body)); }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/helper') || url.pathname.startsWith('/api/trees')) { const done = await trees(req, res, url); if (done !== false) return; }
    // On a shared site the AI readers and the painter cost money, so they work only for a signed-in helper.
    const open = await signedIn(req);
    if (url.pathname === '/api/readers') return send(res, 200, Object.entries(READERS).map(([id, r]) => ({ id, label: r.label, about: r.about, ready: r.ready && open, locked: r.ready && !open })));
    if ((url.pathname === '/api/read' || url.pathname === '/api/paint') && !open) return send(res, 401, { error: 'Only a signed-in helper can use the AI readers and the painter here.' });
    if (url.pathname === '/api/read' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 40000) return send(res, 413, { error: 'This story is too long to send at once.' }); }
      const asked = JSON.parse(raw || '{}'), text = asked.text, reader = OLD_NAMES[asked.reader] || asked.reader, about = typeof asked.about === 'string' ? asked.about.trim().slice(0, 700) : '';
      if (typeof text !== 'string' || !text.trim()) return send(res, 400, { error: 'Write a few sentences first.' });
      if (!READERS[reader]?.ready) return send(res, 400, { error: `${READERS[reader]?.label || 'That reader'} is not set up on this copy of the app.` });
      const now = Date.now(); while (reads.length && now - reads[0] > 3600000) reads.shift();
      if (reads.length >= READS_PER_HOUR) return send(res, 429, { error: `This copy has reached its limit of ${READS_PER_HOUR} AI readings an hour.` });
      reads.push(now);
      try {
        // A reading that comes back without its scene (it happens now and then) is asked for once more.
        const go = () => READERS[reader].service === 'anthropic' ? readWithAnthropic(text, reader, about) : readWithOpenAICompatible(text, reader, about), thin = r => !(r.scene?.picture?.length > 40) && !r.scene?.set;
        let result = await go(); if (thin(result) && result.entries.length) result = await go();
        return send(res, 200, { ...result, model: READERS[reader].label });
      } catch (error) { const [status, message] = errorStatus(error); console.error(`[${reader}]`, error?.message || error); return send(res, status, { error: message }); }
    }
    if (url.pathname === '/api/painter') return send(res, 200, { ready: PAINTER.ready && open });
    if (url.pathname === '/api/paint' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 6000) return send(res, 413, { error: 'That picture is too long to paint.' }); }
      const asked = JSON.parse(raw || '{}'), picture = typeof asked.picture === 'string' ? asked.picture.trim().slice(0, 900) : '';
      if (!picture) return send(res, 400, { error: 'There is no picture to paint yet. Read a story first.' });
      if (!PAINTER.ready) return send(res, 400, { error: 'The painter is not set up on this copy of the app.' });
      const hints = [Model.SEASONS[asked.season] && `It is ${Model.SEASONS[asked.season].name.toLowerCase()}.`, Model.TIMES[asked.time] && `Time of day is ${Model.TIMES[asked.time].name.toLowerCase()}.`, Model.WEATHER[asked.weather]?.about || Model.SKIES[asked.sky]?.about, Model.STYLES[asked.style] && asked.style !== 'real' && Model.STYLES[asked.style].about].filter(Boolean).join(' ');
      try { return send(res, 200, { painted: await paint(picture, hints, Number.isInteger(asked.again) && asked.again > 0 ? asked.again : 0) }); }
      catch (error) { const [status, message] = errorStatus(error); console.error('[painter]', error?.message || error); return send(res, status, { error: status === 400 ? 'The painter would not paint this picture. Change the scene or try again.' : message }); }
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'Not found.' });
    // Keep printed and bookmarked links working, including their tree token.
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const target = url.searchParams.has('tree') ? '/viewer' : url.pathname === '/' ? '/home' : '/editor';
      res.writeHead(302, { Location: target + url.search, 'Cache-Control': 'no-store' });
      return res.end();
    }
    const page = /^\/(home|editor|viewer|card|woods|parts)(\.html|\/)?$/.exec(url.pathname);
    if (page?.[2]) {
      res.writeHead(308, { Location: '/' + page[1] + url.search });
      return res.end();
    }
    if (page) url.pathname = ['editor','viewer'].includes(page[1]) ? '/index.html' : '/' + page[1] + '.html';
    const base = url.pathname.startsWith('/painted/') ? PAINTED : root, file = path.normalize(path.join(base, base === root ? (url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)) : decodeURIComponent(url.pathname.slice('/painted/'.length))));
    if (!file.startsWith(base + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
    send(res, 200, await fs.readFile(file), TYPES_BY_EXT[path.extname(file)] || 'application/octet-stream', file.startsWith(path.join(root, 'vendor') + path.sep) ? 'public, max-age=604800' : 'no-store');
  } catch (error) {
    if (error?.status && url.pathname.startsWith('/api/')) return send(res, error.status, { error: error.message });
    if (error?.code !== 'ENOENT') console.error(error);
    send(res, error?.code === 'ENOENT' || error?.code === 'EISDIR' ? 404 : 500, error?.code === 'ENOENT' || error?.code === 'EISDIR' ? 'Not found' : 'Server error', 'text/plain');
  }
});
export { clean, SCHEMA, server };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) server.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`Dodona: http://localhost:${PORT}`);
  console.log(`  People's trees ${LOCKED ? 'need a helper sign-in' : 'open (no HELPER_PASSWORD set)'}, kept in ${DATA}`);
  // Only here, for whoever runs the server, is it said what stands behind each name.
  console.log(`  Painter  ${PAINTER.ready ? `ready (${PAINTER.service}: ${PAINTER.model})` : 'not set up (no key for openai in .env)'}`);
  for (const [id, r] of Object.entries(READERS)) console.log(`  ${r.label.padEnd(8)} ${r.ready ? `ready (${r.service}: ${r.model})` : `not set up (no key for ${r.service} in .env)`}`);
});
