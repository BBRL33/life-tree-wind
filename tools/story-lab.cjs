#!/usr/bin/env node
/* Story lab: run stories through the real pipeline (reader -> tree -> music) without a browser, and measure what comes out.
   node tools/story-lab.cjs <stories.json> <outdir> [--port 8010] [--readers offline,claude] [--only id,id] [--readings dir] [--kept] [--fresh]
   stories.json is a list of {id, title, author, lang, tiny, full, also?: ['chatgpt']}. Each story is read in its tiny and full
   version by every reader. AI readings go through a running Life Tree server (npm start; the server allows 20 readings an hour unless
   READS_PER_HOUR says otherwise) and are kept in <outdir>/readings, or in --readings, so a second run costs nothing. --kept skips any
   AI reading that is not already kept; --fresh reads everything again. For each run it writes a digest (.txt), the tree as a picture (.svg, and .png with rsvg-convert),
   the music (.mid) and the numbers (.json), plus runs.json for the whole set. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const M = require('../dist/model.js'), Mu = require('../dist/music.js'), D = require('../dist/diary.js');

const DARK = ['failure', 'conflict', 'sadness'], BRIGHT = ['success', 'hope', 'friendship'];
function rng(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The same steps the app takes after "Read my story": a reading is its moments plus a plan for the tree and the music.
async function read(text, reader, port) {
  if (reader === 'offline') return { ...D.story(text), model: 'offline' };
  const res = await fetch(`http://localhost:${port}/api/read`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: text.slice(0, 36000), reader }) });
  const data = await res.json();
  if (!res.ok) throw Error(`${reader}: ${res.status} ${data.error || ''}`);
  return { entries: data.entries, model: data.model, mood: data.music?.mood || '',
    plan: { title: data.title, music: data.music, ...(M.TREES[data.tree] ? { tree: data.tree, treeReason: data.treeReason || '' } : { ...D.chooseTree(text, data.entries), treeFallback: true }) } };
}
function build(reading, seed) {
  const design = M.plant(reading.plan), grown = M.grow(design, reading.entries, { node: null, port: 0 }, rng(seed));
  const valid = M.validate(design), lay = M.layout(valid), score = Mu.score(valid, M.leafSteps(lay));
  return { design: valid, grown, lay, score, lost: design.nodes.length - valid.nodes.length };
}

// ---- The tree, measured ----
// Is the title in the language of the text? A rough check: script for Chinese, tell-tale words and letters for an English text.
function titleOff(title, text) {
  if (!title) return false;
  if (/[\u3400-\u9fff]/.test(text)) return !/[\u3400-\u9fff]/.test(title);
  return /[^\x00-\x7f’‘“”–—…]/.test(title) || /\b(der|die|das|und|ein|eine|im|zum|für|aus|vom|ist|mit|le|la|les|des|du|et|une|est|où|el|los|del|na|ze|od|pod|nad)\b/i.test(title);
}
function treeFacts(reading, { design, grown, lay, score }, text = '') {
  const entries = reading.entries, types = {}, threads = new Map();
  // The bar in which each moment is heard, in story order: a moment heard before the one told before it is out of order.
  const heard = [], pool = design.nodes.filter(n => n.note && n.type !== 'branch'); let from = 0;
  for (const e of entries.slice(0, grown.count)) { const i = pool.findIndex((n, k) => k >= from && n.note === (e.text || '').slice(0, 600) && n.type === e.type), n = i >= 0 ? pool[i] : pool.find(n => n.note === (e.text || '').slice(0, 600)); if (i >= 0) from = i + 1; heard.push(n ? score.notes.get(n.id)?.at ?? null : null); }
  const known = heard.filter(x => x !== null), outOfOrder = known.filter((x, i) => i && x < Math.max(...known.slice(0, i))).length, together = known.length - new Set(known).size, sentences = D.split(text).length || 1;
  const texts = entries.map(e => (e.text || '').trim()), repeats = texts.length - new Set(texts).size;
  for (const e of entries) { types[e.type] = (types[e.type] || 0) + 1; const t = String(e.thread || 'life').trim().toLowerCase(); threads.set(t, (threads.get(t) || 0) + 1); }
  const pts = []; for (const item of lay.values()) for (const p of item.paths) for (const q of p) pts.push(q);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y), box = pts.length ? { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) } : { minX: 0, maxX: 0, minY: 0, maxY: 0 };
  // Limbs that pass through each other: two blocks that are not parent, child or siblings and come closer than a pipe's width.
  const dense = p => p.flatMap((v, i) => { if (!i) return [v]; const u = p[i - 1], k = Math.ceil(Math.hypot(v.x - u.x, v.y - u.y) / 6); return Array.from({ length: k }, (_, j) => ({ x: u.x + (v.x - u.x) * (j + 1) / k, y: u.y + (v.y - u.y) * (j + 1) / k })); });
  const items = [...lay.values()].map(item => ({ ...item, paths: item.paths.map(dense) })), related = (a, b) => a.node.parent === b.node.id || b.node.parent === a.node.id || (a.node.parent && a.node.parent === b.node.parent);
  let crossings = 0; const crossed = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (related(a, b)) continue;
    let near = Infinity; for (const pa of a.paths) for (const qa of pa) for (const pb of b.paths) for (const qb of pb) near = Math.min(near, Math.hypot(qa.x - qb.x, qa.y - qb.y));
    if (near < 20) { crossings++; crossed.push([a.node.label, b.node.label, Math.round(near)]); }
  }
  const depth = new Map(); const dep = n => { if (depth.has(n.id)) return depth.get(n.id); const p = design.nodes.find(x => x.id === n.parent), d = p ? dep(p) + 1 : 0; depth.set(n.id, d); return d; };
  design.nodes.forEach(dep);
  const size = M.printSize(design, lay), n = entries.length || 1;
  const bedMiss = design.nodes.filter(node => { try { return !M.bedFit(M.printBounds(node, design.print, M.girth(design, node, design.print, lay)), design.print); } catch { return false; } }).length;
  return { moments: entries.length, grew: grown.count, cut: grown.cut, blocks: design.nodes.length, lostInValidate: 0, types, growthShare: +((types.growth || 0) / n).toFixed(2),
    dark: entries.filter(e => DARK.includes(e.type)).length, bright: entries.filter(e => BRIGHT.includes(e.type)).length,
    threads: [...threads].map(([name, count]) => ({ name, count })), forks: design.nodes.filter(x => x.type === 'branch').length, depth: Math.max(-1, ...depth.values()) + 1,
    intensity: [1, 2, 3].map(k => entries.filter(e => e.intensity === k).length), blooms: ['leaves', 'flowers', 'fruit'].map(b => entries.filter(e => e.bloom === b).length),
    leafVoices: design.nodes.filter(x => x.type === 'leaf').length, heightMm: Math.round(size.height), widthMm: Math.round(box.maxX - box.minX), grams: Math.round(size.grams), crossings, crossed: crossed.slice(0, 6), bedMiss,
    outOfOrder, together, lastHeardLast: known.length ? known[known.length - 1] === Math.max(...known) : true, repeats, perSentence: +(entries.length / sentences).toFixed(2), sentences, titleOff: titleOff(reading.plan.title, text),
    labelsOver28: entries.filter(e => (e.label || '').length > 28).length, emptyText: entries.filter(e => !(e.text || '').trim()).length, box };
}

// ---- The music, measured from the same MIDI file the app plays ----
function parseMidi(bytes) {
  const u32 = a => (bytes[a] << 24 | bytes[a + 1] << 16 | bytes[a + 2] << 8 | bytes[a + 3]) >>> 0, ppq = bytes[12] << 8 | bytes[13], tracks = [], tempos = [];
  let at = 14;
  while (at < bytes.length) {
    const end = at + 8 + u32(at + 4); let i = at + 8, tick = 0, status = 0, program = null; const open = new Map(), notes = [];
    const varlen = () => { let v = 0, b; do { b = bytes[i++]; v = v << 7 | b & 127; } while (b & 128); return v; };
    while (i < end) {
      tick += varlen(); let b = bytes[i];
      if (b === 0xff) { const type = bytes[i + 1]; i += 2; const len = varlen(); if (type === 0x51) tempos.push({ tick, us: bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2] }); i += len; continue; }
      if (b === 0xf0 || b === 0xf7) { i++; i += varlen(); continue; }
      if (b & 128) { status = b; i++; }
      const kind = status & 0xf0, ch = status & 15, d1 = bytes[i++], d2 = kind === 0xc0 || kind === 0xd0 ? 0 : bytes[i++];
      if (kind === 0xc0) program = d1;
      else if (kind === 0x90 && d2 > 0) { const k = ch + ':' + d1; if (!open.has(k)) open.set(k, []); open.get(k).push({ tick, vel: d2 }); }
      else if (kind === 0x80 || kind === 0x90) { const on = open.get(ch + ':' + d1)?.shift(); if (on) notes.push({ pitch: d1, start: on.tick, end: tick, vel: on.vel, ch, program }); }
    }
    tracks.push({ notes: notes.sort((a, b) => a.start - b.start || a.pitch - b.pitch), hung: [...open.values()].reduce((t, l) => t + l.length, 0) }); at = end;
  }
  return { ppq, tracks, tempos };
}
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], noteName = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
// The notes as written in the score, in eighth notes from the start: exact, where the MIDI file is loosened by a few ticks to sound played.
function scoreNotes(s) {
  // Drums have no pitch, so they stay out of the measurements of harmony.
  return s.parts.filter(p => p.kind !== 'drums').map(p => {
    const flat = [], notes = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    for (let b = 0; b < s.bars; b++) { let pos = 0; for (const e of p.bars[b]) { if (e.ps) flat.push({ ps: e.ps, tie: e.tie, b, start: b * 8 + pos, len: e.len, ring: e.ring }); pos += e.len; } }
    for (let i = 0; i < flat.length; i++) {
      const e = flat[i]; if (e.dead) continue; let len = e.len, j = i;
      while (flat[j].tie && flat[j + 1] && flat[j + 1].start === e.start + len && same(flat[j + 1].ps, e.ps)) { j++; len += flat[j].len; flat[j].dead = true; }
      for (const x of e.ps) notes.push({ pitch: Mu.midi(x.p, x.acc, s.key) + 12 * p.shift[e.b], start: e.start, end: e.start + (e.ring || len) });
    }
    return { name: p.name, kind: p.kind, notes };
  });
}
function musicFacts({ design, score: s }) {
  const bytes = Mu.midiFile(s), midi = parseMidi(bytes), E = 1, BAR = 8, parts = scoreNotes(s), played = midi.tracks.slice(1).flatMap(t => t.notes);
  const tonic = Mu.KEYS[s.key].midi % 12, scale = new Set((s.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 10, 9, 11] : [0, 2, 4, 5, 7, 9, 11]).map(x => (x + tonic) % 12));
  const all = parts.flatMap((p, i) => p.notes.map(n => ({ ...n, part: i, kind: p.kind }))), lead = all.filter(n => n.kind === 'voice'), pad = all.filter(n => n.kind === 'pad'), bass = all.filter(n => n.kind === 'bass');
  const overlap = (a, b) => Math.min(a.end, b.end) - Math.max(a.start, b.start), dur = n => n.end - n.start, sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
  const leadTime = sum(lead, dur) || 1;
  // Melody notes held against a note a semitone away (in any octave) for an eighth or longer: the clashes an ear notices.
  let clash = 0, offChord = 0, offScale = 0; const clashes = [];
  for (const n of lead) {
    const others = all.filter(o => o !== n && o.part !== n.part && overlap(n, o) >= E), hit = others.find(o => [1, 11].includes(((n.pitch - o.pitch) % 12 + 12) % 12));
    if (hit) { clash += Math.min(dur(n), overlap(n, hit)); if (clashes.length < 5) clashes.push(`bar ${Math.floor(n.start / BAR) + 1}: ${noteName(n.pitch)} against ${noteName(hit.pitch)} (${parts[hit.part].name})`); }
    const chord = new Set(pad.filter(o => overlap(n, o) > 0).map(o => o.pitch % 12));
    if (chord.size && !chord.has(n.pitch % 12) && dur(n) >= E * 2) offChord += dur(n);
    if (!scale.has(n.pitch % 12) && !chord.has(n.pitch % 12)) offScale += dur(n);
  }
  // Each melodic voice on its own: how it moves.
  const voices = parts.filter(p => p.kind === 'voice' && p.notes.length).map(p => {
    const ns = p.notes, moves = ns.slice(1).map((n, i) => Math.abs(n.pitch - ns[i].pitch)).filter((x, i) => ns[i + 1].start - ns[i].end <= BAR);
    const bars = new Map(); for (const n of ns) { const b = Math.floor(n.start / BAR); bars.set(b, (bars.get(b) || '') + `${n.pitch}@${n.start % BAR}/${dur(n)} `); }
    const rhythm = new Map(); for (const n of ns) { const b = Math.floor(n.start / BAR); rhythm.set(b, (rhythm.get(b) || '') + `${n.start % BAR}/${dur(n)} `); }
    const seen = new Set(); let repeats = 0; for (const v of bars.values()) { if (seen.has(v)) repeats++; seen.add(v); }
    return { name: p.name, notes: ns.length, low: Math.min(...ns.map(n => n.pitch)), high: Math.max(...ns.map(n => n.pitch)), bars: bars.size,
      steps: +(moves.filter(x => x <= 2).length / (moves.length || 1)).toFixed(2), leapsOver7: +(moves.filter(x => x > 7).length / (moves.length || 1)).toFixed(2), leapsOver12: moves.filter(x => x > 12).length,
      repeatedBars: +(repeats / (bars.size || 1)).toFixed(2), rhythms: new Set(rhythm.values()).size, pitches: new Set(ns.map(n => n.pitch)).size };
  });
  // Bars of the story (between the introduction and the close) in which no melodic voice plays at all.
  const storyBars = []; for (let b = s.intro; b < s.coda; b++) storyBars.push(b);
  const silentBars = storyBars.filter(b => !lead.some(n => n.start < (b + 1) * BAR && n.end > b * BAR)).length;
  // Low notes close together turn to mud; many notes at once crowd the ear.
  const low = all.filter(n => n.pitch < 48); let mud = 0;
  for (let i = 0; i < low.length; i++) for (let j = i + 1; j < low.length; j++) { const d = Math.abs(low[i].pitch - low[j].pitch); if (d > 0 && d <= 4 && overlap(low[i], low[j]) >= E * 2) mud++; }
  let thick = 0, slots = 0, soundingVoices = 0;
  for (let t = 0; t < s.bars * BAR; t += E) { const on = all.filter(n => n.start <= t && n.end > t); slots++; if (new Set(on.map(n => n.pitch)).size > 9) thick++; soundingVoices = Math.max(soundingVoices, new Set(on.filter(n => n.kind === 'voice').map(n => n.part)).size); }
  // Two melodic voices together: how much of their shared time is spent a second, a seventh or a tritone apart.
  let together = 0, rough = 0;
  for (let i = 0; i < lead.length; i++) for (let j = i + 1; j < lead.length; j++) { const a = lead[i], b = lead[j]; if (a.part === b.part) continue; const o = overlap(a, b); if (o <= 0) continue; together += o; if ([1, 2, 6, 10, 11].includes(Math.abs(a.pitch - b.pitch) % 12)) rough += o; }
  const pitches = played.map(n => n.pitch), vels = played.map(n => n.vel), trunk = parts.find(p => p.kind === 'voice')?.notes || [];
  return { key: s.key, mode: s.mode, tempo: s.tempo, bars: s.bars, seconds: Math.round(Mu.seconds(s)), voiceCount: s.voices, soundingVoices, notes: all.length, played: played.length, hung: sum(midi.tracks, t => t.hung),
    theme: design.music.theme || null, themeDefault: !design.music.theme, chords: [...new Set(s.harm.flat())].length,
    clash: +(clash / leadTime).toFixed(3), clashes, offChord: +(offChord / leadTime).toFixed(3), offScale: +(offScale / leadTime).toFixed(3), silentBars, storyBars: storyBars.length,
    mud, thick: +(thick / slots).toFixed(3), voicePairsRough: together ? +(rough / together).toFixed(2) : 0, low: Math.min(...pitches), high: Math.max(...pitches), velMin: Math.min(...vels), velMax: Math.max(...vels),
    bassAboveLead: lead.filter(n => bass.some(o => overlap(n, o) > 0 && o.pitch >= n.pitch)).length, voices,
    fingerprint: trunk.slice(0, 48).map((n, i, a) => i ? n.pitch - a[i - 1].pitch : 0).slice(1), bytes };
}

// ---- What a person (or an agent) reads to judge one run ----
function tune(run, id) { const info = run.score.notes.get(id); if (!info) return ''; const s = run.score, show = list => list.map(n => n.p === null ? 'rest' : Mu.label(n.p, n.acc, s.key) + (n.len > 1 ? `·${n.len}` : '')).join(' '); const b = info.at / 8, bars = info.phrase.map((_, k) => b + k); return `bars ${b + 1}-${b + info.bars}, voice ${info.voice + 1}, ${s.tempi[b]} to ${s.tempi[b + info.bars - 1]} bpm, chords ${bars.map(k => (s.harm[k] || []).map(c => Mu.chordName(c, s.key)).join(' ')).join(' | ')}: ${info.phrase.map(show).join(' | ')}`; }
function digest(story, variant, reader, reading, run, tree, music) {
  const L = [], plan = reading.plan, nodes = run.design.nodes, byText = new Map(nodes.filter(n => n.note).map(n => [n.note, n]));
  L.push(`STORY  ${story.title} (${story.author || '?'}) · ${variant} version · reader: ${reader} (${reading.model})`, `TEXT GIVEN (${story[variant].length} characters):`, story[variant], '');
  L.push(`TITLE  ${plan.title || '(none: the app shows "My life tree")'}`, `TREE   ${plan.tree}: ${M.TREES[plan.tree]?.meaning}`, `       reason shown to the user: ${plan.treeReason || '(none)'}${plan.treeFallback ? ' [reader gave no tree; offline rule used]' : ''}`);
  L.push(`MUSIC  key ${Mu.keyName ? Mu.keyName(music.key) : music.key}, ${music.tempo} bpm, mood: ${reading.mood || '(none)'}; theme ${music.theme ? JSON.stringify(music.theme) : '(none given: built-in theme)'}`, '');
  L.push(`MOMENTS (${reading.entries.length})   # type · intensity · bloom · thread · label — text [reason]`);
  reading.entries.forEach((e, i) => { const node = byText.get((e.text || '').slice(0, 600)); L.push(`${String(i + 1).padStart(2)}. ${e.type} · ${e.intensity} · ${e.bloom} · ${e.thread} · "${e.label}" — ${e.text}${e.friend ? ` (friend: ${e.friend})` : ''}${e.reason ? ` [${e.reason}]` : ''}`); if (node && i < run.grown.count) L.push(`      music: ${tune(run, node.id)}`); });
  L.push('', `TREE SHAPE  ${tree.blocks} blocks from ${tree.grew} of ${tree.moments} moments${tree.cut ? ' (STORY CUT SHORT: block limit reached)' : ''}; ${tree.threads.length} threads (${tree.threads.map(t => `${t.name} ${t.count}`).join(', ')}); ${tree.forks} forks; ${tree.depth} blocks from root to the furthest tip; about ${Math.round(tree.heightMm / 10)} cm tall and ${Math.round(tree.widthMm / 10)} cm wide at full size; ${tree.crossings} pairs of limbs crossing. Moments heard out of story order: ${tree.outOfOrder}; moments sharing bars with another: ${tree.together}.`);
  L.push(`MUSIC SHAPE ${music.seconds} s, ${music.bars} bars, ${music.voiceCount} melodic voices (up to ${music.soundingVoices} at once), ${music.chords} different chords. Melody time clashing with a semitone: ${(music.clash * 100).toFixed(1)}%; long notes off the chord: ${(music.offChord * 100).toFixed(1)}%; story bars with no melody: ${music.silentBars} of ${music.storyBars}.`);
  for (const v of music.voices) L.push(`   ${v.name}: ${v.notes} notes over ${v.bars} bars, ${noteName(v.low)} to ${noteName(v.high)}, ${Math.round(v.steps * 100)}% steps, ${Math.round(v.leapsOver7 * 100)}% leaps over a fifth, ${Math.round(v.repeatedBars * 100)}% repeated bars, ${v.rhythms} rhythms.`);
  return L.join('\n') + '\n';
}
function picture(run, title) {
  const { lay, design } = run, items = [...lay.values()], pts = items.flatMap(i => i.paths.flat()), minX = Math.min(...pts.map(p => p.x)) - 60, maxX = Math.max(...pts.map(p => p.x)) + 60, maxY = Math.max(...pts.map(p => p.y)) + 60, esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const body = items.map(item => { const n = item.node, g = M.girth(design, n, design.print, lay), w = Math.max(5, Math.min(30, (typeof g === 'number' ? g : g?.r || g?.in || 8) * 1.2)), col = M.TYPES[n.type].color;
    const lines = item.paths.map(p => `<polyline fill="none" stroke="${col}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" points="${p.map(q => `${q.x.toFixed(1)},${(-q.y).toFixed(1)}`).join(' ')}"/>`).join('');
    const mid = item.paths[0][Math.floor(item.paths[0].length / 2)], bloom = n.bloom && n.bloom !== 'none' ? `<circle cx="${mid.x + 14}" cy="${-mid.y}" r="7" fill="${{ leaves: '#6f9a5b', flowers: '#e7a3b8', fruit: '#d9772e' }[n.bloom]}"/>` : '';
    return lines + bloom + (n.type === 'branch' ? '' : `<text x="${mid.x - 16}" y="${-mid.y}" font-size="15" text-anchor="end" fill="#222">${esc(n.label.slice(0, 22))}</text>`); }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX - 150} ${-maxY} ${maxX - minX + 300} ${maxY + 60}" font-family="Helvetica, Arial, sans-serif"><rect x="${minX - 150}" y="${-maxY}" width="${maxX - minX + 300}" height="${maxY + 60}" fill="#f3f1e8"/>${body}<text x="${minX - 140}" y="40" font-size="20" fill="#284c42">${esc(title)}</text></svg>`;
}

async function main() {
  const args = process.argv.slice(2), flag = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : args[i + 1]; }, [file, out] = args;
  if (!file || !out) { console.error('usage: node tools/story-lab.cjs <stories.json> <outdir> [--port 8010] [--readers offline,claude] [--only id,id] [--readings dir] [--kept] [--fresh]'); process.exit(2); }
  const port = flag('port', 8000), readers = String(flag('readers', 'offline,claude')).split(','), only = flag('only', '') ? String(flag('only')).split(',') : null, fresh = args.includes('--fresh'), kept_only = args.includes('--kept');
  const stories = JSON.parse(fs.readFileSync(file, 'utf8')).filter(s => !only || only.includes(s.id)), cache = flag('readings', path.join(out, 'readings')), runs = [];
  fs.mkdirSync(cache, { recursive: true }); fs.mkdirSync(out, { recursive: true });
  let png = true; try { execFileSync('rsvg-convert', ['--version'], { stdio: 'ignore' }); } catch { png = false; }
  for (const story of stories) for (const variant of ['tiny', 'full']) {
    if (!story[variant]) continue;
    for (const reader of [...readers, ...(variant === 'full' ? story.also || [] : [])]) {
      const name = `${story.id}.${variant}.${reader}`, kept = path.join(cache, name + '.json'), row = { id: story.id, title: story.title, lang: story.lang || 'en', variant, reader, name };
      try {
        let reading;
        if (reader !== 'offline' && kept_only && !fs.existsSync(kept)) continue;
        if (reader !== 'offline' && !fresh && fs.existsSync(kept)) reading = JSON.parse(fs.readFileSync(kept, 'utf8'));
        else { const t0 = Date.now(); reading = await read(story[variant], reader, port); reading.ms = Date.now() - t0; if (reader !== 'offline') fs.writeFileSync(kept, JSON.stringify(reading, null, 1)); }
        if (!reading.entries.length) throw Error('the reader found no moments');
        const run = build(reading, name), tree = treeFacts(reading, run, story[variant]), music = musicFacts(run), bytes = music.bytes; delete music.bytes; tree.lostInValidate = run.lost;
        fs.writeFileSync(path.join(out, name + '.txt'), digest(story, variant, reader, reading, run, tree, music));
        fs.writeFileSync(path.join(out, name + '.svg'), picture(run, `${story.title} · ${variant} · ${reader} · ${reading.plan.tree}`));
        if (png) try { execFileSync('rsvg-convert', ['-h', '900', '-o', path.join(out, name + '.png'), path.join(out, name + '.svg')]); } catch {}
        fs.writeFileSync(path.join(out, name + '.mid'), bytes);
        fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify({ story: { id: story.id, title: story.title, author: story.author, lang: story.lang, text: story[variant] }, reading, design: run.design, tree, music }, null, 1));
        Object.assign(row, { ok: true, chars: story[variant].length, readMs: reading.ms, title2: reading.plan.title, treeKind: reading.plan.tree, treeFallback: !!reading.plan.treeFallback, tree, music });
        console.log(`ok   ${name}: ${tree.moments} moments, ${tree.blocks} blocks, ${reading.plan.tree}, ${music.key} ${music.tempo} bpm, ${music.seconds} s, clash ${(music.clash * 100).toFixed(1)}%`);
      } catch (error) { Object.assign(row, { ok: false, error: error.message }); console.log(`FAIL ${name}: ${error.message}`); }
      runs.push(row);
    }
  }
  const all = path.join(out, 'runs.json'), before = fs.existsSync(all) && only ? JSON.parse(fs.readFileSync(all, 'utf8')).filter(r => !runs.some(x => x.name === r.name)) : [];
  fs.writeFileSync(all, JSON.stringify([...before, ...runs], null, 1));
  console.log(`${runs.filter(r => r.ok).length} of ${runs.length} runs completed; see ${all}`);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { read, build, treeFacts, musicFacts, parseMidi, digest, picture, rng };
