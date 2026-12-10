// Trích hình học đúng như minimap (topview.js) vẽ quanh ga Takasaki: node tools/haisen_takasaki_dump.js <ra.json>. Dùng hook window.__tvOn trong topview.js (không bật thì không tốn gì).
const path=require('path'); const DRIVE=path.join(__dirname,'..','prototype','drive');
global.window=global; global.localStorage=(()=>{const m={};return{getItem:k=>m[k]||null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}}})();
require(path.join(DRIVE,'data-lines.js')); require(path.join(DRIVE,'i18n.js'));
const Sim=require(path.join(DRIVE,'sim.js')); global.Sim=Sim; require(path.join(DRIVE,'natcat.js'));
require(path.join(DRIVE,'layout.js')); require(path.join(DRIVE,'store.js'));
const noop=()=>{}, ctx=new Proxy({},{get:(t,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop:noop}):k==='measureText'?()=>({width:10}):(k in t?t[k]:noop),set:(t,k,v)=>{t[k]=v;return true;}});
global.document={createElement:()=>({getContext:()=>ctx,width:0,height:0})};
try{ require(path.join(DRIVE,'japanmap.js')); require(path.join(DRIVE,'natmap.js')); }catch(e){}
require(path.join(DRIVE,'topview.js'));
const out={};
for(const lid of ['jts','hok']){ const L=window.LINES[lid]; const iT=L.stations.findIndex(s=>s.en==='Takasaki'); out[lid]={};
 for(const dir of ['down','up']) for(const mode of ['stop','pass']){
  const rec=L.trains.find(t=>t.d===dir && t.s.some(e=>e[0]===iT && (mode==='stop'?!e[3]:e[3])) && t.s.length>3 && (dir==='down'? t.s[0][0]<iT : t.s[0][0]>iT));
  if(!rec){ out[lid][dir+'-'+mode]=null; continue; }
  const idx=rec.s.map(e=>e[0]); const a=dir==='down'?Math.min(...idx.filter(i=>i<iT)):Math.max(...idx.filter(i=>i>iT)), b=dir==='down'?Math.max(...idx.filter(i=>i>iT)):Math.min(...idx.filter(i=>i<iT));
  const W=Sim.createWorld(lid,Sim.makeTrip(lid,rec,a,b),{diff:'easy',seed:1,lead:false,events:false}), T=W.player; const m=T.M.find(q=>L.stations[q.i].en==='Takasaki'); const caps=[];
  window.__tvOn=true;
  for(let zc=-1500;zc<=1500;zc+=150){ T.x=m.s+zc; T.v=60; window.__tvTr=null; global.TopView.draw(ctx,0,0,700,700,W,T,{sprites:{},tops:{},aud:null}); caps.push({zc,ours:window.__tvMeta.ours,tr:window.__tvTr,xo:window.__tvXo}); }
  out[lid][dir+'-'+mode]={rec:rec.t+' '+rec.n,stopHere:m.stop,mainStop:m.mainStop,caps};
 } }
require('fs').writeFileSync(process.argv[2],JSON.stringify(out)); console.log('ok');
