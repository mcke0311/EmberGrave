// Offline checks on the exact mono PCM the browser loads.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const root=new URL('../assets/sound-effects/',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root));
const digest=data=>createHash('sha256').update(data).digest('hex');
const seen=new Map();
function wav(path,rate){
  const b=read(path);
  assert.equal(b.toString('ascii',0,4),'RIFF',path);
  assert.equal(b.toString('ascii',8,16),'WAVEfmt ',path);
  assert.equal(b.readUInt16LE(20),1,path+' linear PCM');
  assert.equal(b.readUInt16LE(22),1,path+' mono');
  assert.equal(b.readUInt32LE(24),rate,path+' sample rate');
  assert.equal(b.readUInt16LE(34),16,path+' sample width');
  const data=b.indexOf('data',36);
  assert.ok(data>=36,path+' sample chunk');
  const bytes=b.readUInt32LE(data+4);
  assert.equal(data+8+bytes,b.length,path+' truncated');
  return b.subarray(data+8);
}

function check(name,cut,rate,ceiling){
  const hash=digest(cut);
  assert.ok(!seen.has(hash),name+' duplicates '+seen.get(hash));
  seen.set(hash,name);
  assert.equal(cut.length%2,0);
  assert.ok(cut.length>=.08*rate*2 && cut.length<=3*rate*2,name+' duration');
  assert.equal(cut.readInt16LE(),0,name+' first sample');
  assert.equal(cut.readInt16LE(cut.length-2),0,name+' last sample');
  let peak=0,squares=0,first=-1;
  for(let i=0;i<cut.length;i+=2){
    const v=cut.readInt16LE(i)/32768;
    peak=Math.max(peak,Math.abs(v));
    squares+=v*v;
    if(first<0 && Math.abs(v)>.003)first=i/2;
  }
  assert.ok(first>=0 && first<rate*.15,name+' delayed onset');
  assert.ok(peak<ceiling && peak>.02,name+' peak '+peak);
  const rms=Math.sqrt(2*squares/cut.length);
  assert.ok(rms>.005 && rms<.18,name+' loudness '+rms);
}
for(const bank of ['interface','world']){
  const samples=wav('foley/'+bank+'.wav',24000);
  const index=JSON.parse(read('foley/'+bank+'.json'));
  let next=0;
  for(const [cue,takes] of Object.entries(index)){
    assert.ok(takes.length>=1,cue+' missing takes');
    if(bank==='interface'||cue.endsWith('Step'))assert.ok(takes.length>=2,cue+' variation');
    for(const [at,duration] of takes){
      const offset=Math.round(at*24000)*2,end=offset+Math.round(duration*24000)*2;
      assert.equal(offset,next,cue+' bank offset');
      assert.ok(end<=samples.length,cue+' out of bounds');
      check(cue+' at '+at,samples.subarray(offset,end),24000,.47);
      next=end+Math.round(.008*24000)*2;
      assert.ok(samples.subarray(end,next).every(x=>!x),cue+' gap');
    }
  }
  assert.equal(next,samples.length,bank+' unindexed audio');
}
for(const folder of ['skills','interactions']){
  const ledger=JSON.parse(read(folder+'/sources.json'));
  for(const [name,meta] of Object.entries(ledger.clips)){
    const path=folder+'/'+name;
    assert.equal(digest(read(path)),meta.sha256,path+' version');
    check(name,wav(path,44100),44100,folder==='skills' ? .6 : .49);
  }
}
check('player death',wav('playerDeath.wav',44100),44100,.83);
console.log('PASS '+seen.size+' distinct cuts, PCM format, offsets, spacing, onsets, headroom and fades.');
