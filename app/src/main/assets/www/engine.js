/* Isik motoru: kumanda kodlari, hazir modlar, program derleyici. DOM kullanmaz. */
(function (root) {
'use strict';
const COLORS = {
  red:['Kırmızı','#ff2d3d'], orange:['Turuncu','#ff7a1a'], amber:['Kehribar','#ffb000'], yellow:['Sarı','#ffe524'],
  green:['Yeşil','#21e06b'], lime:['Açık Yeşil','#86f05a'], cyan:['Camgöbeği','#19e3ff'], teal:['Petrol','#10b8a6'],
  blue:['Mavi','#2f6bff'], navy:['Lacivert','#2a2fb8'], purple:['Mor','#8b3dff'], violet:['Eflatun','#b45cff'],
  pink:['Pembe','#ff4fc3'], white:['Beyaz','#f2f6ff']
};
/* NEC 32 bit kodlar. Ayni alt bayt, farkli on ek: k24 = 00FF, k24b = 00F7 (cogu ampul). */
function k24(p){
  const m={BUP:0x00,BDN:0x80,OFF:0x40,ON:0xC0, red:0x20,green:0xA0,blue:0x60,white:0xE0,
    orange:0x30,amber:0x08,yellow:0x28, lime:0x90,cyan:0xB0,teal:0xA8, navy:0x50,purple:0x70,violet:0x48,pink:0x68,
    FLASH:0xD0,STROBE:0xF0,FADE:0xC8,SMOOTH:0xE8};
  const inv={0x00:0xFF,0x80:0x7F,0x40:0xBF,0xC0:0x3F,0x20:0xDF,0xA0:0x5F,0x60:0x9F,0xE0:0x1F,0x30:0xCF,0x08:0xF7,
    0x28:0xD7,0x90:0x6F,0xB0:0x4F,0xA8:0x57,0x50:0xAF,0x70:0x8F,0x48:0xB7,0x68:0x97,0xD0:0x2F,0xF0:0x0F,0xC8:0x37,0xE8:0x17};
  const o={}; for(const k in m) o[k]=(p*65536)+(m[k]*256)+inv[m[k]]; return o;
}
const K44={BUP:0xFF3AC5,BDN:0xFFBA45,POWER:0xFF02FD,PLAY:0xFF827D,
  red:0xFF1AE5,green:0xFF9A65,blue:0xFFA25D,white:0xFF22DD, orange:0xFF0AF5,amber:0xFF38C7,yellow:0xFF18E7,
  lime:0xFFAA55,cyan:0xFF8A75,teal:0xFF9867, navy:0xFF926D,purple:0xFFB24D,violet:0xFF7887,pink:0xFF58A7,
  FLASH:0xFFD02F,STROBE:0xFFF00F,FADE:0xFFE01F,SMOOTH:0xFF609F};
const REMOTES={
  k24:{name:'24 tuşlu (şerit, 00FF)',map:k24(0x00FF)},
  k24b:{name:'24 tuşlu (ampul, 00F7)',map:k24(0x00F7)},
  k44:{name:'44 tuşlu',map:K44}
};
function codeFor(key,cfg){
  if(cfg.overrides && cfg.overrides[key]!=null) return cfg.overrides[key];
  const m=REMOTES[cfg.remote].map;
  if((key==='ON'||key==='OFF') && m[key]==null) return m.POWER;
  return m[key];
}

/* Adim: [renk, sureMs, parlaklik(0..1 veya yok)] */
const S=(c,d,b)=>({c,d,b});
function seq(colors,d,b){return colors.map(c=>S(c,d,b));}
function breathe(color,d,levels){const up=[],n=5;for(let i=0;i<n;i++)up.push(S(color,d,i/(n-1)));
  return up.concat(up.slice(1,-1).reverse());}
function rng(seed){return ()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};}
function random(colors,n,dmin,dmax,seed,bmin){const r=rng(seed),out=[];let last='';
  for(let i=0;i<n;i++){let c;do{c=colors[Math.floor(r()*colors.length)];}while(c===last&&colors.length>1);last=c;
    out.push(S(c,Math.round(dmin+r()*(dmax-dmin)),bmin==null?undefined:bmin+r()*(1-bmin)));}return out;}
const RAINBOW=['red','orange','yellow','green','cyan','blue','purple','pink'];

const MODES=[
 {id:'police',name:'Polis',icon:'🚓',flash:1,steps:()=>[...seq(['red','blue','red','blue'],220),...seq(['red','red'],450),...seq(['blue'],450)]},
 {id:'ambulance',name:'Ambulans',icon:'🚑',flash:1,steps:()=>seq(['red','white','red','white'],260)},
 {id:'fire',name:'İtfaiye',icon:'🚒',flash:1,steps:()=>seq(['red','orange','red','amber'],240)},
 {id:'disco',name:'Disko',icon:'🪩',flash:1,steps:()=>random(RAINBOW,48,200,320,7)},
 {id:'party',name:'Parti',icon:'🎉',flash:1,steps:()=>random(['red','pink','violet','cyan','lime','yellow'],48,180,600,21,0.5)},
 {id:'rainbow',name:'Gökkuşağı',icon:'🌈',steps:()=>seq(RAINBOW,900)},
 {id:'sunset',name:'Gün Batımı',icon:'🌇',steps:()=>[S('yellow',2500,1),S('amber',2500,.75),S('orange',2500,.75),S('red',3000,.5),S('pink',2500,.25),S('purple',3000,.25),S('red',2500,.5),S('orange',2500,.75)]},
 {id:'ocean',name:'Okyanus',icon:'🌊',steps:()=>[S('blue',1400,.5),S('cyan',1400,1),S('teal',1400,.75),S('cyan',1400,.5),S('navy',1800,.25),S('blue',1400,.75)]},
 {id:'forest',name:'Orman',icon:'🌲',steps:()=>[S('green',1800,.75),S('lime',1200,1),S('teal',1800,.5),S('green',1800,.25)]},
 {id:'aurora',name:'Kuzey Işığı',icon:'🌌',steps:()=>[S('green',1500,.25),S('lime',900,.75),S('cyan',1500,1),S('violet',1500,.75),S('purple',1700,.25),S('teal',1500,.5)]},
 {id:'candle',name:'Mum Alevi',icon:'🕯️',steps:()=>random(['orange','amber','orange'],32,200,650,5,0.2)},
 {id:'fireplace',name:'Şömine',icon:'🔥',steps:()=>random(['red','orange','amber'],40,220,800,9,0.3)},
 {id:'lightning',name:'Şimşek',icon:'⚡',flash:1,steps:()=>[S('navy',2500,0),S('white',150,1),S('navy',200,0),S('white',150,1),S('navy',3500,0),S('white',200,.75),S('blue',1800,0)]},
 {id:'heart',name:'Kalp Atışı',icon:'❤️',steps:()=>[S('red',200,1),S('red',180,.25),S('red',200,1),S('red',900,0)]},
 {id:'breathR',name:'Nefes Kırmızı',icon:'🔴',steps:()=>breathe('red',420)},
 {id:'breathB',name:'Nefes Mavi',icon:'🔵',steps:()=>breathe('blue',420)},
 {id:'breathW',name:'Meditasyon 4-4',icon:'🧘',steps:()=>breathe('teal',1000)},
 {id:'breathRGB',name:'Nefes RGB',icon:'💠',steps:()=>[...breathe('red',350),...breathe('green',350),...breathe('blue',350)]},
 {id:'rgb',name:'RGB Geçiş',icon:'🎨',steps:()=>seq(['red','green','blue'],700)},
 {id:'warmcool',name:'Sıcak / Soğuk',icon:'🌗',steps:()=>[S('amber',2500),S('white',2500),S('cyan',2500),S('white',2500)]},
 {id:'romantic',name:'Romantik',icon:'💞',steps:()=>[S('pink',2000,.5),S('red',2400,.25),S('violet',2000,.5),S('red',2400,.75)]},
 {id:'xmas',name:'Yılbaşı',icon:'🎄',steps:()=>[S('red',600),S('green',600),S('red',600),S('green',600),S('white',300),S('amber',500)]},
 {id:'ts',name:'Cyberpunk',icon:'🤖',flash:1,steps:()=>[S('pink',450),S('cyan',450),S('violet',300),S('cyan',150),S('pink',150),S('blue',600)]},
 {id:'traffic',name:'Trafik Lambası',icon:'🚦',steps:()=>[S('red',4000),S('yellow',1200),S('green',4000),S('yellow',1200)]},
 {id:'focus',name:'Odaklanma',icon:'📚',steps:()=>[S('white',20000,1),S('cyan',8000,.75)]},
 {id:'strobe',name:'Strobe',icon:'✨',flash:1,steps:()=>[S('white',150),S('off',150)]},
 {id:'hwfade',name:'Donanım Fade',icon:'🫧',hw:'FADE'},
 {id:'hwsmooth',name:'Donanım Smooth',icon:'🪄',hw:'SMOOTH'}
];

/* Uyanma: once gun dogumu (yavas artan), sonra disko. */
function wakeSteps(style){
  const dawn=[S('red',20000,0),S('red',15000,.25),S('orange',15000,.5),S('amber',15000,.75),S('yellow',15000,1),S('white',10000,1)];
  const party=random(['red','white','blue','yellow','pink','cyan'],40,200,350,3,0.75);
  if(style==='disco') return {intro:[],loop:party};
  if(style==='sunrise') return {intro:dawn,loop:[S('white',1200,1),S('amber',1200,1)]};
  return {intro:dawn,loop:party};
}

/* Adimlari IR kod listesine cevirir. Kumandada mutlak parlaklik yoktur: BUP/BDN ile sayilir. */
function compile(steps,cfg,speed,opt){
  opt=opt||{}; speed=speed||1;
  const N=Math.max(2,cfg.levels||5), gap=cfg.gap||110;
  const toggleOnly=cfg.remote==='k44' && !(cfg.overrides&&cfg.overrides.OFF!=null);
  const lvl=b=>b==null?null:Math.round(Math.max(0,Math.min(1,b))*(N-1));
  /* 44 tuslu kumandada ayri kapatma yok: 'off' adimi en kisik parlakliga cevrilir */
  if(toggleOnly && steps.some(x=>x.c==='off')){
    let pc=(steps.find(x=>x.c!=='off')||{c:'white'}).c;
    steps=steps.map(x=>{if(x.c==='off') return {c:pc,d:x.d,b:0}; pc=x.c; return {c:x.c,d:x.d,b:x.b==null?1:x.b};});
  }
  const usesB=opt.forceBrightness||steps.some(s=>s.b!=null);
  let level=N-1;
  if(usesB){const withB=steps.filter(s=>s.b!=null);level=withB.length?lvl(withB[withB.length-1].b):N-1;}
  if(opt.startLevel!=null) level=opt.startLevel;
  const pre=[codeFor('ON',cfg)];
  if(toggleOnly) pre.length=0;                       /* 44 tuslu: guc tusu ac/kapa, dokunma */
  if(usesB){for(let i=0;i<N;i++)pre.push(codeFor('BDN',cfg));for(let i=0;i<level;i++)pre.push(codeFor('BUP',cfg));}
  let prev=null, off=false;
  /* Dongunun ilk turu ile sonraki turlari ayni olsun diye son renk durumu onceden bilinir */
  if(steps.length && !opt.once){const last=steps[steps.length-1];if(last.c!=='off')prev=last.c;else if(!toggleOnly)off=true;}
  if(off) prev=null;
  const out=steps.map(s=>{
    const codes=[]; let c=s.c, b=s.b;
    if(c==='off'){ if(!off){codes.push(codeFor('OFF',cfg));off=true;} }
    else{
      if(off){codes.push(codeFor('ON',cfg));off=false;prev=null;}
      if(c!==prev){codes.push(codeFor(c,cfg));prev=c;}
      const t=lvl(b);
      if(t!=null){while(level<t){codes.push(codeFor('BUP',cfg));level++;}while(level>t){codes.push(codeFor('BDN',cfg));level--;}}
    }
    const d=Math.max(Math.round(s.d/speed), codes.length*gap, 60);
    return {k:codes,d,c:off?'off':c,b:usesB?level/(N-1):1};
  });
  if(steps.length && !opt.once && steps[0].c!=='off' && out[0].k.indexOf(codeFor(steps[0].c,cfg))<0){
    pre.push(codeFor(steps[0].c,cfg));
  }
  return {pre,loop:out,endLevel:level};
}
function compileMode(mode,cfg,speed){
  if(mode.hw) return {pre:[codeFor(mode.hw,cfg)],loop:[]};
  const p=compile(mode.steps(),cfg,speed); return {pre:p.pre,loop:p.loop};
}
function compileWake(style,cfg){
  const w=wakeSteps(style), N=Math.max(2,cfg.levels||5);
  const a=compile(w.intro,cfg,1,{once:true,forceBrightness:true,startLevel:0});
  const l=compile(w.loop,cfg,1,{forceBrightness:true});
  /* giris -> dongu parlaklik koprusu */
  let lv=w.intro.length?a.endLevel:0; const first=w.loop[w.loop.length-1];
  const target=Math.round((first.b==null?1:first.b)*(N-1)), bridge=[];
  while(lv<target){bridge.push(codeFor('BUP',cfg));lv++;} while(lv>target){bridge.push(codeFor('BDN',cfg));lv--;}
  const intro=a.loop.slice(); if(bridge.length) intro.push({k:bridge,d:bridge.length*(cfg.gap||110),c:'white',b:target/(N-1)});
  return {pre:a.pre,intro,loop:l.loop};
}

const api={COLORS,REMOTES,MODES,codeFor,compile,compileMode,compileWake,wakeSteps};
if(typeof module!=='undefined') module.exports=api; else root.LED=api;
})(this);
