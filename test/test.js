const assert=require('assert');
const L=require('../app/src/main/assets/www/engine.js');
const A=require('../app/src/main/assets/www/analyze.js');
assert.strictEqual(L.codeFor('red',{remote:'k24'}),0xFF20DF);
assert.strictEqual(L.codeFor('red',{remote:'k24b'}),0xF720DF);
assert.strictEqual(L.codeFor('OFF',{remote:'k24b'}),0xF740BF);
assert.strictEqual(L.codeFor('OFF',{remote:'k44'}),0xFF02FD);
for(const remote of ['k24','k24b','k44']){
  const cfg={remote,levels:5,gap:110};
  for(const c of Object.keys(L.COLORS)) assert(L.codeFor(c,cfg)!=null,remote+' '+c);
  for(const m of L.MODES){const p=L.compileMode(m,cfg,4);
    for(const k of p.pre) assert(Number.isInteger(k),m.id);
    for(const s of p.loop){assert(s.k.every(Number.isInteger),m.id);assert(s.d>=s.k.length*110,m.id);}
    /* dongu parlaklik acisindan kaymamali */
    const up=L.codeFor('BUP',cfg),dn=L.codeFor('BDN',cfg);let net=0;
    for(const s of p.loop)for(const k of s.k){if(k===up)net++;if(k===dn)net--;}
    assert.strictEqual(net,0,'drift '+m.id);
  }
  for(const w of ['both','disco','sunrise']){const p=L.compileWake(w,cfg);assert(p.loop.length);}
}
/* 120 BPM sentetik kick */
const rate=44100, x=new Float32Array(rate*10);
for(let t=0.5;t<9.9;t+=0.5){const s=Math.round(t*rate);for(let i=0;i<rate*0.12&&s+i<x.length;i++)x[s+i]+=Math.sin(2*Math.PI*60*i/rate)*Math.exp(-i/(rate*0.04))*0.9;}
const an=A.analyze(x,rate);
const bass=an.beats.filter(b=>b.band==='bass');
let worst=0;for(const b of bass){const k=Math.round((b.t-0.5)/0.5)*0.5+0.5;worst=Math.max(worst,Math.abs(b.t-k));}
console.log('bass vurusu',bass.length,'bpm',an.bpm,'en buyuk sapma ms',Math.round(worst*1000));
assert(bass.length>=18&&bass.length<=20); assert(Math.abs(an.bpm-120)<=3); assert(worst<0.04);
for(const style of ['party','bass','pulse','spectrum']){const e=A.schedule(an,{style,gap:110,levels:5});
  for(let i=1;i<e.length;i++)assert(e[i].t-e[i-1].t>=0.11*e[i-1].keys.length-1e-9,style);assert(e.length>0,style);}
console.log('TUM TESTLER GECTI,',L.MODES.length,'mod');
