// Cuts a General MIDI sound bank down to the instruments Life Tree plays.
// Usage: npm install spessasynth_core, then
//   node tools/trim-soundbank.mjs MuseScore_General.sf3 dist/vendor/soundbank/life-tree.sf3 8 9 12 14 24 40 41 42 43 44 45 46 47 48 49 52 56 60 68 69 70 71 73 75
//   node tools/trim-soundbank.mjs MuseScore_General.sf3 dist/vendor/soundbank/life-tree-piano.sf3 0
//   node tools/trim-soundbank.mjs FluidR3_GM.sf2 dist/vendor/soundbank/life-tree-winds.sf2 57 58 65 66
//   node tools/trim-soundbank.mjs FluidR3_GM.sf2 dist/vendor/soundbank/life-tree-rhythm.sf2 11 26 32 kit32:36,37,44,49,51 kit40:36,44,51 kit48:36,38,57
//   node tools/trim-soundbank.mjs FluidR3_GM.sf2 dist/vendor/soundbank/life-tree-folk.sf2 21 22 74
// A number keeps that instrument. kitN:a,b,c keeps drum kit N with only the drums on those keys, since a whole kit is large.
import fs from 'node:fs';
import {BasicSoundBank,SoundBankLoader} from 'spessasynth_core';
const [,,src,out,...rest]=process.argv,keep=new Set(rest.filter(x=>/^\d+$/.test(x)).map(Number)),kits=new Map(rest.filter(x=>x.startsWith('kit')).map(x=>{const [k,keys='']=x.slice(3).split(':');return [Number(k),keys.split(',').filter(Boolean).map(Number)];}));
await BasicSoundBank.ready;
const buf=fs.readFileSync(src),bank=SoundBankLoader.fromArrayBuffer(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
console.log('presets',bank.presets.length,'instruments',bank.instruments.length,'samples',bank.samples.length);
if(!keep.size&&!kits.size){for(const p of bank.presets)if(p.bankMSB===0)console.log(p.isGMGSDrum?'kit'+p.program:p.program,p.name);process.exit(0);}
for(const p of [...bank.presets])if(p.isGMGSDrum?!kits.has(p.program):p.bankMSB!==0||p.bankLSB!==0||!keep.has(p.program))bank.deletePreset(p);
// Kits share their drums, so a drum is kept if any kept kit plays it.
{const keys=[...kits.values()].flat(),wanted=z=>keys.some(k=>k>=z.keyRange.min&&k<=z.keyRange.max);for(const p of bank.presets)if(p.isGMGSDrum)for(const z of p.zones)for(let i=z.instrument.zones.length-1;i>=0;i--)if(!wanted(z.instrument.zones[i]))z.instrument.deleteZone(i);}
bank.removeUnusedElements();
console.log('kept',bank.presets.map(p=>(p.isGMGSDrum?'kit':'')+p.program+' '+p.name).join(', '),'| samples',bank.samples.length);
const data=await bank.writeSF2({});fs.writeFileSync(out,Buffer.from(data));console.log('wrote',out,(data.byteLength/1048576).toFixed(2)+' MB');
