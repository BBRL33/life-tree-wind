// Cuts MuseScore_General.sf3 down to the instruments Life Tree plays.
// Usage: npm install spessasynth_core, then
//   node tools/trim-soundbank.mjs MuseScore_General.sf3 dist/vendor/soundbank/life-tree.sf3 8 9 12 14 24 40 41 42 43 44 45 46 47 48 49 52 56 60 68 69 70 71 73 75
//   node tools/trim-soundbank.mjs MuseScore_General.sf3 dist/vendor/soundbank/life-tree-piano.sf3 0
import fs from 'node:fs';
import {BasicSoundBank,SoundBankLoader} from 'spessasynth_core';
const [,,src,out,...rest]=process.argv,keep=new Set(rest.map(Number));
await BasicSoundBank.ready;
const buf=fs.readFileSync(src),bank=SoundBankLoader.fromArrayBuffer(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
console.log('presets',bank.presets.length,'instruments',bank.instruments.length,'samples',bank.samples.length);
if(!keep.size){for(const p of bank.presets)if(p.bankMSB===0&&!p.isGMGSDrum)console.log(p.program,p.name);process.exit(0);}
for(const p of [...bank.presets])if(p.bankMSB!==0||p.bankLSB!==0||p.isGMGSDrum||!keep.has(p.program))bank.deletePreset(p);
bank.removeUnusedElements();
console.log('kept',bank.presets.map(p=>p.program+' '+p.name).join(', '),'| samples',bank.samples.length);
const data=bank.writeSF2({});fs.writeFileSync(out,Buffer.from(data));console.log('wrote',out,(data.byteLength/1048576).toFixed(2)+' MB');
