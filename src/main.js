import*as T from'three';
import{EffectComposer}from'three/addons/postprocessing/EffectComposer.js';
import{RenderPass}from'three/addons/postprocessing/RenderPass.js';
import{UnrealBloomPass}from'three/addons/postprocessing/UnrealBloomPass.js';
import{OutputPass}from'three/addons/postprocessing/OutputPass.js';
import D from'./data.json';
import brainBin from'./brain.bin';
import{rng,readBrain,cortex,TOPICS,buildIndex,search,hnsw,hilbert,flame,chord,terrain,attention,word}from'./forms.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,fmt=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' ');
document.documentElement.classList.add('js');
const SRC=['ChatGPT','DeepSeek','Claude','Google'],MON=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'],MOG=['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const EP=Date.UTC(2025,3,1),day=t=>new Date(EP+t*36e5);
const when=(c)=>{if(c.t<0)return'';const d=day(c.t);return(c.src===1?MON[d.getUTCMonth()]:d.getUTCDate()+' '+MOG[d.getUTCMonth()])+' '+d.getUTCFullYear()};
const esc=s=>s.replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

/* ---------- данные: одна запись = одна точка ---------- */
const chats=D.nodes.map(([src,t,title,topic])=>({src,t,title,topic}));
const n=D.events.reduce((s,e)=>s+e[3],0),E={n,area:new Uint8Array(n),proj:new Uint8Array(n),t:new Uint16Array(n),u:new Float32Array(n),chats};
{let i=0;for(const[t,p,a,c]of D.events)for(let k=0;k<c;k++){E.t[i]=t;E.proj[i]=p;E.area[i++]=a}}
let growT;{ // место на линии времени; чат занимает в 60 раз больше места, чем одна запись
  const W=60,by=chats.map((c,i)=>[c.t<0?1e9:c.t,i]).sort((a,b)=>a[0]-b[0]);const tot=n+by.length*W;let s=0,j=0;growT=[];
  const put=()=>{chats[by[j][1]].u=(s+W/2)/tot;s+=W;if(by[j][0]<1e9)growT.push([s/tot,by[j][0]]);j++};
  for(let i=0;i<n;i++){while(j<by.length&&by[j][0]<=E.t[i])put();E.u[i]=++s/tot;if(i%50===0)growT.push([s/tot,E.t[i]])}while(j<by.length)put()}
const AREAS=[['Мысли ИИ','лобная доля','#efe3c6'],['Команды','моторная и теменная','#ff9e2c'],['Чтение и браузер','затылочная доля','#ff5b2e'],['Речь и поиск','височная доля','#ffd566'],['Правка файлов','мозжечок','#ffb98a'],['Агенты','мост между полушариями','#ff7d9a'],['Мои запросы','ствол, вход в мозг','#6ff2e0'],['Чаты','глубина, память','#aefcf1']];
const cnt=Array(8).fill(0);for(const a of E.area)cnt[a]++;cnt[7]=chats.length;


/* ---------- интерфейс ---------- */
// полоса: ширина куска = число записей; нажатие подсвечивает, подпись одна
const bars={};
function bar(id,items,idle,cb){const el=$('#'+id),out=$('#'+id+'R');el.innerHTML=items.map(([k,name,c,col],i)=>`<button type="button" aria-pressed="false" aria-label="${name}, ${fmt(c)}" style="--c:${col};flex-grow:${Math.sqrt(c)}"></button>`).join('');
  const B=[...el.children],api=bars[id]={i:-1,auto:true,set(i){api.i=i;B.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));const x=items[i];out.innerHTML=x?`${x[1]} <b>${fmt(x[2])}</b>`:idle;cb(x?x[0]:null)},next(){api.set((api.i+1)%items.length)}};
  B.forEach((b,i)=>b.addEventListener('click',()=>{api.auto=false;api.set(api.i===i?-1:i)}));api.set(-1)}
const pc=D.projects.map((p,i)=>[i,p,0]);for(const p of E.proj)pc[p][2]++;pc.sort((a,b)=>(a[0]===10)-(b[0]===10)||b[2]-a[2]);
const FC=['#ffe9a8','#ffd566','#ffc04a','#ffab33','#ff9626','#ff8022','#ff6a24','#f2552a','#d9452a','#b93a28','#8d3224'],TC=['#d8fff7','#b9fbef','#99f6e6','#7df0dd','#66e6d2','#54d8c5','#46c8b6','#3bb7a6','#33a596','#2c9285','#267f74','#216c63'];
const tc=Object.keys(TOPICS).map(k=>[k,TOPICS[k][0],chats.filter(c=>c.topic===k).length]).sort((a,b)=>b[2]-a[2]);
const mk=t=>{const d=day(t);return(d.getUTCFullYear()-2025)*12+d.getUTCMonth()-3},mc=Array(21).fill(0);for(const c of chats)if(c.t>=0)mc[mk(c.t)]++;
$('#months').innerHTML=mc.map(c=>`<i style="height:${Math.max(3,c/Math.max(...mc)*100)}%"></i>`).join('');
const ix=buildIndex(chats);
const st={form:0,from:0,mix:1,hiA:-1,hiP:-1,sel:null,grow:1,playing:false,inside:0,yaw:0,pitch:0,drag:null,mx:0,my:0};
let G=null;
function ask(q){const r=search(ix,chats,q);
  if(!r.hits.length){$('#found').innerHTML='Такого ещё не спрашивал';st.sel=null;G?.select(null);G?.path([]);return}
  $('#found').innerHTML=`${esc(chats[r.hits[0]].title)}`;
  st.sel=r.hits.slice(0,24);G?.select(st.sel);G?.path(r.path)}
$('#ask').addEventListener('submit',e=>{e.preventDefault();ask($('#q').value)});
$('#q').addEventListener('focus',e=>e.target.select());
const areaCb=v=>st.hiA=v??-1,topicCb=k=>{st.tsel=k?chats.map((c,i)=>i).filter(i=>chats[i].topic===k):null;if(st.form===4||st.want===4){st.sel=st.tsel;G?.select(st.sel)}};
bar('areas',AREAS.map((a,i)=>[i,a[0],cnt[i],a[2]]),fmt(n+chats.length)+' точек',areaCb);
bar('projects',pc.map((p,i)=>[...p,FC[i]]),'На что ушли силы',v=>st.hiP=v??-1);
bar('topics',tc.map((p,i)=>[...p,TC[i]]),'Чему я учился',topicCb);
$$('[data-ask]').forEach(a=>a.addEventListener('click',()=>setTimeout(()=>$('#q').focus({preventScroll:true}),still?0:900)));
function grow(v,ui=true){st.grow=v;let t=growT[0][1];for(const g of growT){if(g[0]>v)break;t=Math.max(t,g[1])}const d=day(v>=1?growT.at(-1)[1]:t);$('#date').textContent=(d.getUTCFullYear()*12+d.getUTCMonth()>=2026*12+9?d.getUTCDate()+' '+['октября','ноября','декабря'][d.getUTCMonth()-9]:MON[d.getUTCMonth()])+' '+d.getUTCFullYear();
  const m=(d.getUTCFullYear()-2025)*12+d.getUTCMonth()-3;$$('#months i').forEach((b,i)=>b.classList.toggle('off',i>m));if(ui)$('#grow').value=v*1000}
$('#grow').addEventListener('input',e=>{st.playing=false;st.grew=true;grow(e.target.value/1000,false)});
$('#play').addEventListener('click',()=>{if(still){grow(1);return}st.playing=true;grow(0)});
ask('Java');grow(1);

/* ---------- сцена ---------- */
function scene(){
  const cv=$('#gl'),R=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});
  R.setClearColor(0x070808);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
  const S=new T.Scene(),C=new T.PerspectiveCamera(34,1,.05,60),root=new T.Group();S.add(root);
  const B=readBrain(brainBin.buffer.slice(brainBin.byteOffset,brainBin.byteOffset+brainBin.byteLength));
  const F=[cortex(E,B),hnsw(E,ix),hilbert(E),flame(E),chord(E),terrain(E),attention(E,ix),innerWidth<=800?word(E,['BRAIN','ILIM'],2.3):word(E,['BRAIN ILIM'],5.2)];
  const TAU2=Math.PI*2,r=rng(77),U={uMix:{value:1},uT:{value:0},uPx:{value:1},uWA:{value:1},uFl:{value:0},uGrow:{value:2},uHiA:{value:-1},uHiP:{value:-1},uSel:{value:0},uAmp:{value:still?0:1},uG:{value:.3},uHl:{value:0},uTe:{value:0},uE:{value:.4},uD:{value:6.6},uOff:{value:0},uSA:{value:1},uV:{value:0},uIn:{value:0},uIm:{value:0},uM:{value:new T.Vector3()},uSc:{value:1},uRes:{value:new T.Vector2(1,1)},uCol:{value:AREAS.map(a=>new T.Color(a[2]))}};
  const noise=`vec3 cu(vec3 p){return vec3(sin(p.y*1.7+p.z*2.3)+sin(p.z*3.1-p.x),sin(p.z*1.9+p.x*2.1)+sin(p.x*2.7-p.y),sin(p.x*1.5+p.y*2.9)+sin(p.y*3.3-p.z));}`;
  const vs=`attribute vec3 pA,pB,nor;attribute float shade,seed,area,proj,u,flm,sel;uniform vec2 uRes;uniform float uIm;uniform vec3 uM;uniform float uOff,uSA,uV,uIn,uSc;varying vec2 vS;varying float vR,vN;uniform float uTe,uE,uG,uHl,uMix,uT,uPx,uWA,uFl,uGrow,uHiA,uHiP,uSel,uAmp;uniform vec3 uCol[8];varying vec3 vC;varying float vA;${noise}
  void main(){float k=clamp(uMix*1.55-seed*.55,0.,1.);k=k*k*(3.-2.*k);float b=sin(k*3.14159)*uAmp;vec3 p=mix(pA*uSA,pB,k);
   vec3 q=cu(p*1.3+vec3(seed*2.,uT*.2,0.));p+=q*b*.42+normalize(p+vec3(.001))*b*(.25+seed*.9);p+=cu(p*2.+uT*.35+seed*6.)*.0045*uAmp;
   p*=1.-uIm*.94*smoothstep(0.,1.,b); // перед именем всё схлопывается в точку
   vec2 md=p.xy-uM.xy;float mf=exp(-dot(md,md)*7.)*uM.z;p+=vec3(normalize(md+vec2(.0001))*mf*.25,mf*(seed*1.5-.35))+cu(p*3.+uT)*mf*.10;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   ${'#'}ifndef ECHO
   mv.z+=uOff*(1.-k);
   ${'#'}endif
   gl_Position=projectionMatrix*mv;float d=-mv.z;
   vec3 nn=normalize(normalMatrix*nor),v=normalize(-mv.xyz);float f=dot(nn,v),face=smoothstep(-.12,.35,f),rim=pow(1.-abs(f),2.2);
   float sh=pow(clamp(shade*1.12,0.,1.),3.2),lum=mix(1.,.02+face*(.05+1.7*sh)+rim*.5*step(-.25,f),uWA);lum=mix(lum,.10+1.25*sh+.35*rim,uIn*uWA);lum*=mix(1.,smoothstep(1.9,-1.7,(d-DIST)/uSc),.72*(1.-uWA));
   vec3 c=uCol[int(area+.5)];c=mix(c,mix(mix(vec3(.75,.1,.03),vec3(1.,.42,.07),smoothstep(0.,.5,flm)),vec3(1.,.9,.55),smoothstep(.45,1.,flm)),uFl);
   c=mix(c,mix(mix(vec3(1.,.22,.06),vec3(1.,.66,.2),smoothstep(0.,.45,u)),mix(vec3(1.,.95,.8),vec3(.3,.95,.85),smoothstep(.75,1.,u)),smoothstep(.35,.75,u)),uHl);
   float ty=clamp((p.y+.72)/1.5,0.,1.);c=mix(c,mix(mix(vec3(.34,.07,.03),vec3(1.,.42,.1),smoothstep(0.,.35,ty)),mix(vec3(1.,.86,.55),vec3(.55,1.,.92),smoothstep(.7,1.,ty)),smoothstep(.3,.75,ty)),uTe*TEK);
   float tw=.75+.45*sin(uT*(.6+seed*1.8)+seed*40.);
   if(area>5.5&&area<6.5)tw+=2.2*uWA*pow(.5+.5*sin(p.y*5.-uT*4.),8.);
   float on=1.;if(uHiA>-.5)on*=abs(area-uHiA)<.5?1.9:.10;if(uHiP>-.5)on*=abs(proj-uHiP)<.5?1.8:.10;
   float sz=SIZE;
   ${'#'}ifdef CH
   on*=mix(1.,mix(.10,2.1,sel),uSel);sz*=1.+sel*uSel*.9;lum=1.;
   ${'#'}else
   on*=mix(1.,.38,uSel);
   ${'#'}endif
   float g=step(u,uGrow);on*=g*(1.+4.*smoothstep(uGrow-.012,uGrow,u)*step(uGrow,.9995));
   float near=smoothstep(1.7,.25,d);sz*=1.+near*2.2;
   ${'#'}ifdef ECHO
   g=1.;on=uE/uG*(1.+b)*smoothstep(.7,2.6,d);lum=1.;sz*=1.+smoothstep(4.,1.,d)*1.4;on*=smoothstep(.35,2.6,length(gl_Position.xy/gl_Position.w*vec2(1.7,1.25))+smoothstep(6.,14.,d)*.8+.55);
   ${'#'}endif
   float ps=clamp(uPx*sz*(.7+seed*.75)/d,1.,uPx*.06),st=1.;vS=vec2(0.);vR=1.;vN=near*smoothstep(uPx*.008,uPx*.03,ps);
   vC=c*lum*tw*on*(1.+b*.5)*uG*(1.-uIm*.985*smoothstep(.25,.95,b));vA=(1.-near*.86)*g*smoothstep(.06,.35,d);
   ${'#'}ifndef ECHO
   vec4 pc=projectionMatrix*(mv-vec4(0.,0.,uV,0.));vec2 a=gl_Position.xy/gl_Position.w,dl=(a-pc.xy/pc.w)*.5*uRes;float L=length(dl),mL=min(L,uPx*.085);dl*=mL/max(L,.001);
   gl_Position.xy=(a-dl/uRes)*gl_Position.w;vR=ps/(ps+mL);vS=vec2(dl.x,-dl.y)*.5/(ps+mL);vA*=pow(vR,.95);ps+=mL;
   ${'#'}endif
   gl_PointSize=ps;}`;
  const fs=`varying vec3 vC;varying float vA,vR,vN;varying vec2 vS;void main(){vec2 q=gl_PointCoord-.5;float d=length(q-vS*clamp(dot(q,vS)/max(dot(vS,vS),1e-6),-1.,1.))/vR;if(d>.5)discard;float a=mix(smoothstep(.5,.08,d),smoothstep(.5,.43,d)*(.5+.5*smoothstep(.15,.46,d)),vN);gl_FragColor=vec4(vC*a*vA*GAIN,1.);}`;
  const mat=(sz,gain,ch)=>new T.ShaderMaterial({uniforms:U,vertexShader:vs.replace('SIZE',sz).replace('DIST','uD').replace('uniform float uTe','uniform float uD,uTe'),fragmentShader:fs.replace('GAIN',gain),defines:ch?{CH:1,TEK:'0.'}:{TEK:'1.'},transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending});
  const f1=(N,fn)=>new T.BufferAttribute(Float32Array.from({length:N},(_,i)=>fn(i)),1);
  const cloud=(N,key,o,m)=>{const g=new T.BufferGeometry(),A=F.map(f=>new T.BufferAttribute(f[key],3));g.setAttribute('position',A[0]);for(const k in o)g.setAttribute(k,o[k]);g.setAttribute('pA',A[0]);g.setAttribute('pB',A[0]);const p=new T.Points(g,m);p.frustumCulled=false;root.add(p);return{g,A,p}};
  const pts=cloud(n,'P',{nor:new T.BufferAttribute(F[0].NO,3),shade:new T.BufferAttribute(F[0].SH,1),seed:f1(n,()=>r()),area:f1(n,i=>E.area[i]),proj:f1(n,i=>E.proj[i]),u:f1(n,i=>E.u[i]),flm:new T.BufferAttribute(F[3].col,1),sel:f1(n,()=>0)},mat('.0135','1.'));
  const K=chats.length,selA=f1(K,()=>0),mem=cloud(K,'Q',{nor:f1(1,()=>0)&&new T.BufferAttribute(new Float32Array(K*3).fill(.577),3),shade:f1(K,()=>1),seed:f1(K,()=>r()),area:f1(K,()=>7),proj:f1(K,()=>-9),u:f1(K,i=>chats[i].u),flm:f1(K,()=>1),sel:selA},mat('.042','1.1',1));

  // эхо: те же самые точки ещё раз, в несколько раз больше, вокруг камеры
  const echo=new T.Group();S.add(echo);echo.scale.setScalar(3.1);const em=mat('.016','ECG');em.defines={TEK:'1.',ECHO:1};em.fragmentShader=em.fragmentShader.replace('ECG','.5');const ep=new T.Points(pts.g,em);ep.frustumCulled=false;echo.add(ep);

  // встречный поток: частицы в объёме вокруг камеры, летят навстречу и вытягиваются от скорости
  const SL=15,SN=innerWidth<=800?7000:14000,sg=new T.InstancedBufferGeometry(),sq=rng(41),sp=new Float32Array(SN*4),sc=new Float32Array(SN*3),SC=['#efe3c6','#ff9e2c','#ff6a2e','#6ff2e0','#ffd566','#ff9e2c'].map(c=>new T.Color(c));
  for(let i=0;i<SN;i++){const a=sq()*TAU2,R0=.1+Math.pow(sq(),.62)*5.6;sp.set([Math.cos(a)*R0,Math.sin(a)*R0,sq()*SL,sq()],i*4);SC[Math.floor(sq()*6)].toArray(sc,i*3)}
  sg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));sg.setIndex([0,1,2,0,2,3]);sg.setAttribute('ip',new T.InstancedBufferAttribute(sp,4));sg.setAttribute('ic',new T.InstancedBufferAttribute(sc,3));sg.instanceCount=SN;
  const sm=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,uniforms:{tr:{value:0},v:{value:0},g:{value:.3},rl:{value:0},px:U.uPx,res:U.uRes},
    vertexShader:`attribute vec4 ip;attribute vec3 ic;uniform float tr,v,g,rl,px;uniform vec2 res;varying vec2 q;varying vec2 hr;varying vec3 c;varying float bk;
    void main(){float z=-mod(ip.z-tr,${SL}.),a=rl+z*.05;vec2 xy=mat2(cos(a),sin(a),-sin(a),cos(a))*ip.xy;vec4 A=projectionMatrix*vec4(xy,z,1.),P=projectionMatrix*vec4(xy,z-v,1.);
     vec2 n=A.xy/A.w,dl=(n-P.xy/P.w)*.5*res;float L=length(dl),m=min(L,px*.42);vec2 dir=L>.01?dl/L:vec2(1.,0.);
     float s4=ip.w*ip.w*ip.w,r=clamp(px*(.0042+.013*s4)/-z,1.,px*.03),h=m*.5+r;q=position.xy*vec2(h,r);hr=vec2(h,r);
     vec2 o=n*.5*res-dir*m*.5+dir*q.x+vec2(-dir.y,dir.x)*q.y;gl_Position=vec4(o*2./res,0.,1.);if(-z<.05)gl_Position=vec4(2.,2.,2.,1.);
     bk=smoothstep(px*.007,px*.02,r);float f=smoothstep(15.,8.,-z)*smoothstep(.05,.45,-z);c=ic*g*f*(.35+1.1*s4)*pow(r/h,.55)*(1.-.72*bk);}`,
    fragmentShader:`varying vec2 q;varying vec2 hr;varying vec3 c;varying float bk;void main(){float d=length(vec2(max(abs(q.x)-(hr.x-hr.y),0.),q.y))/hr.y;if(d>1.)discard;float a=mix(smoothstep(1.,.1,d),smoothstep(1.,.86,d)*(.5+.5*smoothstep(.3,.92,d)),bk);gl_FragColor=vec4(c*a*(.4+.6*smoothstep(-hr.x,hr.x,q.x)),1.);}`});
  const stream=new T.Mesh(sg,sm);stream.frustumCulled=false;S.add(stream);

  // нервные волокна через весь экран, по ним бегут импульсы
  const ax=[],aa=[],as=[],ae=[];{const q=rng(19); // общее поле течения: всё закручивается вокруг формы, соседние волокна идут рядом
    const flow=(x,y,z)=>{const r=Math.hypot(x*.62,y)+.2,n=Math.sin(x*.42+z*.7)*1.1+Math.sin(y*.55-z*.5+1.3)*.9,k=n*.42;let a=-y/r*1.5+Math.cos(k*3)*.45*Math.sin(y*.6+z),b=x*.62/r+Math.sin(k*3)*.45*Math.cos(x*.5+z);a-=x/r*.10;b-=y/r*.10;return[a,b,Math.sin(x*.3+y*.4)*.25]};
    for(let i=0;i<96;i++){const a0=q()*TAU2,R0=2.4+Math.sqrt(q())*7.4,z0=-.8-q()*6,sp=q(),ph=q()*20,len=7+q()*9,m=3+Math.floor(q()*4);
      for(let b=0;b<m;b++){let p=[Math.cos(a0)*R0*1.5+(q()-.5)*.55,Math.sin(a0)*R0*.9+(q()-.5)*.55,z0+(q()-.5)*.6],L=0;const l=len*(.6+q()*.4);while(L<l){const d=flow(...p),h=Math.hypot(...d)||1,n=p.map((v,k)=>v+d[k]/h*.14);ax.push(...p,...n);const e=x=>Math.min(1,Math.min(x,l-x)/1.6);aa.push(ph+L+b*.35,ph+L+.14+b*.35);as.push(sp,sp);ae.push(e(L),Math.max(0,e(L+.14)));p=n;L+=.14}}}}
  const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(ax,3));ag.setAttribute('a',new T.Float32BufferAttribute(aa,1));ag.setAttribute('s',new T.Float32BufferAttribute(as,1));ag.setAttribute('e0',new T.Float32BufferAttribute(ae,1));
  const axm=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0},b:{value:0},ca:{value:new T.Color('#ff9e2c')},cb:{value:new T.Color('#6ff2e0')}},
    vertexShader:`attribute float a,s,e0;uniform float t,b;varying float v,m;void main(){vec3 p=position;p+=vec3(sin(p.y*.8+t*.35+s*6.),sin(p.x*.7-t*.3+s*4.),0.)*.14;vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;float w=fract((a-t*(1.1+s*1.5))/7.);float pulse=pow(w,7.)*smoothstep(1.,.96,w)*(1.+b*1.5);float r=length(p.xy*vec2(.62,1.));v=(.15+pulse*1.9)*e0*smoothstep(.9,3.4,r)*smoothstep(-17.,-7.,e.z);m=s;}`,
    fragmentShader:`uniform vec3 ca,cb;varying float v,m;void main(){gl_FragColor=vec4(mix(ca,cb,step(.58,m))*v,1.);}`});
  const axo=new T.LineSegments(ag,axm);axo.frustumCulled=false;axo.renderOrder=-.5;S.add(axo);

  // линии каждой формы
  const LM=(c,o)=>new T.LineBasicMaterial({color:c,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,userData:{o}});
  const seg=(a,c,o,f)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));const l=new T.LineSegments(g,LM(c,o));l.material.userData.o=o;l.form=f;l.frustumCulled=false;root.add(l);return l};
  const syn=[],q0=F[0].Q;ix.layers[0].adj.forEach((s,i)=>{for(const j of s)if(j>i){const a=[q0[i*3],q0[i*3+1],q0[i*3+2]],b=[q0[j*3],q0[j*3+1],q0[j*3+2]];if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1.5)syn.push(...a,...b)}});
  const L=[seg(syn,0x6ff2e0,.07,0),seg(F[1].lines,0x6ff2e0,.10,1),seg(F[2].lines,0xffb060,.5,2),seg(F[2].lines,0x6ff2e0,.09,2),seg(F[3].lines,0xffa040,.42,3),seg(F[4].lines,0xff8a2c,.05,4),seg(F[5].lines,0x6ff2e0,.35,5),seg(F[6].lines,0xffa040,.05,6)];

  // стеклянная оболочка коры
  const mg=new T.BufferGeometry();mg.setAttribute('position',new T.BufferAttribute(B.pos,3));mg.setAttribute('normal',new T.BufferAttribute(B.nor,3));mg.setAttribute('s',new T.BufferAttribute(Float32Array.from(B.s,v=>1-v/255),1));mg.setIndex(new T.BufferAttribute(B.f,1));
  const glass=new T.Mesh(mg,new T.ShaderMaterial({uniforms:{o:{value:1},uIn:U.uIn},transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`attribute float s;varying float f,g;void main(){vec4 m=modelViewMatrix*vec4(position,1.);f=dot(normalize(normalMatrix*normal),normalize(-m.xyz));g=s;gl_Position=projectionMatrix*m;}`,fragmentShader:`uniform float o,uIn;varying float f,g;void main(){if(f<0.&&uIn<.01)discard;float r=pow(1.-abs(f),2.6)*(f<0.?uIn*.5:1.-.45*uIn);gl_FragColor=vec4((vec3(1.,.66,.34)*r*.16+vec3(.5,.36,.2)*pow(g,3.)*.03)*o,1.);}`}));root.add(glass);

  // туман позади
  const fog=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:U.uT,a:{value:1},m:{value:new T.Vector2()},k:{value:1},z:{value:1},c:{value:new T.Color('#6a2a06')},c2:{value:new T.Color('#0b4a44')}},vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}`,fragmentShader:`uniform float t,a;uniform vec2 m;uniform float k,z;uniform vec3 c,c2;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   float fb(vec2 p){float s=0.,w=.5;for(int i=0;i<5;i++){s+=w*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;w*=.5;}return s;}
   void main(){vec2 p=vec2(v.x*a,v.y)*1.15*z+m*.12;vec2 q=vec2(fb(p+t*.06),fb(p+vec2(5.2,1.3)-t*.05));vec2 r=vec2(fb(p+2.6*q+vec2(1.7,9.2)+t*.09),fb(p+2.6*q+vec2(8.3,2.8)-t*.07));float f=fb(p+2.8*r);
   float A=smoothstep(.38,.86,f),B=smoothstep(.42,.8,r.x)*smoothstep(.3,.7,q.y);float ridge=pow(1.-abs(2.*f-1.),7.);
   gl_FragColor=vec4(vec3(.0021,.0024,.0024)+(c*(A*A*.30+ridge*.10+.02)+c2*(B*.30+.025))*k+(h(gl_FragCoord.xy)-.5)*.0014,1.);}`}));fog.renderOrder=-1;fog.frustumCulled=false;S.add(fog);

  // путь поиска
  const pg=new T.BufferGeometry(),pm=new T.ShaderMaterial({uniforms:{h:{value:0},px:U.uPx,o:{value:0}},transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`attribute float a;uniform float h,px;varying float v;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;v=step(a,h)*(1.5+3.*smoothstep(h-.1,h,a))*smoothstep(.3,3.,-m.z);gl_PointSize=min(px*(.034+.03*smoothstep(h-.05,h,a))/-m.z,px*.03);}`,fragmentShader:`uniform float o;varying float v;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.72,.3)*smoothstep(.5,.0,d)*v*o,1.);}`}),pp=new T.Points(pg,pm);pp.frustumCulled=false;pp.visible=false;root.add(pp);let pT=0;

  const cmp=new EffectComposer(R,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType}));cmp.addPass(new RenderPass(S,C));const bloom=new UnrealBloomPass(new T.Vector2(1,1),.42,.6,.22);cmp.addPass(bloom);cmp.addPass(new OutputPass());
  let w,h,small,pr=Math.min(devicePixelRatio,2);
  const secs=$$('section'),nav=$$('.dots a');let tops=[],hs=[];const measure=()=>{tops=secs.map(s=>s.offsetTop);hs=secs.map(s=>s.offsetHeight)};
  const size=()=>{w=innerWidth;h=cv.clientHeight||innerHeight;small=w<=800;R.setPixelRatio(pr);R.setSize(w,h,false);cmp.setPixelRatio(pr);cmp.setSize(w,h);bloom.setSize(w*pr/2,h*pr/2);fog.material.uniforms.a.value=w/h;C.aspect=w/h;U.uRes.value.set(w*pr,h*pr);measure()};size();addEventListener('resize',size);

  // кадр для каждой главы: дистанция, поворот, наклон, сдвиг картинки в долях экрана (компьютер | телефон)
  const V={0:{d:5.6,y:.42,p:.10,s:[.03,.045],m:[0,.07],md:12.4,spin:.06},1:{d:6.9,y:.5,p:.36,s:[0,.075],m:[0,.09],md:13.6,spin:.06},2:{d:6.3,y:.5,p:.5,s:[0,.05],m:[0,.1],md:13.2,spin:.06},3:{d:5.4,y:0,p:.07,s:[0,.06],m:[0,.08],md:16.5,spin:0},4:{d:7.2,y:-.5,p:-.42,s:[0,.05],m:[0,.08],md:15.5,spin:0},5:{d:6.3,y:.5,p:.55,s:[0,.09],m:[0,.09],md:14.2,spin:.05},6:{d:6.3,y:.1,p:.07,s:[0,.03],m:[0,.05],md:8.6,spin:0},7:{d:7,y:0,p:0,s:[0,.03],m:[0,.06],md:12,spin:0}};
  // пролёт внутрь: во сколько раз вырастает система, где камера вылетает, куда довернуть
  const Z={0:{s:2.5,e:-1.9,y:1.15,p:0},1:{s:2.3,e:-.7,y:.3,p:-.04},2:{s:2.3,e:-.5,y:.28,p:-.5},3:{s:1.7,e:-.2,y:0,p:-.07},4:{s:1.9,e:.35,y:.5,p:.42},5:{s:2.1,e:-1.7,y:.2,p:-.46},6:{s:1.35,e:-2.1,y:-.1,p:-.07},7:{s:1,y:0,p:0}};
  const cur={d:9.5,y:.42,p:.1,sx:.03,sy:0,spin:0,dv:0,sc:1,v:0,tr:0,rel:0,fov:34,roll:0,oa:0,osc:1};let cs=0,ys=scrollY;
  const sm01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
  // путь в разделе: 0 вход, 1 вылет к следующей форме
  const at=(i,y)=>{const q=i?(y-tops[i]+innerHeight*.5)/hs[i]:.24+.76*y/(hs[0]-innerHeight*.5);return Math.max(0,Math.min(1,q))};
  const pose=(i,q)=>{const key=+secs[i].dataset.form,v=V[key],z=Z[key],d0=small?v.md:v.d*Math.max(1,1.72/(w/h));if(still)return{v,z,d:d0,dv:0,sc:1};
    const a=Math.max(0,1-q/.16),x=Math.max(0,(q-.32)/.68),g=Math.pow(x,1.25),dn=d0*(1+.9*a*a-.12*sm01((q-.16)/.3));if(z.e==null)return{v,z,d:dn,dv:0,sc:1};return{v,z,d:dn+(z.e-dn)*g,dv:sm01(x*1.5),sc:1+(z.s-1)*sm01(x*1.25)}};
  const go=j=>{if(j===st.form)return;st.from=st.form;st.form=j;st.mix=0;const od=cur.d,ps=pose(cs,at(cs,ys));cur.d=ps.d;cur.oa=ps.d-od;cur.osc=cur.sc;cur.sc=ps.sc;cur.y=Math.atan2(Math.sin(cur.y+cur.spin+st.yaw),Math.cos(cur.y+cur.spin+st.yaw));cur.spin=0;st.yaw=0;cur.p+=cur.yp-ps.dv*ps.z.p;cur.y-=ps.dv*ps.z.y;cur.dv=ps.dv;cur.yp=ps.dv*ps.z.p;for(const c of[pts,mem]){c.g.setAttribute('pA',c.A[st.from]);c.g.setAttribute('pB',c.A[j])}};
  let want=0;cur.yp=0;
  const scan=()=>{const m=innerHeight*.5;let s=secs[0];for(const x of secs)if(x.getBoundingClientRect().top<m)s=x;if(s!==scan.s){scan.s=s;secs.forEach(x=>x.classList.toggle('on',x===s));nav.forEach(a=>a.getAttribute('href')==='#'+s.id?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
      st.hiA=s.id==='cortex'&&bars.areas.i>=0?bars.areas.i:-1;st.hiP=s.id==='flame'&&bars.projects.i>=0?pc[bars.projects.i][0]:-1;
      st.want=+s.dataset.form;if(s.id==='chord'){st.sel=st.tsel;G?.select(st.sel)}if(s.id==='hnsw')ask($('#q').value);st.cyc=0}};
  addEventListener('scroll',scan,{passive:true});scan();

  // щипок и Ctrl+колесо не растягивают страницу, а двигают камеру по тому же пути, что и прокрутка
  if(!still){document.documentElement.classList.add('fly');const push=y=>scrollBy({top:y,behavior:'instant'});
    addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();push(Math.max(-190,Math.min(190,-e.deltaY*(e.deltaMode?60:14))))},{passive:false});
    let pd=0;const dist=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
    addEventListener('touchstart',e=>{pd=e.touches.length===2?dist(e):0},{passive:true});
    addEventListener('touchmove',e=>{if(e.touches.length!==2||!pd)return;if(e.cancelable)e.preventDefault();const d=dist(e);push(Math.log(d/pd)*innerHeight*.95);pd=d},{passive:false});
    let gs=1;addEventListener('gesturestart',e=>{e.preventDefault();gs=1});addEventListener('gesturechange',e=>{e.preventDefault();if(!pd)push(Math.log(e.scale/gs)*innerHeight*.95);gs=e.scale})}

  // с последнего экрана сразу в начало, одним взрывом, без прокрутки назад через все формы
  $('.again').addEventListener('click',e=>{e.preventDefault();scrollTo({top:0,behavior:'instant'});ys=0;history.replaceState(null,'','#cortex');$('.mark').focus({preventScroll:true})});

  // мышь и палец
  addEventListener('pointermove',e=>{st.mx=e.clientX/w*2-1;st.my=e.clientY/h*2-1;st.px=e.clientX;st.py=e.clientY;st.over=e.pointerType==='mouse'&&!e.target.closest?.('.ctl>*,button,a,input,footer');if(st.drag){st.yaw+=(e.clientX-st.drag[0])*.006;st.pitch=Math.max(-.7,Math.min(.7,st.pitch+(e.clientY-st.drag[1])*.004));st.drag=[e.clientX,e.clientY]}});
  addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&!e.button&&!e.target.closest('button,a,input,label,footer,p,h1,h2,li,table')){st.drag=[e.clientX,e.clientY];e.preventDefault();document.body.style.cursor='grabbing'}});
  addEventListener('pointerup',()=>{st.drag=null;document.body.style.cursor=''});

  // подписи к чатам
  const LB=$('#labels'),nl=innerWidth<=800?0:3,lab=Array.from({length:nl},()=>{const e=document.createElement('div');LB.append(e);return{e,i:-1,t:0}}),v3=new T.Vector3();
  const scr=(i,f=F[st.form].Q)=>{v3.fromArray(f,i*3).applyMatrix4(root.matrixWorld).project(C);return[(v3.x*.5+.5)*w,(-v3.y*.5+.5)*h,v3.z]};
  const tip=$('#tip'),info=c=>`${esc(c.title)}<small>${SRC[c.src]}${when(c)?', '+when(c):''}</small>`,lr=rng(5);
  const fl=Array.from({length:innerWidth<=800?2:3},()=>{const e=document.createElement('div');e.className='fly';LB.append(e);return{e,i:-1}}),vv=new T.Vector3();
  const flyby=()=>{const Q=F[st.form].Q,ok=st.mix>=1&&cur.dv>.5&&cs<secs.length-1,pos=i=>{vv.fromArray(Q,i*3).applyMatrix4(root.matrixWorld);const z=C.position.z-vv.z;vv.project(C);return[(vv.x*.5+.5)*w,(-vv.y*.5+.5)*h,z]};
    for(const l of fl){if(l.i>=0){const[x,y,z]=pos(l.i);if(!ok||z<.3||z>4.2||x<-60||x>w*.84||y<0||y>h){l.i=-1;l.e.style.opacity=0}else{l.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${Math.max(.86,Math.min(1.6,1.5/z)).toFixed(3)})`;l.e.style.opacity=(sm01((4-z)/1.2)*sm01((z-.3)/.4)).toFixed(2)}}
      else if(ok)for(let k=0;k<10;k++){const i=ix.ids[Math.floor(lr()*ix.ids.length)],[x,y,z]=pos(i);if(z<1.6||z>3.6||x<w*.06||x>w*(small?.45:.72)||y<90||y>h*.82||fl.some(o=>o.i===i||(o.i>=0&&Math.abs(o.y-y)<90)))continue;l.i=i;l.y=y;l.e.innerHTML=info(chats[i]);break}}};
  const labels=now=>{flyby();const ok=cur.dv<.12&&st.mix>=1&&scan.s.matches('#hnsw')&&innerHeight>500&&scrollY<document.body.scrollHeight-innerHeight*1.4,used=[];
    for(const l of lab){if(!ok){l.e.style.opacity=0;l.i=-1;l.t=0;continue}
      if(l.i<0||now>l.t||chats[l.i].u>st.grow||(st.sel&&(st.form===1||st.form===4)&&!st.sel.includes(l.i))){l.e.style.opacity=0;if(l.i>=0){l.i=-1;l.t=now+.3;continue}if(now<l.t)continue;
        const pool=(st.form===1||st.form===4)&&st.sel?st.sel:ix.ids;for(let k=0;k<14;k++){const i=pool[Math.floor(lr()*pool.length)],[x,y]=scr(i);if(chats[i].u>st.grow||lab.some(o=>o.i===i))continue;
          const lo=small?.03:st.form===2?.04:.2,hi=small?.5:st.form===2?.42:.84;if(x<w*lo||x>w*hi||y<100||y>h*(small?.2:.7))continue;if(lab.some(o=>o!==l&&o.i>=0&&Math.abs(o.y-y)<84&&Math.abs(o.x-x)<250))continue;l.i=i;l.t=now+5+lr()*5;l.x=x;l.y=y;l.e.innerHTML=info(chats[i]);break}
        if(l.i<0)continue}
      const[x,y]=scr(l.i);l.x=x;l.y=y;l.e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;l.e.style.opacity=x<w-150?1:0}
    let best=-1,bd=18;if(ok&&st.over&&!st.drag)for(const i of ix.ids){if(chats[i].u>st.grow)continue;const[x,y]=scr(i),d=Math.hypot(x-st.px,y-st.py);if(d<bd){bd=d;best=i}}
    tip.hidden=best<0;if(best>=0){if(tip.i!==best){tip.innerHTML=info(chats[best]);tip.i=best}tip.style.transform=`translate(${Math.min(st.px+16,w-250)}px,${st.py+16}px)`}};

  const off=new T.Vector3(),iq=new T.Quaternion();let last=performance.now(),slow=0,frames=0;const ease=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
  function frame(t){
    if(!document.hidden){let dt=Math.min(.05,(t-last)/1000);const raw=t-last;last=t;
      if(frames++>60&&raw<400){slow=slow*.96+raw*.04;if(slow>27&&pr>.8){pr=Math.max(.75,pr*.8);slow=16;frames=0;size()}} // слабый компьютер: меньше пикселей, те же точки
      U.uT.value+=still?0:dt;const now=t/1000;
      ys=still?scrollY:Math.abs(ys-scrollY)<.3?scrollY:ease(ys,scrollY,4.2,dt);
      let wi=0;for(let i=0;i<tops.length;i++)if(tops[i]<=ys+innerHeight*.5)wi=i;want=+secs[wi].dataset.form;
      if(wi!==cs&&(st.mix>=1||want===st.form)){cs=wi;go(want)}
      secs.forEach((x,i)=>x.classList.toggle('deep',!still&&i<secs.length-1&&i===wi&&at(i,ys)>.5));
      if(st.mix<1)st.mix=still?1:Math.min(1,st.mix+dt/(want!==st.form?.7:1.7));
      U.uMix.value=st.mix;const e=st.mix*st.mix*(3-2*st.mix),wt=f=>(st.form===f?e:0)+(st.from===f&&st.form!==f?1-e:0);
      const a0=st.form===0&&st.from===0?1:wt(0);U.uWA.value=a0;U.uFl.value=wt(3);U.uHl.value=wt(2);U.uTe.value=wt(5);{const full=st.from===st.form,h=full&&st.form===2?1:wt(2),q=full&&st.form===4?1:wt(4),w1=full&&st.form===1?1:wt(1);U.uE.value=.36-h*.17+q*.75+w1*.12-(st.form===7?.24*e:0);fog.material.uniforms.k.value=1+h*1.1+q*1.2+w1*.6}U.uD.value=cur.d;U.uG.value=[.42,.62,.3,.5,.55,.62,.4,small?.13:.27].reduce((s,g,i)=>s+g*(st.form===i&&st.from===i?1:wt(i)),0)*(st.form===0?1-.7*cur.dv:st.form===3?1-.6*cur.dv:st.form===2||st.form===6?1+.7*cur.dv:1);
      glass.material.uniforms.o.value=st.form===0?(st.from===0?1:Math.max(0,st.mix*2.5-1.5)):st.from===0?Math.max(0,1-st.mix*4):0;glass.visible=glass.material.uniforms.o.value>.01;
      if(!still&&st.mix>=1&&st.want===st.form){st.cyc=(st.cyc||0)+dt;const b=st.form===3?bars.projects:st.form===4?bars.topics:null;if(b?.auto&&st.cyc>1.9){st.cyc=0;b.next()}if(st.form===2&&!st.grew&&st.cyc>.6){st.grew=true;st.playing=true;grow(0)}}
      if(st.playing){grow(Math.min(1,st.grow+dt/11));if(st.grow>=1)st.playing=false}
      U.uGrow.value=st.form===2?(st.grow>=1?2:st.grow):2;
      U.uHiA.value=st.hiA;U.uHiP.value=st.hiP;
      const so=(st.form===1||st.form===4)&&st.sel&&st.mix>.6?1:0;U.uSel.value=ease(U.uSel.value,so,5,dt);
      for(const l of L){const on=st.form===l.form?(st.from===l.form?1:Math.max(0,st.mix*3-2)):st.from===l.form?Math.max(0,1-st.mix*5):0;l.material.opacity=on*l.material.userData.o*(l.form===1?1-.55*U.uSel.value:1);l.visible=on>.01}
      L[2].geometry.setDrawRange(0,st.grow>=1?1e9:Math.floor(st.grow*511)*2);
      if(st.form===1&&st.mix>.9)pT+=dt;pp.visible=st.form===1&&pg.attributes.position&&st.mix>.9;pm.uniforms.h.value=still?1.2:pT/2.6;pm.uniforms.o.value=1;
      const ps=pose(cs,at(cs,ys)),v=ps.v,k=still?99:1.9,d1=cur.d;cur.d=still?ps.d:ease(cur.d,ps.d,9,dt);cur.dv=still?0:ease(cur.dv,ps.dv,9,dt);cur.sc=still?1:ease(cur.sc,ps.sc,9,dt);cur.yp=cur.dv*ps.z.p;const push=(d1-cur.d)/Math.max(dt,.001);cur.v=ease(cur.v,push,14,dt);cur.y=ease(cur.y,v.y,k,dt);cur.p=ease(cur.p,v.p,k,dt);const sv=small?v.m:v.s;cur.sx=ease(cur.sx,sv[0]*(1-cur.dv),still?99:4,dt);cur.sy=ease(cur.sy,sv[1]*(1-cur.dv),still?99:4,dt);
      if(!st.drag&&!still)cur.spin+=v.spin*dt;if(!v.spin&&!st.drag)cur.spin=ease(cur.spin,Math.round(cur.spin/6.28318)*6.28318,2,dt);if(!st.drag){st.pitch=ease(st.pitch,0,.8,dt);if(st.form===3||st.form===7)st.yaw=ease(st.yaw,0,1,dt)}
      const sway=st.form===3||st.form===4||st.form===6||st.form===7?Math.sin(U.uT.value*.25)*(st.form===7?.2:.16):0;
      const rr=st.form===4?.02:st.form===6?.07:0;cur.roll=still?0:rr?cur.roll+rr*dt:ease(cur.roll,Math.round(cur.roll/TAU2)*TAU2,1.5,dt);root.rotation.set(cur.p+cur.yp+st.pitch+(still?0:st.my*(.05+.14*cur.dv)),cur.y+cur.dv*ps.z.y+cur.spin+st.yaw+sway+(still?0:st.mx*(.09+.22*cur.dv)),cur.roll);root.scale.setScalar(cur.sc);
      const warp=still||st.mix>=1?0:Math.sin(Math.PI*st.mix)*5.5*(cur.oa>=0?1:-1),flow=still?0:cur.v+warp+.16;cur.tr+=flow*dt;cur.rel=still?0:ease(cur.rel,cur.dv,2.2,dt);
      cur.fov=still?34:ease(cur.fov,34+20*cur.dv+Math.min(9,Math.abs(cur.v)*1.1),5,dt);C.fov=cur.fov;U.uPx.value=h*pr/(2*Math.tan(C.fov*Math.PI/360));
      sm.uniforms.tr.value=cur.tr%SL;sm.uniforms.v.value=Math.max(-1.6,Math.min(1.6,flow*.05));sm.uniforms.rl.value=st.mx*.05+U.uT.value*.01;sm.uniforms.g.value=ease(sm.uniforms.g.value,.36+1.15*cur.dv+Math.min(.9,Math.abs(flow)*.13),6,dt);
      bloom.strength=.42*(1-.5*Math.min(1,Math.abs(cur.v)/7));U.uV.value=still?0:Math.max(-1,Math.min(1,cur.v*.045));U.uOff.value=cur.oa;U.uSA.value=cur.osc/cur.sc;U.uSc.value=cur.sc;U.uIn.value=cur.dv*(st.form===0?1:0);U.uIm.value=st.form===7||(st.from===7&&st.mix<1)?1:0;
      {const H=Math.tan(C.fov*Math.PI/360)*cur.d,on=!still&&st.form===7&&st.mix>=1&&st.over&&!st.drag;U.uM.value.z=ease(U.uM.value.z,on?1:0,on?6:2.5,dt);const X=(st.mx-cur.sx*2)*H*w/h,Y=(-st.my-cur.sy*2)*H;U.uM.value.x=ease(U.uM.value.x,X,10,dt);U.uM.value.y=ease(U.uM.value.y,Y,10,dt)}
      off.set(0,0,cur.oa).applyQuaternion(iq.copy(root.quaternion).invert()).divideScalar(cur.sc);for(const l of[...L,glass]){const o=(l===glass?0:l.form)!==st.form;if(o){l.position.copy(off);l.scale.setScalar(U.uSA.value)}else{l.position.set(0,0,0);l.scale.setScalar(1)}}
      echo.position.z=cur.d-6+cur.rel*3.2;axo.position.z=0;fog.material.uniforms.z.value=1-.42*cur.rel;echo.scale.setScalar(ease(echo.scale.x,st.form===3?2.6:st.form===4?2.05:3.1,still?99:2,dt));axo.scale.x=w<h?.5:1;echo.rotation.set(root.rotation.x*.5-.12,-root.rotation.y*.35-U.uT.value*.035,U.uT.value*.018);axm.uniforms.t.value=U.uT.value;axm.uniforms.b.value=still?0:ease(axm.uniforms.b.value,st.mix<1?2:0,3,dt);axo.position.set(st.mx*-.25*(still?0:1),st.my*.18*(still?0:1),cur.d-6+cur.rel*5);axo.rotation.z=still?0:Math.sin(U.uT.value*.05)*.12;fog.material.uniforms.m.value.set(still?0:cur.y+cur.spin,still?0:-st.my*.4);
      const br=Math.sin(U.uT.value*.4)*.06*(still?0:1);C.position.set(0,0,cur.d+br);C.setViewOffset(w,h,-cur.sx*w,cur.sy*h,w,h);root.updateMatrixWorld();
      cmp.render();labels(now);
    }else last=t;
    requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  if(!still)st.mix=0,pts.g.setAttribute('pA',pts.A[1]),mem.g.setAttribute('pA',mem.A[1]); // при входе мозг собирается из точек
  return{select(l){selA.array.fill(0);if(l)for(const i of l)selA.array[i]=1;selA.needsUpdate=true},
    cur,path(p){const o=[],a=[],m=p.map(([i,l])=>F[1].at(i,l));let len=0;const s=[];for(let i=1;i<m.length;i++){const d=Math.hypot(...m[i].map((x,k)=>x-m[i-1][k]));s.push(d);len+=d}let acc=0;for(let i=1;i<m.length;i++){const c=Math.max(2,Math.ceil(s[i-1]/.012));for(let k=0;k<c;k++){const f=k/c;o.push(...m[i].map((x,j)=>m[i-1][j]+(x-m[i-1][j])*f));a.push((acc+s[i-1]*f)/len)}acc+=s[i-1]}
      pg.setAttribute('position',new T.Float32BufferAttribute(o,3));pg.setAttribute('a',new T.Float32BufferAttribute(a,1));pg.setDrawRange(0,a.length);pT=0},st}
}
const boot=async()=>{try{await Promise.race([document.fonts.load('700 100px Geologica','BRAIN ILIM'),new Promise(r=>setTimeout(r,1500))]);G=scene();ask('Java');window.__brain={G,st,ix,chats,n}}catch(e){console.error(e);document.documentElement.classList.add('nogl');const io=new IntersectionObserver(es=>es.forEach(x=>x.isIntersecting&&x.target.classList.add('on')),{threshold:.2});$$('section').forEach(s=>io.observe(s))}};
requestAnimationFrame(()=>setTimeout(boot,30)); // сначала текст на экране, потом сцена
