// Восемь форм для одних и тех же точек. Всё детерминировано: одинаковые данные дают одинаковую картину.
export const rng=(s)=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const TAU=Math.PI*2;
const gauss=r=>Math.sqrt(-2*Math.log(1-r()+1e-9))*Math.cos(TAU*r());

/* ---------- кора: настоящая поверхность fsaverage5 ---------- */
export function readBrain(buf){
  const h=new Uint32Array(buf,0,2),nv=h[0],nf=h[1];
  const q=new Int16Array(buf,8,nv*3),f=new Uint16Array(buf.slice(8+nv*6,8+nv*6+nf*6)),s=new Uint8Array(buf,8+nv*6+nf*6,nv);
  const pos=new Float32Array(nv*3),raw=new Float32Array(nv*3);
  for(let i=0;i<nv;i++){const x=q[i*3]/320,y=q[i*3+1]/320,z=q[i*3+2]/320;raw.set([x,y,z],i*3);pos.set([-y/48,z/48,-x/48],i*3)}
  const nor=new Float32Array(nv*3);
  for(let i=0;i<nf;i++){const a=f[i*3]*3,b=f[i*3+1]*3,c=f[i*3+2]*3;
    const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
    const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(const k of[a,b,c]){nor[k]+=n[0];nor[k+1]+=n[1];nor[k+2]+=n[2]}}
  let out=0;for(let i=0;i<nv*3;i+=3){const l=Math.hypot(nor[i],nor[i+1],nor[i+2])||1;nor[i]/=l;nor[i+1]/=l;nor[i+2]/=l;out+=nor[i]*pos[i]+nor[i+1]*pos[i+1]}
  if(out<0)for(let i=0;i<nor.length;i++)nor[i]*=-1;
  return{pos,raw,nor,f,s,nv,nf};
}
// доли коры: 0 лобная, 1 моторная и теменная, 2 затылочная, 3 височная
function lobe(x,y,z){ // координаты от центра модели, мм
  if(Math.abs(x)>19&&z<-8+(y+4)*.32&&y>-44&&y<56)return 3;
  if(y<-43)return 2;
  if(y>-14+(60-z)*.40)return 0;
  return 1;
}
export function cortex(E,B){
  const r=rng(7),N=E.n,P=new Float32Array(N*3),NO=new Float32Array(N*3),SH=new Float32Array(N);
  const lists=[[],[],[],[]],cum=[[],[],[],[]],tot=[0,0,0,0];
  for(let i=0;i<B.nf;i++){const a=B.f[i*3],b=B.f[i*3+1],c=B.f[i*3+2];
    const g=k=>(B.raw[a*3+k]+B.raw[b*3+k]+B.raw[c*3+k])/3,L=lobe(g(0),g(1),g(2));
    const p=B.pos,u=[p[b*3]-p[a*3],p[b*3+1]-p[a*3+1],p[b*3+2]-p[a*3+2]],v=[p[c*3]-p[a*3],p[c*3+1]-p[a*3+1],p[c*3+2]-p[a*3+2]];
    const ar=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
    const gy=1-(B.s[a]+B.s[b]+B.s[c])/765; // 1 на гребне извилины, 0 в глубине борозды
    tot[L]+=ar*(.1+Math.pow(gy,2.2)*2.2);lists[L].push(i);cum[L].push(tot[L])}
  const onSurf=(L,i)=>{const t=r()*tot[L],c=cum[L];let lo=0,hi=c.length-1;while(lo<hi){const m=lo+hi>>1;c[m]<t?lo=m+1:hi=m}
    const f=lists[L][lo]*3;let u=r(),v=r();if(u+v>1){u=1-u;v=1-v}const w=1-u-v,a=B.f[f],b=B.f[f+1],c2=B.f[f+2];
    for(let k=0;k<3;k++){P[i*3+k]=B.pos[a*3+k]*w+B.pos[b*3+k]*u+B.pos[c2*3+k]*v;NO[i*3+k]=B.nor[a*3+k]*w+B.nor[b*3+k]*u+B.nor[c2*3+k]*v}
    SH[i]=1-(B.s[a]*w+B.s[b]*u+B.s[c2]*v)/255};
  for(let i=0;i<N;i++){const A=E.area[i];
    if(A<4)onSurf(A,i);
    else if(A===4){ // мозжечок: параллельные листки
      const s=r()<.5?-1:1,row=Math.floor(r()*11),la=(-.5+(row+.5)/11)*Math.PI*.94+gauss(r)*.012,lo=r()*TAU;
      const n=[Math.cos(la)*Math.cos(lo),Math.sin(la),Math.cos(la)*Math.sin(lo)];
      P.set([1.02+n[0]*.52,-1.0+n[1]*.36-n[0]*.06,s*.40+n[2]*.50],i*3);NO.set(n,i*3);SH[i]=.75}
    else if(A===5){ // мозолистое тело: мост между полушариями
      const a=r()*Math.PI,z=(r()-.5),R=.62+gauss(r)*.02;
      P.set([-Math.cos(a)*R*1.05+.05,Math.sin(a)*R*.55-.05-Math.abs(z)*.05,z*.5],i*3);NO.set([-Math.cos(a),Math.sin(a),0],i*3);SH[i]=.9}
    else { // ствол: сюда входят мои запросы
      const t=Math.pow(r(),.8),a=r()*TAU,R=(.2-.11*t)*(1+.22*Math.exp(-Math.pow((t-.2)/.1,2)));
      P.set([.28+t*.62+Math.cos(a)*R,-.62-t*1.75,Math.sin(a)*R],i*3);NO.set([Math.cos(a),0,Math.sin(a)],i*3);SH[i]=.9}
  }
  // чаты лежат в глубине, в белом веществе
  const Q=new Float32Array(E.chats.length*3);
  E.chats.forEach((c,i)=>{const s=i%2?1:-1,a=r()*TAU,u=r()*2-1,R=Math.cbrt(r())*.92,k=Math.sqrt(1-u*u);
    Q.set([k*Math.cos(a)*R*1.32-.05,.14+k*Math.sin(a)*R*.72,s*.62+u*R*.42],i*3)});
  return{P,Q,NO,SH};
}

/* ---------- HNSW ---------- */
export const TOPICS={java:['Java','java джава код'],python:['Python','python питон код'],web:['Веб','веб сайт react html css javascript фронтенд'],db:['Базы данных','база данных sql supabase mysql'],ai:['ИИ','ии нейросеть llm claude чат'],net:['Сети','сеть интернет безопасность vpn'],math:['Математика','математика задача уравнение орт'],english:['Английский','английский english язык грамматика'],german:['Немецкий','немецкий deutsch язык'],kyrgyz:['Кыргызский и Манас','кыргызский кыргыз манас история эпос'],ling:['Русский и книги','русский речь литература книги'],science:['Науки','наука физика биология химия']};
const VD=512;
export function embed(s){const v=new Float32Array(VD);const add=(g,w)=>{let h=2166136261;for(const ch of g)h=Math.imul(h^ch.codePointAt(0),16777619);v[(h>>>0)%VD]+=w};
  for(const w of s.toLowerCase().replace(/ё/g,'е').split(/[^\p{L}\p{N}+#]+/u)){if(!w)continue;add('^'+w,2);if(w.length>4)add('~'+w.slice(0,Math.max(4,w.length-2)),2.4);const p='^'+w+'$';for(let i=0;i+3<=p.length;i++)add(p.slice(i,i+3),.55)}
  let l=0;for(const x of v)l+=x*x;l=Math.sqrt(l)||1;for(let i=0;i<VD;i++)v[i]/=l;return v}
const dot=(a,b)=>{let s=0;for(let i=0;i<VD;i++)s+=a[i]*b[i];return s};
export function buildIndex(chats){
  const r=rng(41),ids=[];chats.forEach((c,i)=>{if(c.title)ids.push(i)});
  const vec=new Map(),lev=new Map();
  for(const i of ids){const a=embed(chats[i].title),b=embed(TOPICS[chats[i].topic][1]);const v=new Float32Array(VD);let l=0;for(let k=0;k<VD;k++){v[k]=a[k]+b[k]*.55;l+=v[k]*v[k]}l=Math.sqrt(l);for(let k=0;k<VD;k++)v[k]/=l;vec.set(i,v);lev.set(i,Math.min(4,Math.floor(-Math.log(1-r())*.72)))}
  if(![...lev.values()].includes(4))lev.set(ids[0],4);
  const layers=[];
  for(let L=0;L<5;L++){const m=ids.filter(i=>lev.get(i)>=L),adj=new Map(m.map(i=>[i,new Set()]));
    const link=(a,b)=>{adj.get(a).add(b);adj.get(b).add(a)};
    for(const i of m){const d=m.filter(j=>j!==i).map(j=>[dot(vec.get(i),vec.get(j)),j]).sort((a,b)=>b[0]-a[0]);for(const[,j]of d.slice(0,L?3:5))link(i,j)}
    for(;;){ // этаж должен быть связным, иначе поиск застрянет
      const seen=new Set(m.slice(0,1)),st=[...seen];while(st.length)for(const j of adj.get(st.pop()))if(!seen.has(j)){seen.add(j);st.push(j)}
      if(seen.size>=m.length)break;let best=[-2];for(const i of seen)for(const j of m)if(!seen.has(j)){const d=dot(vec.get(i),vec.get(j));if(d>best[0])best=[d,i,j]}link(best[1],best[2])}
    layers.push({m,adj})}
  return{ids,vec,lev,layers};
}
export function search(ix,chats,q){
  const v=embed(q),toks=q.toLowerCase().replace(/ё/g,'е').split(/[^\p{L}\p{N}+#]+/u).filter(t=>t.length>1);
  const score=i=>{const N=s=>' '+s.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}+#]+/gu,' '),T=N(chats[i].title),t=T+N(TOPICS[chats[i].topic].join(' '));
    let s=dot(v,ix.vec.get(i));for(const k of toks){const st=' '+(k.length>5?k.slice(0,-2):k);if(T.includes(st))s+=.5;else if(t.includes(st))s+=.22}return s};
  const all=ix.ids.map(i=>[score(i),i]).sort((a,b)=>b[0]-a[0]);const top=all.filter(x=>x[0]>.46);
  if(!top.length)return{hits:[],path:[]};
  const goal=top[0][1];
  // жадный спуск: на каждом этаже идём к соседу, который ближе к ответу
  const near=i=>i===goal?9:dot(ix.vec.get(goal),ix.vec.get(i));let cur=ix.layers[4].m[0];const path=[[cur,4]];
  for(let L=4;L>=0;L--){if(L<4)path.push([cur,L]);const{adj}=ix.layers[L];for(;;){let b=cur;for(const j of adj.get(cur))if(near(j)>near(b))b=j;if(b===cur)break;cur=b;path.push([cur,L])}
    if(L===0&&cur!==goal){const prev=new Map([[cur,-1]]),qu=[cur];while(qu.length){const x=qu.shift();if(x===goal)break;for(const j of adj.get(x))if(!prev.has(j)){prev.set(j,x);qu.push(j)}}const tail=[];for(let x=goal;x!==cur;x=prev.get(x))tail.unshift([x,0]);path.push(...tail);cur=goal}}
  return{hits:top.map(x=>x[1]),path};
}
export const LY=[-1.12,-.42,.24,.86,1.42],LR=[2.45,1.75,1.25,.85,.5];
export function hnsw(E,ix){
  const r=rng(11),N=E.n,P=new Float32Array(N*3),T=Object.keys(TOPICS),G=Math.PI*(3-Math.sqrt(5));
  const cl={};const cen=(k)=>cl[k]??=(()=>{const n=Object.keys(cl).length,a=n*G,R=.92*Math.sqrt((n+.5)/64);return[Math.cos(a)*R,Math.sin(a)*R,.05+.07*r()]})();
  const up=[];
  for(let i=0;i<N;i++){const L=Math.min(4,Math.floor(-Math.log(1-r())*.72)),c=cen(E.proj[i]+'_'+E.area[i]);
    const x=c[0]+gauss(r)*c[2],z=c[1]+gauss(r)*c[2],l=Math.hypot(x,z),k=l>1?1/l:1;
    P.set([x*k*LR[L],LY[L]+gauss(r)*.012,z*k*LR[L]],i*3);if(L>1)up.push([i,L])}
  const Q=new Float32Array(E.chats.length*3),cnt={},flat=[];
  E.chats.forEach((c,i)=>{const t=c.topic?T.indexOf(c.topic):-1,L=c.title?ix.lev.get(i):0;let x,z;
    if(t<0){const a=r()*TAU,R=.98+r()*.06;x=Math.cos(a)*R;z=Math.sin(a)*R}
    else{const k=cnt[t]=(cnt[t]||0)+1,a=t/12*TAU,q=.045*Math.sqrt(k),R=t%2?.72:.44;x=Math.cos(a)*R+Math.cos(k*G)*q;z=Math.sin(a)*R+Math.sin(k*G)*q}
    flat.push([x,z]);Q.set([x*LR[L],LY[L],z*LR[L]],i*3)});
  const at=(i,L)=>[flat[i][0]*LR[L],LY[L],flat[i][1]*LR[L]];
  const lines=[];ix.layers.forEach(({adj},L)=>{for(const[i,s]of adj)for(const j of s)if(j>i)lines.push(...at(i,L),...at(j,L))});
  for(const i of ix.ids)for(let L=ix.lev.get(i);L>0;L--)lines.push(...at(i,L),...at(i,L-1));
  // связи обычных точек на верхних этажах
  for(let L=2;L<5;L++){const m=up.filter(u=>u[1]===L).map(u=>u[0]);for(const i of m){let b=[9,-1],b2=[9,-1];for(let k=0;k<140;k++){const j=m[Math.floor(r()*m.length)];if(j===i)continue;const d=Math.hypot(P[i*3]-P[j*3],P[i*3+2]-P[j*3+2]);if(d<b[0]){b2=b;b=[d,j]}else if(d<b2[0])b2=[d,j]}for(const x of[b,b2])if(x[1]>=0)lines.push(P[i*3],P[i*3+1],P[i*3+2],P[x[1]*3],P[x[1]*3+1],P[x[1]*3+2])}}
  return{P,Q,at,lines};
}

/* ---------- кривая Гильберта, порядок 3: 512 ячеек, один непрерывный путь ---------- */
function hil(h,b){const X=[0,0,0];for(let i=0;i<b*3;i++)if(h>>(b*3-1-i)&1)X[i%3]|=1<<(b-1-Math.floor(i/3));
  const M=2<<(b-1);let t=X[2]>>1;for(let i=2;i>0;i--)X[i]^=X[i-1];X[0]^=t;
  for(let Q=2;Q!==M;Q<<=1){const p=Q-1;for(let i=2;i>=0;i--)if(X[i]&Q)X[0]^=p;else{t=(X[0]^X[i])&p;X[0]^=t;X[i]^=t}}return X}
export function hilbert(E){
  const r=rng(5),b=3,n=1<<b*3,S=2.7/(1<<b),C=[];for(let h=0;h<n;h++)C.push(hil(h,b).map(v=>(v-((1<<b)-1)/2)*S));
  const at=u=>{const x=Math.min(n-1.001,Math.max(0,u*(n-1))),i=Math.floor(x),f=x-i;return C[i].map((v,k)=>v+(C[i+1][k]-v)*f)};
  const P=new Float32Array(E.n*3),Q=new Float32Array(E.chats.length*3);
  for(let i=0;i<E.n;i++){const p=at(E.u[i]);const a=r()*TAU,z=r()*2-1,k=Math.sqrt(1-z*z),w=.02+.009*gauss(r);P.set([p[0]+Math.cos(a)*k*w,p[1]+Math.sin(a)*k*w,p[2]+z*w],i*3)}
  E.chats.forEach((c,i)=>Q.set(at(c.u),i*3));
  const lines=[];for(let h=0;h<n-1;h++)lines.push(...C[h],...C[h+1]);
  return{P,Q,lines,at};
}

/* ---------- флеймграф: проект > день > час > вид действия ---------- */
export function flame(E){
  const r=rng(3),N=E.n,P=new Float32Array(N*3),W=6.4,H=.31,Y0=-1.0,arc=x=>{const a=x/W*1.75;return[Math.sin(a)*3.2,Math.cos(a)*3.2-2.75]};
  const keys=[i=>E.proj[i],i=>Math.floor(E.t[i]/24),i=>E.t[i],i=>E.area[i]],frames=[],stacks=Array.from({length:N},()=>[]);
  const rec=(ids,x0,x1,d)=>{const fr={x0,x1,d,p:d>0?E.proj[ids[0]]:-1};frames.push(fr);for(const i of ids)stacks[i].push(fr);if(d>4)return;
    const m=new Map();for(const i of ids){const k=keys[d]?keys[d](i):0;(m.get(k)||m.set(k,[]).get(k)).push(i)}
    if(d===4)return;let g=[...m.values()].sort((a,b)=>b.length-a.length);const o=[];g.forEach((v,k)=>k%2?o.push(v):o.unshift(v));
    let x=x0;for(const v of o){const w=(x1-x0)*v.length/ids.length;if(w>(d?.013:0))rec(v,x,x+w,d+1);x+=w}};
  rec([...Array(N).keys()],-W/2,W/2,0);
  const col=new Float32Array(N);
  for(let i=0;i<N;i++){const s=stacks[i],f=s[Math.floor(Math.pow(r(),.62)*s.length)],w=f.x1-f.x0,g=Math.min(.012,w*.12);let x=f.x0+g+r()*(w-2*g),y=r();
    if(r()<.4){r()<w/(w+H)?y=r()<.5?0:1:x=r()<.5?f.x0+g:f.x1-g} // контур кадра плотнее
    const[a,z]=arc(x);P.set([a,Y0+f.d*(H+.035)+y*H,z+gauss(r)*.012],i*3);col[i]=(f.d+y)/5}
  const Q=new Float32Array(E.chats.length*3);E.chats.forEach((c,i)=>{const[a,z]=arc((r()-.5)*W);Q.set([a,.55+Math.pow(r(),2.4)*.75,z+gauss(r)*.2],i*3)});
  const lines=[];for(const f of frames){const y0=Y0+f.d*(H+.035),y1=y0+H,k=Math.max(1,Math.ceil((f.x1-f.x0)/.2)),g=Math.min(.006,(f.x1-f.x0)*.1);const at=(x,y)=>{const[a,z]=arc(x);return[a,y,z]};
    for(let i=0;i<k;i++){const a=f.x0+g+(f.x1-f.x0-2*g)*i/k,b=f.x0+g+(f.x1-f.x0-2*g)*(i+1)/k;lines.push(...at(a,y0),...at(b,y0),...at(a,y1),...at(b,y1))}lines.push(...at(f.x0+g,y0),...at(f.x0+g,y1),...at(f.x1-g,y0),...at(f.x1-g,y1))}
  return{P,Q,col,lines};
}

/* ---------- Chord: кольцо распределённой хеш-таблицы ---------- */
export function chord(E){
  const r=rng(9),N=E.n,P=new Float32Array(N*3),R=2.05,K=E.chats.length;
  const h=s=>{let x=2166136261;for(const c of s)x=Math.imul(x^c.codePointAt(0),16777619);x^=x>>>15;x=Math.imul(x,2246822507);x^=x>>>13;return(x>>>0)/4294967296};
  const ang=E.chats.map((c,i)=>h((c.title||'x')+i+'|'+c.t)),ord=[...ang.keys()].sort((a,b)=>ang[a]-ang[b]);
  const Q=new Float32Array(K*3),pt=(a,R)=>[Math.cos(a*TAU)*R,Math.sin(a*TAU)*R];
  E.chats.forEach((c,i)=>{const[x,y]=pt(ang[i],R);Q.set([x,y,0],i*3)});
  const succ=a=>{a%=1;let lo=0,hi=K;while(lo<hi){const m=lo+hi>>1;ang[ord[m]]<a?lo=m+1:hi=m}return ord[lo%K]};
  const ch=[];for(let j=0;j<K;j+=3)for(let k=1;k<=7;k++)ch.push([ang[ord[j]],ang[succ(ang[ord[j]]+Math.pow(2,-k))],k]);
  const on=(c,t)=>{const a=pt(c[0],R),b=pt(c[1],R),d=Math.hypot(a[0]-b[0],a[1]-b[1])/(2*R),q=.42; // дуга прогибается к центру и вглубь
    const m=[(a[0]+b[0])*.5*q,(a[1]+b[1])*.5*q],u=1-t;return[a[0]*u*u+2*m[0]*u*t+b[0]*t*t,a[1]*u*u+2*m[1]*u*t+b[1]*t*t,-Math.sin(t*Math.PI)*d*1.25]};
  for(let i=0;i<N;i++){const x=r();
    if(x<.52){const[a,b]=pt(r(),R+.09+E.area[i]*.062+gauss(r)*.007);P.set([a,b,gauss(r)*.02],i*3)}
    else{const p=on(ch[Math.floor(r()*ch.length)],r());P.set([p[0]+gauss(r)*.006,p[1]+gauss(r)*.006,p[2]+gauss(r)*.006],i*3)}}
  const lines=[];for(const c of ch){let p=on(c,0);for(let s=1;s<=14;s++){const q=on(c,s/14);lines.push(...p,...q);p=q}}
  return{P,Q,lines};
}

/* ---------- рельеф: 30 дней x 24 часа, высота = сколько записей ---------- */
export function terrain(E){
  const r=rng(21),N=E.n,D0=(Date.UTC(2026,10,26)-Date.UTC(2025,3,1))/36e5,ND=30,GX=150,GZ=100,SX=5.6,SZ=3.7;
  const c=new Float32Array(ND*24);for(let i=0;i<N;i++){const h=E.t[i]-D0;if(h>=0&&h<ND*24)c[h]++}
  const g=new Float32Array(GX*GZ);let mx=0;
  for(let a=0;a<GX;a++)for(let b=0;b<GZ;b++){const d=a/(GX-1)*(ND-1),h=b/(GZ-1)*23;let s=0,w=0;for(let i=Math.max(0,Math.floor(d)-2);i<=Math.min(ND-1,d+3);i++)for(let j=Math.max(0,Math.floor(h)-3);j<=Math.min(23,h+4);j++){const k=Math.exp(-((d-i)**2)/.7-((h-j)**2)/1.6);s+=k*Math.sqrt(c[i*24+j]);w+=k}g[a*GZ+b]=s/w;mx=Math.max(mx,s/w)}
  const H=(u,v)=>{const x=Math.min(GX-1.001,Math.max(0,u*(GX-1))),y=Math.min(GZ-1.001,Math.max(0,v*(GZ-1))),i=x|0,j=y|0,f=x-i,q=y-j;const t=(a,b)=>g[a*GZ+b];return((t(i,j)*(1-f)+t(i+1,j)*f)*(1-q)+(t(i,j+1)*(1-f)+t(i+1,j+1)*f)*q)/mx};
  const at=(u,v,e=0)=>[(u-.5)*SX,H(u,v)*1.7-.75+e,(v-.5)*SZ],P=new Float32Array(N*3);
  for(let i=0;i<N;i++){const h=E.t[i]-D0,x=r();let u=r(),v=r();
    if(h>=0&&x<.42){u=(Math.floor(h/24)+r()-.5)/(ND-1);v=(h%24+r()-.5)/23}
    else if(x<.8)r()<.5?u=Math.round(u*58)/58:v=Math.round(v*46)/46;
    u=Math.min(1,Math.max(0,u));v=Math.min(1,Math.max(0,v));P.set(at(u,v,gauss(r)*.006),i*3)}
  // настоящий градиентный спуск: из случайных точек вниз по склону
  const lines=[],bead=[];for(let k=0;k<110;k++){let u=.04+r()*.92,v=.04+r()*.92,p=at(u,v,.03);for(let s=0;s<90;s++){const e=.006,gx=(H(u+e,v)-H(u-e,v))/(2*e),gz=(H(u,v+e)-H(u,v-e))/(2*e),l=Math.hypot(gx,gz);if(l<.05)break;const h0=H(u,v);u-=gx/l*.007;v-=gz/l*.009;if(H(u,v)>=h0-1e-4||u<0||u>1||v<0||v>1)break;const q=at(u,v,.03);lines.push(...p,...q);p=q;if(s%9===0)bead.push(q)}bead.push(p)}
  const Q=new Float32Array(E.chats.length*3);E.chats.forEach((c,i)=>Q.set(bead[Math.floor(i*bead.length/E.chats.length)],i*3));
  return{P,Q,lines};
}

/* ---------- Attention: слои трансформера, нити идут к похожим чатам ---------- */
export function attention(E,ix){
  const r=rng(31),N=E.n,L=10,R=1.45,Z=.78,T=Object.keys(TOPICS),ids=[...ix.ids].sort((a,b)=>T.indexOf(E.chats[a].topic)-T.indexOf(E.chats[b].topic)),K=ids.length,pos=new Map(ids.map((i,k)=>[i,k]));
  const near=ids.map(i=>ids.filter(j=>j!==i).map(j=>[dot(ix.vec.get(i),ix.vec.get(j)),pos.get(j)]).sort((a,b)=>b[0]-a[0]).slice(0,24).map(x=>x[1]));
  const zz=l=>(l-(L-1)/2)*Z,th=[];
  for(let l=0;l<L-1;l++)for(let k=0;k<K;k++)th.push([l,k,near[k][(l*5+k%3)%24]]);
  const on=(t,s)=>{const a=t[1]/K*TAU;let d=(t[2]-t[1])/K*TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;const e=s*s*(3-2*s),q=a+d*e,rr=R*(1-.62*Math.abs(d)/Math.PI*Math.sin(s*Math.PI));return[Math.cos(q)*rr,Math.sin(q)*rr,zz(t[0])+s*Z]};
  const P=new Float32Array(N*3);for(let i=0;i<N;i++){let p;if(r()<.3){const l=Math.floor(r()*L),k=Math.floor(r()*K),a=k/K*TAU,w=R+Math.abs(gauss(r))*.05;p=[Math.cos(a)*w,Math.sin(a)*w,zz(l)+gauss(r)*.008]}else p=on(th[Math.floor(r()*th.length)],r());P.set([p[0]+gauss(r)*.005,p[1]+gauss(r)*.005,p[2]],i*3)}
  const Q=new Float32Array(E.chats.length*3);E.chats.forEach((c,i)=>{const k=pos.has(i)?pos.get(i):r()*K,a=k/K*TAU,w=pos.has(i)?R:R+.22;Q.set([Math.cos(a)*w,Math.sin(a)*w,zz(i%L)],i*3)});
  const lines=[];for(const t of th){let p=on(t,0);for(let s=1;s<=10;s++){const q=on(t,s/10);lines.push(...p,...q);p=q}}
  return{P,Q,lines};
}

/* финал: имя, сложенное из всех записей. Области мозга идут слева направо, чаты стоят на краях букв */
export function word(E,lines,W){
  const r=rng(53),N=E.n,K=E.chats.length,cw=1400,fs=lines.length>1?430:250,lh=fs*.86,ch=Math.ceil(lh*lines.length+fs*.4),c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d',{willReadFrequently:true});
  x.font=`700 ${fs}px Geologica, sans-serif`;x.textAlign='center';x.textBaseline='alphabetic';x.letterSpacing=Math.round(fs*.1)+'px';x.fillStyle='#fff';const wide=Math.max(...lines.map(t=>x.measureText(t).width)),k0=Math.min(1,cw*.97/wide);x.font=`700 ${fs*k0}px Geologica, sans-serif`;lines.forEach((t,i)=>x.fillText(t,cw/2,fs*k0*.9+i*lh*k0));
  const im=x.getImageData(0,0,cw,ch).data,on=(a,b)=>a>=0&&b>=0&&a<cw&&b<ch&&im[(b*cw+a)*4+3]>128,ins=[],edge=[];let x0=cw,x1=0,y0=ch,y1=0;
  for(let b=0;b<ch;b++)for(let a=0;a<cw;a++)if(on(a,b)){ins.push([a,b]);if(!on(a-2,b)||!on(a+2,b)||!on(a,b-2)||!on(a,b+2))edge.push([a,b]);x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}
  const s=W/(x1-x0),mx=(x0+x1)/2,my=(y0+y1)/2,P=new Float32Array(N*3),Q=new Float32Array(K*3),T=.16*W/5;
  const pick=[];for(let i=0;i<N;i++){const e=r()<.42,p=(e?edge:ins)[Math.floor(r()*(e?edge:ins).length)];pick.push([(p[0]+r()-mx)*s,(my-p[1]-r())*s,e?(r()*2-1)*T:(r()<.5?-1:1)*T])}
  const ord=[0,1,2,3,4,5,6,7],rank=Array.from({length:N},(_,i)=>i).sort((a,b)=>ord[E.area[a]]-ord[E.area[b]]);pick.sort((a,b)=>a[0]-b[0]);
  // лёгкое перемешивание, чтобы цвета перетекали, а не стояли полосами
  rank.map((id,i)=>[id,i+(r()+r()-1)*N*.09]).sort((a,b)=>a[1]-b[1]).forEach(([id],i)=>{const p=pick[i];if(r()<.035){const a=r()*6.283,q=.2+r()*r()*1.6;P.set([p[0]+Math.cos(a)*q,p[1]+Math.sin(a)*q,p[2]+(r()-.5)*2],id*3)}else P.set(p,id*3)});
  for(let i=0;i<K;i++){const p=edge[Math.floor(r()*edge.length)];Q.set([(p[0]-mx)*s,(my-p[1])*s,(r()<.5?-1:1)*T],i*3)}
  return{P,Q,lines:[]}}
