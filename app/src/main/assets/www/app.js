'use strict';
const N = window.Android || null;               /* yoksa: tarayici onizlemesi */
const $ = s => document.querySelector(s);
const C = LED.COLORS;
const DEF = {remote:'k24',levels:5,gap:110,haptic:true,overrides:{},speeds:{},defSpeed:1,defB:1,
  steps:[{c:'blue',d:600,b:1},{c:'red',d:600,b:0},{c:'orange',d:600,b:.5}],scenes:{},
  sleepMin:15,sleepFade:true,off:{on:false,time:'23:30'},wake:{on:false,time:'08:00',style:'both',min:10,days:[1,2,3,4,5,6,7]},
  sens:60,react:'party',mp3Offset:0};
let cfg; try{cfg=Object.assign({},DEF,JSON.parse(localStorage.getItem('led')||'{}'));}catch(e){cfg=Object.assign({},DEF);}
const save=()=>{try{localStorage.setItem('led',JSON.stringify(cfg));}catch(e){}};
let tab='remote', active=null, cur='blue', level=cfg.levels-1;

/* ---------- donanim koprusu ---------- */
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(e.t);e.t=setTimeout(()=>e.classList.remove('show'),2600);}
function status(t){$('#status').textContent=t;}
function buzz(ms){if(!cfg.haptic)return; if(N)N.haptic(ms||18); else if(navigator.vibrate)navigator.vibrate(ms||18);}
function tx(codes){if(!codes.length)return; if(N)N.send(JSON.stringify(codes)); }
function key(k){const c=LED.codeFor(k,cfg); if(c==null){toast('Bu tuş seçili kumandada yok');return;} tx([c]);}
function paint(c,b){
  const r=document.documentElement.style;
  if(c==='off'){r.setProperty('--lo','.18');return;}
  if(!C[c])return; cur=c;
  r.setProperty('--c',C[c][1]); r.setProperty('--lc',C[c][1]);
  r.setProperty('--c2',`color-mix(in srgb, ${C[c][1]} 55%, ${c==='purple'||c==='violet'?'#2f6bff':'#8b3dff'})`);
  r.setProperty('--lo',String(.35+.65*(b==null?1:b)));
}

/* ---------- calma ---------- */
let simTimer=null, mp3=null, mic=null;
function stopAll(silent){
  if(N){N.stop();N.keepScreenOn(false);} clearTimeout(simTimer); stopMp3(); stopMic(); active=null;
  if(!silent){status('Durduruldu');render();}
}
function play(prog,name,id){
  stopAll(true); active=id; status('▶ '+name);
  if(N) N.play(JSON.stringify(prog));
  if(!prog.loop.length){return;}
  /* arayuz ayni zamanlamayla renkleri gosterir */
  let i=0, q=(prog.intro||[]).slice();
  (function tick(){const s=q.length?q.shift():prog.loop[i++%prog.loop.length];paint(s.c,s.b);simTimer=setTimeout(tick,s.d);})();
}
function runMode(m){
  const sp=cfg.speeds[m.id]||cfg.defSpeed;
  play(LED.compileMode(m,cfg,sp),m.name,m.id);
  if(m.flash) toast('Yanıp sönen ışık: ışığa duyarlı epilepsisi olan varsa kullanma.');
}
function customProg(){return LED.compile(cfg.steps.map(s=>({c:s.c,d:s.d,b:s.b})),cfg,1,{forceBrightness:true});}

/* ---------- ekranlar ---------- */
const card=(title,body)=>`<section class="card glass"><h2>${title}</h2>${body}</section>`;
const range=(id,label,min,max,step,val,unit)=>`<label class="l"><span>${label}</span><span id="${id}v">${val}${unit||''}</span></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" data-u="${unit||''}">`;
const sw=(id,on)=>`<button class="sw ${on?'on':''}" id="${id}"></button>`;
function onRange(id,fn){const e=$('#'+id);if(!e)return;e.oninput=()=>{$('#'+id+'v').textContent=e.value+e.dataset.u;fn(+e.value);save();};}

const VIEWS={
remote(m){
  m.innerHTML=card('Güç ve parlaklık',`<div class="grid g4">
    <button class="pill glass" data-k="ON">Aç</button><button class="pill glass" data-k="OFF">Kapat</button>
    <button class="pill glass" data-k="BDN">☼ −</button><button class="pill glass" data-k="BUP">☀ +</button></div>`)
  +card('Renkler',`<div class="grid g4">${Object.keys(C).map(k=>`<button class="key ${k===cur?'sel':''}" style="--k:${C[k][1]}" data-col="${k}" aria-label="${C[k][0]}"></button>`).join('')}</div><p class="hint" id="cname">${C[cur][0]}</p>`)
  +card('Kumandanın kendi efektleri',`<div class="grid g4">${['FLASH','STROBE','FADE','SMOOTH'].map(k=>`<button class="pill glass" data-k="${k}">${k[0]+k.slice(1).toLowerCase()}</button>`).join('')}</div>`);
  m.querySelectorAll('[data-col]').forEach(b=>b.onclick=()=>{stopAll(true);const k=b.dataset.col;key(k);paint(k,level/(cfg.levels-1));status(C[k][0]);
    m.querySelectorAll('.key').forEach(x=>x.classList.toggle('sel',x===b));$('#cname').textContent=C[k][0];});
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;stopAll(true);key(k);
    if(k==='BUP')level=Math.min(cfg.levels-1,level+1); if(k==='BDN')level=Math.max(0,level-1);
    paint(k==='OFF'?'off':cur,level/(cfg.levels-1));status(b.textContent);});
},
modes(m){
  m.innerHTML=`<div class="grid g2">${LED.MODES.map((x,i)=>{
    const cols=x.hw?['red','green','blue','purple']:[...new Set(x.steps().map(s=>s.c))].filter(c=>c!=='off').slice(0,6);
    const sp=cfg.speeds[x.id]||cfg.defSpeed;
    return `<div class="card glass mode ${active===x.id?'act':''}" style="margin:0;animation-delay:${Math.min(i*25,300)}ms" data-m="${x.id}">
    <button data-run style="width:100%;text-align:left"><span class="ic">${x.icon}</span><b>${x.name}</b><div class="strip">${cols.map(c=>`<span style="background:${C[c][1]}"></span>`).join('')}</div></button>
    ${x.hw?'<p class="hint">Hızı kumanda belirler</p>':`<label class="l"><span>Hız</span><span>${sp}x</span></label><input type="range" min="0.25" max="4" step="0.25" value="${sp}">`}</div>`;}).join('')}</div>`;
  m.querySelectorAll('[data-m]').forEach(el=>{const x=LED.MODES.find(q=>q.id===el.dataset.m);
    el.querySelector('[data-run]').onclick=()=>{runMode(x);m.querySelectorAll('.mode').forEach(q=>q.classList.toggle('act',q===el));};
    const r=el.querySelector('input'); if(r){r.oninput=()=>{r.previousElementSibling.lastChild.textContent=r.value+'x';};
      r.onchange=()=>{cfg.speeds[x.id]=+r.value;save();if(active===x.id)runMode(x);};}});
},
custom(m){
  m.innerHTML=card('Kendi animasyonun',`<p class="hint">☰ tutamacından sürükleyerek sırala. Her adımın rengi, süresi ve parlaklığı ayrı.</p><div id="steps"></div>
   <div class="row"><button class="pill glass grow" id="add">+ Adım ekle</button><button class="pill pri grow" id="run">▶ Oynat</button></div>`)
  +card('Sahneler',`<div class="row"><input type="text" id="sname" class="grow" placeholder="Sahne adı"><button class="pill glass" id="ssave">Kaydet</button></div>
   <div class="row" id="scenes" style="margin-top:10px"></div>`);
  drawSteps(); drawScenes();
  $('#add').onclick=()=>{cfg.steps.push({c:'green',d:600,b:1});save();drawSteps();};
  $('#run').onclick=()=>{if(!cfg.steps.length)return toast('Önce adım ekle');play(customProg(),'Özel animasyon','custom');};
  $('#ssave').onclick=()=>{const n=$('#sname').value.trim();if(!n)return toast('Sahneye bir ad ver');cfg.scenes[n]=JSON.parse(JSON.stringify(cfg.steps));save();drawScenes();};
},
music(m){
  m.innerHTML=card('Canlı tepki',`<p class="hint">Spotify'da şarkıyı başlat, buraya dön ve “Telefonun sesi”ni aç. Sinyal gelmezse mikrofon kullanılır.</p>
    <div class="grid g2"><button class="pill ${active==='sys'?'pri':'glass'}" id="sys">🎧 Telefonun sesi</button><button class="pill ${active==='mic'?'pri':'glass'}" id="micb">🎤 Dış sesler</button></div>
    <label class="l"><span>Tepki tarzı</span></label><select id="react" style="width:100%">
    <option value="party">Parti: renk + parlaklık + mod geçişi</option><option value="bass">Bass patlaması</option><option value="pulse">Parlaklık nabzı</option><option value="spectrum">Spektrum: kalın kırmızı, orta yeşil, ince mavi</option></select>
    ${range('sens','Hassasiyet',10,100,5,cfg.sens,'%')}
    <div class="meter"><i id="m0" style="background:#ff2d3d"></i><i id="m1" style="background:#21e06b"></i><i id="m2" style="background:#2f6bff"></i></div>`)
  +card('MP3 analiz modu',`<p class="hint">Dosyayı seç, analiz bitsin, sonra baştan çal. Ekran açık kalır.</p>
    <input type="file" id="file" accept="audio/*" style="max-width:100%;color:var(--dim)">
    <p class="hint" id="info">${mp3&&mp3.an?mp3.info:'Henüz dosya seçilmedi'}</p>
    ${range('off','Senkron ayarı (ışık geç kalıyorsa artır)',-300,400,10,cfg.mp3Offset,' ms')}
    <button class="pill pri" id="mp3play" style="width:100%">▶ Analizli çal</button>`);
  $('#react').value=cfg.react;
  $('#react').onchange=e=>{cfg.react=e.target.value;save();if(active==='sys'||active==='mic')live(active);};
  onRange('sens',v=>{cfg.sens=v;if(N)N.sensitivity(v);});
  onRange('off',v=>cfg.mp3Offset=v);
  $('#sys').onclick=()=>live('sys'); $('#micb').onclick=()=>live('mic');
  $('#file').onchange=e=>loadMp3(e.target.files[0]);
  $('#mp3play').onclick=playMp3;
},
time(m){
  const days=['Pt','Sa','Ça','Pe','Cu','Ct','Pz'];
  m.innerHTML=(cfg.remote==='k44'&&cfg.overrides.OFF==null?card('Dikkat','<p class="hint">44 tuşlu kumandada güç tuşu aç/kapa olarak çalışır. LED zaten kapalıysa zamanlayıcı onu açar.</p>'):'')
  +card('Kapanma zamanlayıcısı',`<div class="row">${[5,15,30,60].map(v=>`<button class="pill glass grow" data-min="${v}">${v} dk</button>`).join('')}</div>
    <div class="row" style="margin-top:10px"><input type="number" id="smin" min="1" max="720" value="${cfg.sleepMin}" style="width:90px"><span>dakika</span><span class="grow"></span><button class="pill pri" id="sgo">Başlat</button></div>
    <div class="row" style="margin-top:10px"><span class="grow">Kapanmadan önce yavaşça kıs</span>${sw('sfade',cfg.sleepFade)}</div>
    <button class="pill glass" id="scancel" style="margin-top:10px">İptal et</button>`)
  +card('Her gün saatte kapat',`<div class="row"><input type="time" id="otime" value="${cfg.off.time}"><span class="grow"></span>${sw('oon',cfg.off.on)}</div>`)
  +card('⏰ Işıklı alarm',`<div class="row"><input type="time" id="wtime" value="${cfg.wake.time}"><span class="grow"></span>${sw('won',cfg.wake.on)}</div>
    <div class="row" style="margin-top:10px">${days.map((d,i)=>`<button class="pill glass ${cfg.wake.days.includes(i+1)?'on':''}" style="padding:7px 9px" data-day="${i+1}">${d}</button>`).join('')}</div>
    <label class="l"><span>Uyanma animasyonu</span></label><select id="wstyle" style="width:100%"><option value="both">Gün doğumu, sonra disko</option><option value="disco">Doğrudan disko</option><option value="sunrise">Yalnız yumuşak gün doğumu</option></select>
    ${range('wmin','Ne kadar sürsün',1,60,1,cfg.wake.min,' dk')}
    <button class="pill glass" id="wtest">Animasyonu şimdi dene</button>
    <p class="hint">Telefonun IR ucu LED alıcısını görmeli. Bu ışık alarmıdır, ses çalmaz; telefon alarmını da açık tut.</p>`);
  $('#wstyle').value=cfg.wake.style;
  m.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{$('#smin').value=b.dataset.min;});
  $('#sgo').onclick=()=>{const v=Math.max(1,Math.min(720,+$('#smin').value||15));cfg.sleepMin=v;save();
    schedule({id:'sleep',inMin:v,prog:offProg(cfg.sleepFade)},`${v} dk sonra kapanacak`);};
  $('#scancel').onclick=()=>{if(N)N.cancel('sleep');toast('Zamanlayıcı iptal edildi');};
  $('#sfade').onclick=e=>{cfg.sleepFade=!cfg.sleepFade;e.target.classList.toggle('on');save();};
  const off=()=>{cfg.off.time=$('#otime').value;save();cfg.off.on?schedule({id:'off',time:cfg.off.time,days:[1,2,3,4,5,6,7],prog:offProg(false)},'Her gün '+cfg.off.time+' kapanacak'):N&&N.cancel('off');};
  $('#oon').onclick=e=>{cfg.off.on=!cfg.off.on;e.target.classList.toggle('on');off();}; $('#otime').onchange=off;
  const wake=()=>{cfg.wake.time=$('#wtime').value;cfg.wake.style=$('#wstyle').value;save();
    cfg.wake.on&&cfg.wake.days.length?schedule({id:'wake',time:cfg.wake.time,days:cfg.wake.days,forMin:cfg.wake.min,prog:wakeProg()},'Alarm kuruldu: '+cfg.wake.time):N&&N.cancel('wake');};
  $('#won').onclick=e=>{cfg.wake.on=!cfg.wake.on;e.target.classList.toggle('on');wake();};
  $('#wtime').onchange=wake; $('#wstyle').onchange=wake;
  m.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{const d=+b.dataset.day,a=cfg.wake.days,i=a.indexOf(d);i<0?a.push(d):a.splice(i,1);b.classList.toggle('on');wake();});
  onRange('wmin',v=>cfg.wake.min=v); $('#wmin').onchange=wake;
  $('#wtest').onclick=()=>play(LED.compileWake(cfg.wake.style,cfg),'Uyanma denemesi','wake');
},
settings(m){
  const keys=['ON','OFF','BUP','BDN',...Object.keys(C),'FLASH','STROBE','FADE','SMOOTH'];
  m.innerHTML=card('Genel',`<div class="row"><span class="grow">Titreşim</span>${sw('hap',cfg.haptic)}</div>
    <label class="l"><span>Kumanda türü</span></label><select id="rem" style="width:100%">${Object.entries(LED.REMOTES).map(([k,v])=>`<option value="${k}">${v.name}</option>`).join('')}</select>
    ${range('gap','IR gönderim aralığı (komut kaçıyorsa artır)',80,300,10,cfg.gap,' ms')}
    ${range('dsp','Varsayılan mod hızı',0.25,4,0.25,cfg.defSpeed,'x')}
    ${range('lv','LED’in parlaklık kademesi sayısı',2,10,1,cfg.levels,'')}
    ${range('db','Açılış parlaklığı',1,cfg.levels,1,Math.round(cfg.defB*(cfg.levels-1))+1,'. kademe')}
    <button class="pill glass" id="applyb" style="margin-top:8px">Parlaklığı şimdi eşitle</button>`)
  +card('Kumanda testi ve düzeltme',`<p class="hint">Bir tuş yanlış çalışıyorsa doğru NEC kodunu yaz (örn. F720DF), dene ve kaydet.</p>
    <div class="row"><select id="ok">${keys.map(k=>`<option value="${k}">${C[k]?C[k][0]:k}</option>`).join('')}</select><input type="text" id="oc" class="grow" style="width:90px" autocapitalize="characters"></div>
    <div class="row" style="margin-top:10px"><button class="pill glass grow" id="otest">Dene</button><button class="pill pri grow" id="osave">Kaydet</button><button class="pill glass grow" id="oreset">Sıfırla</button></div>`)
  +card('Bu telefon',`<p class="hint">${N?(N.hasIr()?'✅ IR verici bulundu.':'❌ Bu telefonda Android’in gördüğü bir IR verici yok.'):'Tarayıcı önizlemesi: IR sinyali gönderilmez.'}</p>`);
  $('#rem').value=cfg.remote; $('#rem').onchange=e=>{cfg.remote=e.target.value;save();stopAll(true);render();};
  $('#hap').onclick=e=>{cfg.haptic=!cfg.haptic;e.target.classList.toggle('on');save();};
  onRange('gap',v=>{cfg.gap=v;if(N)N.setGap(v);}); onRange('dsp',v=>cfg.defSpeed=v);
  onRange('lv',v=>{cfg.levels=v;level=v-1;}); onRange('db',v=>cfg.defB=(v-1)/(cfg.levels-1));
  $('#lv').onchange=render;
  $('#applyb').onclick=()=>{stopAll(true);const a=[];for(let i=0;i<cfg.levels;i++)a.push(LED.codeFor('BDN',cfg));level=Math.round(cfg.defB*(cfg.levels-1));for(let i=0;i<level;i++)a.push(LED.codeFor('BUP',cfg));tx(a);toast('Parlaklık eşitlendi');};
  const show=()=>{$('#oc').value=LED.codeFor($('#ok').value,cfg).toString(16).toUpperCase().padStart(6,'0');};
  const read=()=>{const v=$('#oc').value.trim().replace(/^0x/i,'');if(!/^[0-9a-f]{6,8}$/i.test(v)){toast('6–8 haneli onaltılık kod gir');return null;}return parseInt(v,16);};
  show(); $('#ok').onchange=show;
  $('#otest').onclick=()=>{const c=read();if(c!=null)tx([c]);};
  $('#osave').onclick=()=>{const c=read();if(c!=null){cfg.overrides[$('#ok').value]=c;save();toast('Kaydedildi');}};
  $('#oreset').onclick=()=>{delete cfg.overrides[$('#ok').value];save();show();};
}
};

/* ---------- ozel mod ---------- */
function drawSteps(){
  const box=$('#steps'); box.innerHTML='';
  cfg.steps.forEach((s,i)=>{
    const w=document.createElement('div');w.className='step glass';
    w.innerHTML=`<div class="row"><span class="handle">☰</span><span class="dot" style="--k:${C[s.c][1]}"></span>
      <select class="grow">${Object.entries(C).map(([k,v])=>`<option value="${k}" ${k===s.c?'selected':''}>${v[0]}</option>`).join('')}</select><button class="pill glass" data-del>✕</button></div>
      <label class="l"><span>Süre (kısaldıkça hızlanır)</span><span>${s.d} ms</span></label><input type="range" data-d min="150" max="10000" step="50" value="${s.d}">
      <label class="l"><span>Parlaklık</span><span>%${Math.round(s.b*100)}</span></label><input type="range" data-b min="0" max="1" step="${1/(cfg.levels-1)}" value="${s.b}">`;
    box.appendChild(w);
    w.querySelector('select').onchange=ev=>{s.c=ev.target.value;save();drawSteps();paint(s.c,s.b);};
    w.querySelector('[data-del]').onclick=()=>{cfg.steps.splice(i,1);save();drawSteps();};
    const d=w.querySelector('[data-d]'),b=w.querySelector('[data-b]');
    d.oninput=()=>{s.d=+d.value;d.previousElementSibling.lastElementChild.textContent=s.d+' ms';save();};
    b.oninput=()=>{s.b=+b.value;b.previousElementSibling.lastElementChild.textContent='%'+Math.round(s.b*100);save();};
    drag(w,box);
  });
}
function drag(item,box){
  const hd=item.querySelector('.handle');
  hd.onpointerdown=ev=>{
    ev.preventDefault(); const from=[...box.children].indexOf(item); item.classList.add('drag'); buzz(30);
    const move=e=>{const others=[...box.children].filter(x=>x!==item);
      const next=others.find(x=>{const r=x.getBoundingClientRect();return e.clientY<r.top+r.height/2;});
      box.insertBefore(item,next||null);
      const main=$('#main'),mr=main.getBoundingClientRect();if(e.clientY>mr.bottom-60)main.scrollTop+=12;if(e.clientY<mr.top+60)main.scrollTop-=12;};
    const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);
      const to=[...box.children].indexOf(item);const [s]=cfg.steps.splice(from,1);cfg.steps.splice(to,0,s);save();drawSteps();};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  };
}
function drawScenes(){
  const box=$('#scenes'); box.innerHTML='';
  Object.keys(cfg.scenes).forEach(n=>{
    const a=document.createElement('button');a.className='pill glass';a.textContent=n;a.onclick=()=>{cfg.steps=JSON.parse(JSON.stringify(cfg.scenes[n]));save();drawSteps();play(customProg(),n,'custom');};
    const x=document.createElement('button');x.className='pill glass';x.textContent='✕';x.onclick=()=>{delete cfg.scenes[n];save();drawScenes();};
    box.append(a,x);
  });
  if(!box.children.length) box.innerHTML='<p class="hint">Kayıtlı sahne yok.</p>';
}

/* ---------- zamanlayici ---------- */
function offProg(fade){
  const dn=LED.codeFor('BDN',cfg), intro=[];
  if(fade) for(let i=0;i<cfg.levels-1;i++) intro.push({k:[dn],d:6000});
  return {pre:[],intro,loop:[],post:[LED.codeFor('OFF',cfg)]};
}
function schedule(job,msg){
  if(!N) return toast(msg+' (önizlemede çalışmaz)');
  toast(N.schedule(JSON.stringify(job))?msg:'Kurulamadı: “Alarmlar ve hatırlatıcılar” iznini ver');
}

/* 44 tuslu: alarm aninda LED kapali varsayilir, guc tusuna bir kez basilir */
function wakeProg(){const p=LED.compileWake(cfg.wake.style,cfg);if(cfg.remote==='k44'&&cfg.overrides.ON==null)p.pre.unshift(LED.codeFor('ON',cfg));return p;}

/* ---------- canli ses ---------- */
function live(src){
  stopAll(true); active=src; status(src==='sys'?'▶ Müziğe eşlik':'▶ Dış ses tepkisi'); render();
  const names={ON:'ON',BUP:'BUP',BDN:'BDN'}; const map={};
  [...Object.keys(C),...Object.keys(names),'STROBE'].forEach(k=>map[k]=LED.codeFor(k,cfg));
  if(N){N.startAudio(JSON.stringify({source:src,style:cfg.react,sens:cfg.sens,levels:cfg.levels,codes:map}));return;}
  previewMic();
}
window.onNativeLevel=(b,m,t,color,br)=>{[b,m,t].forEach((v,i)=>{const e=$('#m'+i);if(e)e.style.height=(4+96*Math.min(1,v))+'%';});
  if(color)paint(color,br);document.querySelectorAll('#bg i').forEach(x=>x.style.opacity=.2+.5*Math.min(1,b));};
window.onNativeStatus=t=>{status(t);toast(t);};
window.onNativeStopped=()=>{clearTimeout(simTimer);active=null;status('Durduruldu');};
function stopMic(){document.querySelectorAll('#bg i').forEach(x=>x.style.opacity='');if(!mic)return;clearInterval(mic.t);if(mic.s)mic.s.getTracks().forEach(x=>x.stop());if(mic.ctx)mic.ctx.close();mic=null;}
function previewMic(){
  const m=mic={}; const demo=()=>{if(mic!==m)return;status('Önizleme: örnek ritim');let i=0;const cs=['red','blue','purple','cyan','pink'];
    m.t=setInterval(()=>{const beat=i%4===0;window.onNativeLevel(beat?1:.2,.3+.4*Math.random(),.2+.5*Math.random(),beat?cs[(i/4)%5]:null,1);i++;},125);};
  if(!navigator.mediaDevices)return demo();
  navigator.mediaDevices.getUserMedia({audio:true}).then(s=>{
    if(mic!==m){s.getTracks().forEach(x=>x.stop());return;}
    m.s=s;m.ctx=new AudioContext();const an=m.ctx.createAnalyser();an.fftSize=1024;m.ctx.createMediaStreamSource(s).connect(an);
    const d=new Uint8Array(an.frequencyBinCount);let avg=0,i=0;const cs=['red','blue','purple','cyan','pink','green'];
    const band=(a,z)=>{let v=0;for(let k=a;k<z;k++)v+=d[k];return v/(z-a)/255;};
    m.t=setInterval(()=>{an.getByteFrequencyData(d);const b=band(1,6),md=band(6,45),t=band(45,200);const beat=b>avg*1.25&&b>.25;avg=avg*.9+b*.1;
      window.onNativeLevel(b,md,t,beat?cs[i++%6]:null,1);},100);
  }).catch(demo);
}

/* ---------- MP3 ---------- */
async function loadMp3(file){
  if(!file)return; stopAll(true); const info=$('#info'); info.textContent='Analiz ediliyor…';
  try{
    const Ctx=window.AudioContext||window.webkitAudioContext, ctx=mp3&&mp3.ctx||new Ctx();
    const buf=await ctx.decodeAudioData(await file.arrayBuffer());
    const a=buf.getChannelData(0), b=buf.numberOfChannels>1?buf.getChannelData(1):a, mono=new Float32Array(a.length);
    for(let i=0;i<a.length;i++)mono[i]=(a[i]+b[i])/2;
    await new Promise(r=>setTimeout(r,30));
    const an=Analyze.analyze(mono,buf.sampleRate);
    mp3={ctx,buf,an,info:`${file.name}: ${Math.round(an.duration)} sn, ${an.beats.length} vuruş, ~${an.bpm} BPM`};
    const e=$('#info'); if(e)e.textContent=mp3.info; buzz(40);
  }catch(e){mp3=null;info.textContent='Bu dosya açılamadı. Başka bir MP3 dene.';}
}
function stopMp3(){if(mp3&&mp3.src){clearInterval(mp3.t);try{mp3.src.stop();}catch(e){}mp3.src=null;}}
async function playMp3(){
  if(!mp3||!mp3.an)return toast('Önce bir MP3 seç');
  stopAll(true); const {ctx,buf,an}=mp3; await ctx.resume();
  const ev=Analyze.schedule(an,{style:cfg.react,gap:cfg.gap,levels:cfg.levels});
  const pre=[LED.codeFor('ON',cfg)].filter((_,i)=>cfg.remote!=='k44');
  for(let i=0;i<cfg.levels;i++)pre.push(LED.codeFor('BUP',cfg)); tx(pre);
  if(N)N.keepScreenOn(true);
  const src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);
  const t0=ctx.currentTime+0.2+pre.length*cfg.gap/1000; src.start(t0); mp3.src=src; active='mp3'; status('▶ Analizli çalma');
  let i=0;
  mp3.t=setInterval(()=>{
    /* bir IR cercevesi ~70 ms: komut o kadar erken gonderilir */
    const lead=0.07-(ctx.outputLatency||0)+cfg.mp3Offset/1000, now=ctx.currentTime-t0+lead;
    while(i<ev.length&&ev[i].t<=now){const e=ev[i++];if(now-e.t<0.15){tx(e.keys.map(k=>LED.codeFor(k,cfg)));paint(e.color,e.b);}}
    if(ctx.currentTime-t0>an.duration){stopMp3();active=null;status('Şarkı bitti');if(N)N.keepScreenOn(false);}
  },8);
}

/* ---------- kabuk ---------- */
const TABS=[['remote','🎛️','Kumanda'],['modes','✨','Modlar'],['custom','🧩','Özel'],['music','🎵','Müzik'],['time','⏱️','Zaman'],['settings','⚙️','Ayarlar']];
function render(){
  const m=$('#main'),y=m.scrollTop;VIEWS[tab](m);m.scrollTop=y;
  $('#nav').innerHTML=TABS.map(t=>`<button class="${t[0]===tab?'on':''}" data-t="${t[0]}"><span>${t[1]}</span>${t[2]}</button>`).join('');
  $('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render();$('#main').scrollTop=0;});
}
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button');if(!b)return;buzz();
  const r=b.getBoundingClientRect(),s=document.createElement('span'),d=Math.max(r.width,r.height);
  s.className='ripple';s.style.cssText=`width:${d}px;height:${d}px;left:${e.clientX-r.left-d/2}px;top:${e.clientY-r.top-d/2}px`;
  b.appendChild(s);setTimeout(()=>s.remove(),600);
});
$('#stop').onclick=()=>stopAll();
if(N)N.setGap(cfg.gap);
paint(cur,1); render();
