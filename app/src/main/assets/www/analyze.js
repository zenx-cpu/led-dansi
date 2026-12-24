/* MP3 analizi: vurus haritasi ve isik zaman cizelgesi. DOM kullanmaz. */
(function (root) {
'use strict';
function analyze(samples,rate){
  const hop=Math.max(1,Math.round(rate*0.0116)), n=Math.floor(samples.length/hop);
  const low=new Float32Array(n), mid=new Float32Array(n), high=new Float32Array(n), rms=new Float32Array(n);
  const a1=1-Math.exp(-2*Math.PI*160/rate), a2=1-Math.exp(-2*Math.PI*2500/rate);
  let l1=0,l2=0,m=0;
  for(let i=0;i<n;i++){
    let el=0,em=0,eh=0,et=0;
    for(let j=i*hop;j<(i+1)*hop;j++){
      const x=samples[j]; l1+=a1*(x-l1); l2+=a1*(l1-l2); m+=a2*(x-m);
      const h=x-m, md=m-l2; el+=l2*l2; em+=md*md; eh+=h*h; et+=x*x;
    }
    low[i]=Math.sqrt(el/hop); mid[i]=Math.sqrt(em/hop); high[i]=Math.sqrt(eh/hop); rms[i]=Math.sqrt(et/hop);
  }
  function onsets(env,sens,minSec,band){
    const flux=new Float32Array(n); for(let i=1;i<n;i++) flux[i]=Math.max(0,env[i]-env[i-1]);
    let max=0; for(let i=0;i<n;i++) if(flux[i]>max) max=flux[i];
    const w=Math.round(0.6*rate/hop), min=Math.round(minSec*rate/hop), out=[]; let last=-1e9,sum=0;
    for(let i=0;i<Math.min(n,w);i++) sum+=flux[i];
    let lo=0,hi=Math.min(n,w);
    for(let i=0;i<n;i++){
      while(hi<Math.min(n,i+w)) sum+=flux[hi++];
      while(lo<i-w) sum-=flux[lo++];
      const thr=sum/(hi-lo)*sens+max*0.08;
      if(flux[i]>thr && flux[i]>=flux[i-1||0] && flux[i]>=(flux[i+1]||0) && i-last>=min){
        out.push({t:i*hop/rate,s:max?flux[i]/max:0,band}); last=i;
      }
    }
    return out;
  }
  const beats=onsets(low,1.6,0.18,'bass').concat(onsets(high,2.2,0.2,'high'),onsets(mid,2.2,0.22,'mid')).sort((a,b)=>a.t-b.t);
  /* saniyelik ses siddeti, 0..1 */
  const sec=Math.round(rate/hop), loud=[]; let peak=1e-9;
  for(let i=0;i<n;i+=sec){let s=0,c=0;for(let j=i;j<Math.min(n,i+sec);j++){s+=rms[j];c++;}const v=s/c;loud.push(v);if(v>peak)peak=v;}
  for(let i=0;i<loud.length;i++) loud[i]/=peak;
  return {duration:samples.length/rate,beats,loud,bpm:tempo(beats)};
}
function tempo(beats){
  const b=beats.filter(x=>x.band==='bass'), h={};
  for(let i=1;i<b.length;i++){let d=b[i].t-b[i-1].t;if(d<=0)continue;let bpm=60/d;while(bpm<80)bpm*=2;while(bpm>175)bpm/=2;
    const k=Math.round(bpm);h[k]=(h[k]||0)+1;}
  let best=0,v=0; for(const k in h){const s=h[k]+(h[+k-1]||0)+(h[+k+1]||0);if(s>v){v=s;best=+k;}} return best;
}
/* Vuruslari, IR'in yetisebilecegi aralikta komutlara cevirir. */
function schedule(an,opt){
  const gap=(opt.gap||110)/1000, N=opt.levels||5, style=opt.style||'party';
  const pal={bass:['red','purple','pink','orange'],mid:['green','yellow','lime','amber'],high:['blue','cyan','white','violet']};
  const events=[]; let busy=0, level=N-1, count=0, ci=0;
  const prio={bass:3,mid:2,high:1};
  const list=an.beats.slice().sort((a,b)=>a.t-b.t);
  for(let i=0;i<list.length;i++){
    let b=list[i];
    /* yakin vuruslarda bass onceliklidir */
    for(let j=i+1;j<list.length&&list[j].t-b.t<gap;j++) if(prio[list[j].band]>prio[b.band]){b=list[j];i=j;}
    if(b.t<busy) continue;
    const loud=an.loud[Math.floor(b.t)]||0, keys=[];
    const target=Math.max(0,Math.min(N-1,Math.round((0.25+0.75*loud*(b.band==='bass'?1:0.7))*(N-1))));
    let color=null;
    if(style==='spectrum') color={bass:'red',mid:'green',high:'blue'}[b.band];
    else if(style==='bass'){ if(b.band!=='bass') continue; color=['red','blue','purple','cyan','pink','green'][ci++%6]; }
    else if(style==='pulse'){ color=pal.bass[Math.floor(count/16)%4]; }
    else { const p=pal[b.band]; color=p[(Math.floor(count/8)+ci++)%p.length]; }
    const prevColor=events.length?events[events.length-1].color:null;
    if(color!==prevColor) keys.push(color);
    if(style==='pulse'){ const t=count%2?Math.max(0,target-2):target; while(level<t){keys.push('BUP');level++;} while(level>t){keys.push('BDN');level--;} }
    else if(style==='party' && keys.length){ if(level<target){keys.push('BUP');level++;} else if(level>target){keys.push('BDN');level--;} }
    count++;
    if(!keys.length) continue;
    events.push({t:b.t,keys,color,b:level/(N-1),band:b.band});
    busy=b.t+gap*keys.length;
  }
  return events;
}
const api={analyze,schedule};
if(typeof module!=='undefined') module.exports=api; else root.Analyze=api;
})(this);
