// table.js — a fast copy of the mahjong table, for measuring the coach: seat 0 plays a policy
// and the other three play as the site's computer players do. think.test.js checks it against the real rules.
const T=require('../js/think.js'),{far,keysOf,KEY,suitOf}=T;
const use=(c,t)=>{let s=(c[t]-1)*8;if(t<27){const n=t%9;if(n>1&&c[t-2])s+=2;if(n>0&&c[t-1])s+=4;if(n<8&&c[t+1])s+=4;if(n<7&&c[t+2])s+=2;if(n>1&&n<7)s+=2}else s-=2;return s};
const bot=(c,drawn)=>{let w=-1,b=1e9;for(let t=0;t<34;t++)if(c[t]&&!(t===drawn&&c[t]===1)){const s=use(c,t);if(s<b){b=s;w=t}}if(drawn>=0&&c[drawn]===1&&use(c,drawn)<b)w=drawn;return w};
const need=p=>4-p.melds.length;
const wins=p=>far(p.k,need(p))===-1;
function han(p,seatWind,type){const c=p.c.slice();p.melds.forEach(t=>c[t]+=3);let h=1+(type==='tsumo')+(p.melds.length===0);for(const t of [31,32,33,seatWind])if(c[t]>=3)h++;
 let pairs=0,trip=true;for(let t=0;t<34;t++){if(p.c[t]===2)pairs++;else if(p.c[t]&&p.c[t]!==3)trip=false}if(trip&&pairs===1)h+=2;
 let simple=true;const s=[0,0,0,0];for(let t=0;t<34;t++)if(c[t]){s[suitOf(t)]=1;if(t>26||t%9===0||t%9===8)simple=false}if(simple)h++;const n=s[0]+s[1]+s[2];if(n===1)h+=s[3]?2:5;if(!n)h+=8;return h}
const rng=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// policy: { discard(view), pon(view, tile) }. watch(state, seat, tile) sees every discard before it is answered
function round(seed,dealer,policy,watch){const r=rng(seed),r2=rng(seed^0x5bd1e995),wall=[];for(let t=0;t<34;t++)for(let i=0;i<4;i++)wall.push(t);for(let i=135;i>0;i--){const j=Math.floor(r()*(i+1));[wall[i],wall[j]]=[wall[j],wall[i]]}
 const ps=[0,1,2,3].map(i=>({c:new Uint8Array(34),k:[0,0,0,0],melds:[],disc:[],wind:27+(i-dealer+4)%4}));let at=0;const add=(p,t,n=1)=>{p.c[t]+=n;p.k[suitOf(t)]+=n*KEY[t]};
 for(let i=0;i<13;i++)for(const p of ps)add(p,wall[at++]);
 const st={ps,left:()=>136-14-at,seen:new Uint8Array(34),dealer,me:0};let cur=dealer,draw=true,drawn=-1;
 for(;;){const p=ps[cur];if(draw){if(136-at<=14)return{win:null};drawn=wall[at++];add(p,drawn);if(wins(p)){const h=han(p,p.wind,'tsumo');return{win:cur,type:'tsumo',han:h,from:null,st}}}else drawn=-1;
  const t=cur===0&&policy?policy.discard(st,drawn):bot(p.c,drawn);add(p,t,-1);p.disc.push(t);st.seen[t]++;if(watch)watch(st,cur,t);
  let took=false;const order=[1,2,3].map(i=>(cur+i)%4);
  for(const q of order){const o=ps[q];add(o,t);const w=wins(o);if(w){const h=han(o,o.wind,'ron');return{win:q,type:'ron',han:h,from:cur,tile:t,st}}add(o,t,-1)}
  for(const q of order){const o=ps[q];if(o.c[t]<2)continue;const yes=q===0&&policy?policy.pon(st,t,cur):t>30||t===o.wind||r2()<.5;if(yes){add(o,t,-2);o.melds.push(t);p.disc.pop();st.seen[t]+=2;cur=q;draw=false;took=true;break}}
  if(!took){cur=(cur+1)%4;draw=true}}}
const seen=st=>{const p=st.ps[0],l=[];for(let t=0;t<34;t++)l.push(4-p.c[t]-st.seen[t]);return l};
// What the coach may see, from seat 0
const view=st=>{const p=st.ps[0],left=seen(st);return{c:p.c,melds:p.melds,wind:p.wind,left,unseen:left.reduce((a,b)=>a+b,0),turns:Math.max(1,Math.floor(st.left()/4)),others:[1,2,3].map(i=>({melds:st.ps[i].melds,discards:st.ps[i].disc,wind:st.ps[i].wind}))}};
const coached={discard:st=>T.rate(view(st))[0].t,pon:(st,t)=>{const r=T.claim(view(st),t);return r.call>r.pass}};
function pay(r,i){if(r.win===null)return 0;if(r.type==='ron')return r.win===i?r.han*1000:r.from===i?-r.han*1000:0;return r.win===i?r.han*1200:-r.han*400}
module.exports={round,pay,seen,view,coached,need,wins,han,bot,T};
