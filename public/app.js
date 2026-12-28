{
const $=i=>document.getElementById(i),all=s=>[...document.querySelectorAll(s)],DAY=864e5,rad=Math.PI/180;
/* ---------- where the moon really is (shortened lunar theory) ---------- */
function sky(ms){const d=ms/DAY+2440587.5-2451545,S=x=>Math.sin(x*rad),C=x=>Math.cos(x*rad);
 const L=218.316+13.17639648*d,M=134.963+13.06499295*d,F=93.272+13.22935024*d,D=297.85+12.19074912*d,m=357.529+.98560028*d;
 const dl=6.289*S(M)+1.274*S(2*D-M)+.658*S(2*D)+.214*S(2*M)-.186*S(m)-.114*S(2*F);
 const sun=280.466+.98564736*d+1.915*S(m)+.02*S(2*m);
 return{f:(((L+dl-sun)/360)%1+1)%1,l:dl*rad,b:-6.6*S(F)*rad,tilt:-5.1*S(F)*rad,
 size:385001/(385001-20905*C(M)-3699*C(2*D-M)-2956*C(2*D)-570*C(2*M))}}

/* ---------- depth: each layer drifts toward the cursor by a different amount ---------- */
const DEPTH=[5,10,15,25,20],aim=[0,0],now=[0,0];
function shift(){const m=(e,k)=>e.style.translate=`${(now[0]*k).toFixed(2)}px ${(now[1]*k).toFixed(2)}px`;
 [...$('chart').children].forEach((e,i)=>m(e,DEPTH[i]));m($('moon'),DEPTH[0]);m($('dial'),12)}
addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;aim[0]=e.clientX/innerWidth*2-1;aim[1]=e.clientY/innerHeight*2-1});
document.documentElement.addEventListener('pointerleave',()=>{aim[0]=aim[1]=0});

/* ---------- layout and the engraved chart ---------- */
// phones: the moon stays above the words and turns in place while the light moves across it
const TURNS=2;let spin=false,loaded=null,cy=0;
let W,H,R;// rises from below one corner, sets fully below the other
const at=f=>{if(spin)return[W/2,cy];const m=R*.6,b=H+R*1.4;return[f*(W+2*m)-m,b-(b-H/2)*Math.pow(Math.max(0,Math.sin(Math.PI*f)),.27)]};
// on phones the keyboard and the browser bars change the height while someone writes; the sky holds still until they're done
const typing=()=>/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
const settle=()=>{if(spin&&!big&&!typing()&&(innerWidth!==W||innerHeight!==H)){chart();draw()}};
function chart(){if(spin&&innerWidth===W&&(big||typing()))return;
 W=innerWidth;H=innerHeight;R=Math.min(W*.33,H*.19);cy=H/2;spin=W<=600&&H>W*1.1;
 for(const i of['chart','dial'])$(i).style.height=spin?H+'px':'';
 if(spin){const top=62,room=$('call').offsetTop-14-top;R=Math.max(60,Math.min(R,room/2/1.36));cy=top+room/2}
 if(loaded!==null&&loaded!==spin)boot();
 const cx=W/2,G=[[],[],[],[],[]]; // path, dial, ring, outer ring, stars
 const ln=(g,a,b,c,d,op)=>G[g].push(`<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${c.toFixed(1)} ${d.toFixed(1)}" opacity="${op}"/>`);
 for(const[g,k,op]of[[1,1.22,.2],[1,1.3,.2],[2,1.95,.15],[3,2.9,.11]])G[g].push(`<circle cx="${cx}" cy="${cy}" r="${R*k}" opacity="${op}"/>`);
 for(let i=0;i<180;i++){const a=i*2*rad,q=i%15===0?1.4:i%5===0?1.3:1.26;ln(1,cx+Math.cos(a)*R*1.22,cy+Math.sin(a)*R*1.22,cx+Math.cos(a)*R*q,cy+Math.sin(a)*R*q,i%15?.17:.3)}
 for(let i=0;i<8;i++){const a=(i*45+22.5)*rad;ln(3,cx+Math.cos(a)*R*2.1,cy+Math.sin(a)*R*2.1,cx+Math.cos(a)*R*2.9,cy+Math.sin(a)*R*2.9,.1)}
 if(!spin){let p='';for(let i=0;i<=120;i++){const[x,y]=at(i/120);p+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}
 G[0].push(`<path d="${p}" opacity=".2" stroke-dasharray="1 5"/>`)}
 let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;
 for(let i=0;i<75;i++)G[4].push(`<circle cx="${(rnd()*(W+60)-30).toFixed(1)}" cy="${(rnd()*(H+60)-30).toFixed(1)}" r="${(.4+rnd()*.7).toFixed(2)}" fill="#fff" stroke="none" opacity="${(.12+rnd()*.35).toFixed(2)}"/>`);
 $('chart').innerHTML=G.map(g=>`<svg viewBox="0 0 ${W} ${H}"><g fill="none" stroke="#dfe3ea">${g.join('')}</g></svg>`).join('');shift();

 B=Math.min(H*.41,W*.72);const t=[];for(let i=0;i<200;i++){const a=(i/200*360-90)*rad,k=i%25===0?1.115:i%5===0?1.085:1.07;t.push(`<path d="M${cx+Math.cos(a)*B*1.05} ${H/2+Math.sin(a)*B*1.05}L${cx+Math.cos(a)*B*k} ${H/2+Math.sin(a)*B*k}"/>`)}
 $('dial').setAttribute('viewBox',`0 0 ${W} ${H}`);$('dial').innerHTML=t.join('');ticks();fit()}
const PH={write:.05,find:.07,you:.09,code:.1,signin:.05,sure:.05,up:.11,gone:.03,about:.05,match:.5,quiet:.2};
const GLIDE=2000;let hush=null,B=1,near=false,big=null,lit=0;
const ticks=()=>[...$('dial').children].forEach((e,i)=>e.classList.toggle('on',s.step!=='about'&&i<lit));
function fit(){if(spin){ // phones: one screen-sized canvas that never changes size, so zooming can't flicker
  const c=$('moon'),d=Math.min(devicePixelRatio||1,2),w=Math.round(W*d),h=Math.round(H*d);if(c.width!==w||c.height!==h){c.width=w;c.height=h}c.style.width=W+'px';c.style.height=H+'px';c.box=0;return}
 const px=Math.ceil((big?B:R)*2.5),dpr=Math.min(devicePixelRatio||1,2.5),c=$('moon');c.width=c.height=Math.round(px*dpr);c.style.width=c.style.height=px+'px';c.box=px}

/* ---------- the moon itself ---------- */
const VS=`attribute vec2 a;varying vec2 p;uniform vec4 at;void main(){p=a*at.xy+at.zw;gl_Position=vec4(a,0.,1.);}`;
const FS=`precision highp float;varying vec2 p;uniform sampler2D C,N;uniform float span,relief,l,b,roll,scale,px,lum;uniform vec3 sun;
const float PI=3.14159265;
vec3 rx(vec3 v){float c=cos(b),s=sin(b);return vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s);}
void main(){vec2 q=p/scale;float c=cos(roll),s=sin(roll);q=vec2(c*q.x+s*q.y,c*q.y-s*q.x);
 float r=length(q),e=px/scale;
 float glow=lum*lum*.05*exp(-max(r-1.,0.)*16.);
 if(r>1.+e){gl_FragColor=vec4(vec3(.92,.95,1.)*glow,glow);return;}
 float edge=1.-smoothstep(1.-e,1.+e*.5,r);
 vec2 k=r>.9995?q*.9995/r:q;vec3 v=vec3(k,sqrt(max(0.,1.-dot(k,k))));
 vec3 n=rx(v),L=rx(sun);float lat=asin(clamp(n.y,-1.,1.)),lon=atan(n.x,n.z);
 vec2 uv=vec2((lon+l)/span+.5,.5-lat/PI);
 vec3 E=vec3(cos(lon),0.,-sin(lon)),Q=vec3(-sin(lat)*sin(lon),cos(lat),-sin(lat)*cos(lon));
 vec3 t=texture2D(N,uv).rgb*2.-1.;vec2 g=sign(t.xy)*t.xy*t.xy;
 vec3 m=normalize(n-1.7*mix(1.,smoothstep(.0,.55,v.z)*.8,smoothstep(.6,1.,lum))*(E*g.x+Q*g.y));
 float flat0=dot(n,L),mu0=dot(m,L),mu=max(v.z,.04);
 // cast shadows: walk toward the sun across the real terrain
 float h0=texture2D(N,uv).b,sh=1.;
 if(flat0>-.06&&flat0<.35){vec2 dir=vec2(dot(L,E)/max(cos(lat),.15),dot(L,Q));float hl=max(length(vec2(dot(L,E),dot(L,Q))),.001);
  float slope=max(flat0,0.)/hl;
  for(int i=1;i<14;i++){float a=float(i)*float(i)*.00042;vec2 u=uv+vec2(dir.x/span,-dir.y/PI)*a/hl;
   float rise=(texture2D(N,u).b-h0)*relief*1.5-a*slope-a*a*.5;sh=min(sh,1.-smoothstep(.0002,.0016,rise));}}
 float lit=smoothstep(-.015,.05,flat0)*max(mu0,0.)*mix(1.,sh,.9*(1.-smoothstep(.86,.985,lum)));
 float ls=lit/(max(mu0,0.)*.75+mu*.75+.06);
 vec3 alb=pow(texture2D(C,uv).rgb,vec3(2.2));float Y=dot(alb,vec3(.3,.59,.11));
 alb*=pow(Y/.36,.62);alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,1.25);
 vec3 col=alb*ls*mix(1.9,2.75,lum);
 col+=alb*vec3(.55,.75,1.)*.011*(1.-lum)*(.35+.65*v.z);
 col=1.-exp(-col*1.18);col=pow(col,vec3(1./2.2));
 col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;
 gl_FragColor=vec4(col*edge+vec3(glow)*(1.-edge),max(edge,glow));}`;
let gl,U={},ready=false;
async function boot(){const wide=loaded=spin,c=$('moon');gl=c.getContext('webgl2',{alpha:true,antialias:false})||c.getContext('webgl');if(!gl)return;
 const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(pr,o)}
 gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 for(const u of['at','C','N','span','relief','l','b','roll','scale','px','lum','sun'])U[u]=gl.getUniformLocation(pr,u);
 const imgs=await Promise.all((wide?['/moon-globe.jpg','/moon-globe-relief.webp']:['/moon-color.jpg','/moon-relief.webp']).map(async u=>createImageBitmap(await(await fetch(u)).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})));
 if(wide!==loaded)return;const v2=self.WebGL2RenderingContext&&gl instanceof WebGL2RenderingContext,af=gl.getExtension('EXT_texture_filter_anisotropic');
 imgs.forEach((im,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wide&&v2?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,v2&&!i?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(v2&&!i)gl.generateMipmap(gl.TEXTURE_2D);
  if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,4)});
 gl.uniform1i(U.C,0);gl.uniform1i(U.N,1);gl.uniform1f(U.span,(wide?360:200)*rad);gl.uniform1f(U.relief,wide?.0168:.0113);ready=true;draw()}

/* ---------- time: one lunar month every four minutes, starting full ---------- */
const MONTH=29.530588*DAY,SPEED=MONTH/240e3,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let T=Date.now(),hold=null,last=0;
// open on the full moon, in the middle of the screen
for(let i=0;i<5;i++){const d=.5-sky(T).f;T+=(i||d>=0?d:d+1)*MONTH}
var pos=[0,0],gap=0;
// new moon: a dark pause while it passes beneath the screen, back to the first corner
const GAP=14e3,under=k=>{const v=k*k*(3-2*k),a=at(1),b=at(0);return[a[0]+(b[0]-a[0])*v,a[1]]};
const glide=k=>k*k*k*(k*(6*k-15)+10),mix=(a,b,k)=>a+(b-a)*k;
function draw(){const s=sky(hold??T),o=s.f,k=big?glide(big.k):0;let[x,y]=pos=gap>0&&hold===null?under(1-gap/GAP):at(o),r=R,roll=spin?0:(.5-o)*50*rad;
 if(spin&&loaded){s.l+=(.5-o)*TURNS*2*Math.PI;s.l-=Math.round(s.l/2/Math.PI)*2*Math.PI} // whole turns per month of light, so every full moon shows the familiar face
 // between the sky and the close-up it is one moon: place, size, phase and tilt all travel together
 if(big){const c=sky(1800622800000),d=big.f-o;s.f=o+(d-Math.round(d))*glide(Math.min(1,big.k*1.7));s.l=mix(s.l,c.l,k);s.b=mix(s.b,c.b,k);s.tilt=mix(s.tilt,c.tilt,k);s.size=mix(s.size,1,k);
  x=mix(x,W/2,k);y=mix(y,H/2,k);r=mix(R,B,k);roll=mix(roll,(.5-big.f)*50*rad,k)}
 const e=s.f*2*Math.PI,c=$('moon'),lum=(1-Math.cos(e))/2,z=r/(big?B:R);
 c.style.transform=spin?'none':`translate3d(${(x-c.box/2).toFixed(2)}px,${(y-c.box/2).toFixed(2)}px,0) scale(${z.toFixed(4)})`;
 if(!ready)return;gl.viewport(0,0,c.width,c.height);gl.clearColor(0,0,0,0);gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT);
 if(spin){const d=c.width/W,q=r*1.25;gl.enable(gl.SCISSOR_TEST);gl.scissor(Math.floor((x-q)*d),Math.floor((H-y-q)*d),Math.ceil(q*2*d)+1,Math.ceil(q*2*d)+1);gl.uniform4f(U.at,W/2/r,H/2/r,(W/2-x)/r,(y-H/2)/r)}else gl.uniform4f(U.at,1.25,1.25,0,0);
 gl.uniform1f(U.l,s.l);gl.uniform1f(U.b,s.b);gl.uniform1f(U.roll,roll);gl.uniform1f(U.scale,s.size);gl.uniform1f(U.px,spin?W/c.width/r:2.5/c.width/z);gl.uniform1f(U.lum,lum);
 const ct=Math.cos(s.tilt);gl.uniform3f(U.sun,Math.sin(e)*ct,-Math.sin(s.tilt),-Math.cos(e)*ct);gl.drawArrays(gl.TRIANGLES,0,3)}
function tick(t){const dt=Math.min(t-last,100);last=t;if(big){const d=near?PH[s.step]-big.f:0,m=Math.abs(d)>.0004,t2=near?1:0;if(m)big.f+=still?d:d*(1-Math.exp(-dt/700));
  if(big.k!==t2&&!hush){big.k=still?t2:Math.min(1,Math.max(0,big.k+(near?dt:-dt)/(spin?3400:GLIDE)));if(!near&&!big.k){big=null;fit();settle()}draw()}else if(m)draw()}
 else if((!still||spin)&&hold===null){ // turning slowly in place is gentle enough to keep with reduced motion
  if(gap>0)gap-=dt;else{const f=sky(T).f;T+=dt*SPEED;if(!spin&&f>.9&&sky(T).f<.1)gap=GAP}draw()}
 if(!still&&Math.abs(aim[0]-now[0])+Math.abs(aim[1]-now[1])>.0005){const k=1-Math.exp(-dt/160);now[0]+=(aim[0]-now[0])*k;now[1]+=(aim[1]-now[1])*k;shift()}
 requestAnimationFrame(tick)}
let s={step:'write'};
chart();draw();new ResizeObserver(()=>{chart();draw()}).observe(document.documentElement);
let callTop=0;new ResizeObserver(()=>{const t=$('call').offsetTop;if(spin&&t!==callTop){callTop=t;chart();draw()}}).observe($('call'));
$('moon').addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false});$('moon').addEventListener('webglcontextrestored',boot);
boot();requestAnimationFrame(tick);
addEventListener('focusout',()=>setTimeout(settle,600));


/* ---------- the headline: someone turns to dust and settles as someone else ---------- */
const WHO=['someone out there?','a crush?','an old friend?','a past love?'],HOLD=3500,FLY=3300;
let run=0;
function headline(t){const h=$('head');if(t||still){run++;h.className='';h.removeAttribute('aria-label');h.textContent=t||'Is there someone out there?';return}
 if(h.className==='alive')return;const id=++run;h.className='alive';h.setAttribute('aria-label','Is there someone out there?');
 h.innerHTML='<span aria-hidden="true">Is there</span> <span aria-hidden="true">someone out there?</span><canvas aria-hidden="true"></canvas>';
 const[lead,who]=h.querySelectorAll('span'),cv=h.querySelector('canvas'),g=cv.getContext('2d'),PY=130;let n=0;
 const pause=ms=>new Promise(r=>setTimeout(r,ms)),smooth=k=>k*k*k*(k*(6*k-15)+10);
 // every lit pixel of the word, exactly where the browser drew it
 function grains(d,w,ht,ox,oy){const c=document.createElement('canvas');c.width=w;c.height=ht;const x=c.getContext('2d',{willReadFrequently:true}),st=getComputedStyle(who),fs=parseFloat(st.fontSize);
  x.scale(d,d);x.font=`${st.fontWeight} ${fs}px ${st.fontFamily}`;x.fillStyle='#fff';const up=x.measureText('H').fontBoundingBoxAscent,r=document.createRange(),n0=who.firstChild;let top=0;
  [...n0.data].forEach((ch,i)=>{if(ch===' ')return;r.setStart(n0,i);r.setEnd(n0,i+1);const b=r.getBoundingClientRect();top=b.top-oy;x.fillText(ch.toUpperCase(),b.left-ox,top+up)});
  const a=x.getImageData(0,0,w,ht).data,o=[];for(let j=0;j<ht;j++)for(let i=0;i<w;i++){const v=a[(j*w+i)*4+3];if(v>24){const q=Math.min(1,Math.max(0,((j/d-top)/fs-.35)/.75));o.push([i,j,v/255,q,i+Math.random()*26*d])}}
  return o.sort((p,q)=>p[4]-q[4])}
 async function turn1(){const d=Math.min(devicePixelRatio||1,2),b=h.getBoundingClientRect(),W1=Math.min(innerWidth,960),H1=b.height+PY*2,w=Math.round(W1*d),ht=Math.round(H1*d),ox=b.left+b.width/2-W1/2,oy=b.top-PY;
  cv.width=w;cv.height=ht;cv.style.cssText=`left:calc(50% - ${W1/2}px);top:${-PY}px;width:${W1}px;height:${H1}px`;
  const A=grains(d,w,ht,ox,oy),l0=lead.getBoundingClientRect().left;who.style.opacity=0;who.textContent=WHO[n=(n+1)%WHO.length];
  const B=grains(d,w,ht,ox,oy),slide=l0-lead.getBoundingClientRect().left;if(!A.length||!B.length){who.style.opacity=1;return}
  const N=Math.max(A.length,B.length),im=g.createImageData(w,ht),px=im.data,P=[];
  for(let i=0;i<N;i++){const a=A[i*A.length/N|0],z=B[i*B.length/N|0],r=Math.random();
   P.push([a[0],a[1],a[2],a[3],z[0],z[1],z[2],z[3],.3*i/N+.14*r,Math.random()*6.283,(.35+Math.random()*Math.random()*1.5)*d,Math.random()<.07])}
  lead.style.transform=`translateX(${slide}px)`;
  await new Promise(done=>{let t0=0;(function f(t){if(id!==run)return done();t0||=t;const k=Math.min((t-t0)/FLY,1);px.fill(0);
   lead.style.transform=`translateX(${slide*(1-smooth(Math.min(1,Math.max(0,(k-.03)/.45))))}px)`;
   for(const p of P){const q=Math.min(1,Math.max(0,(k-p[8])/.56)),e=smooth(q),up=Math.sin(Math.PI*q),lift=up*up*p[10];
    const bx=p[0]+(p[4]-p[0])*e,by=p[1]+(p[5]-p[1])*e,u=bx/d*.021,v=by/d*.03;
    const x=bx+lift*(26*Math.sin(v*2.1+u+q*3.2)+17*Math.cos(p[9]+q*2.4)),y=by+lift*(-20+24*Math.cos(u*2.3-q*2.8)+13*Math.sin(p[9]*2+q*2));
    const X=x+.5|0,Y=y+.5|0;if(X<1||Y<1||X>=w-1||Y>=ht-1)continue;
    let al=(p[2]+(p[6]-p[2])*e)*(1-.42*up)*(1+(up>.05?.3*Math.sin(p[9]+k*38)*up:0)),s=p[3]+(p[7]-p[3])*e;
    const put=(o,a)=>{a*=255;if(a>px[o+3]){px[o]=255-59*s;px[o+1]=255-61*s;px[o+2]=255-71*s;px[o+3]=a}},o=(Y*w+X)*4;
    put(o,al);if(p[11]&&up>.1){put(o+4,al*up);put(o+w*4,al*up);put(o+w*4+4,al*up*.7)}}
   g.putImageData(im,0,0);if(k<1)requestAnimationFrame(f);else done()})(performance.now())});
  if(id!==run)return;lead.style.transform='';who.style.opacity=1;g.clearRect(0,0,w,ht)}
 (async()=>{await document.fonts.ready;await pause(HOLD);while(id===run){if(!document.hidden&&!document.querySelector('dialog[open]'))await turn1();await pause(HOLD)}})()}

/* ---------- writing to someone ---------- */
const dlg=$('dlg'),val=i=>$(i).value.trim(),fmt=(t,o)=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',...o}).format(t);
const day=t=>fmt(t,{weekday:'long',month:'long',day:'numeric'});
let me={state:'out',next:0,sms:false},purpose='seal',turn=0,after=null;
async function call(path,body){
 let r;try{r=await fetch('/api/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})}catch{throw new Error('You seem to be offline. Try again.')}
 const d=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(d.error||'Something went wrong. Try again.');e.status=r.status;throw e}return d}
const home=()=>me.state==='open'?'match':me.state==='sealed'?(me.waited?'quiet':'up'):'write';
function show(step){s.step=step;dlg.classList.remove('fresh');all('[data-step]').forEach(e=>e.hidden=e.dataset.step!==step);
 const bag={to:me.to||val('to'),body:me.body,yours:me.yours,reach:me.reach,date:me.next?'on '+day(me.next)+' at 9 PM Eastern':'on the next full moon'};
 all('[data-v]').forEach(e=>e.textContent=(step==='find'?val('to'):bag[e.dataset.v])||'');
 $('goneNote').textContent=me.writeAt>Date.now()?`You can write again on ${day(me.writeAt)}.`:'You can write to someone new whenever you like.';
 headline(me.state==='open'?'You wrote to each other':me.state==='sealed'?'Your note is sealed':'');
 $('lead').textContent=me.state==='sealed'?`If they write to you too, we’ll message you both on ${day(me.next)}.`:me.state==='open'?'Both notes are open.':'They’ll only know you’re thinking of them if they’re thinking of you too.';
 $('begin').textContent=me.state==='open'?'Read them':me.state==='sealed'?'See it':'Write to them';$('back').hidden=me.state==='sealed'||me.state==='open';
 all('.err').forEach(e=>e.textContent='');$('left').hidden=step!=='write';ticks();
 const dim=near&&step==='match';if(near)$('moon').style.opacity=dim?.3:1;if(step==='write'&&dlg.open)count();dlg.scrollTop=0}
const wait=setTimeout;
// with reduced motion there is no zoom: the moon fades out, changes size unseen, and fades back
const dissolve=()=>{const c=$('moon');hush?.cancel();const a=hush=c.animate([{opacity:getComputedStyle(c).opacity},{opacity:0}],{duration:spin?650:400,fill:'forwards',easing:'ease-in'});
 a.onfinish=()=>{hush=null;setTimeout(()=>{if(hush)return a.cancel();a.cancel();c.animate([{opacity:0},{opacity:getComputedStyle(c).opacity}],{duration:spin?1200:700,easing:'ease-out'})},70)}};
function stage(on){$('moon').style.opacity=on&&s.step==='match'?.3:1;if(near===on)return;near=on;if(still)dissolve();
 document.body.classList.toggle('writing',on);if(on&&!big){big={f:PH[s.step],k:0};fit();draw()}}
// the words fade first, so nothing blinks out
const shut=()=>{if(!dlg.open||dlg.classList.contains('shut'))return;stage(false);dlg.classList.add('shut');wait(()=>dlg.close(),spin?700:400)};
const open=step=>{show(step);dlg.classList.toggle('fresh',!near);stage(true);if(!dlg.open)dlg.showModal();if(step==='write')count()};
const words={email:'Your email',both:'Your phone or email'};
function labels(){for(const i of['mine','again']){const t=me.sms?words.both:words.email;$(i).placeholder=t;$(i).setAttribute('aria-label',t)}const t=me.sms?'Their phone or email':'Their email';$('theirs').placeholder=t;$('theirs').setAttribute('aria-label',t)}
const count=()=>{const t=$('note');t.style.height='auto';t.style.height=Math.max(t.scrollHeight,31)+'px';const n=t.value.length;lit=n;ticks();$('own').style.visibility=n?'hidden':'';$('left').textContent=n>150?`${200-n} letters left`:'No notification. No hint. They’ll never know, unless they write to you too.'};
$('note').addEventListener('input',count);
const ok=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)||(me.sms&&/^[\d\s()+.-]+$/.test(v)&&v.replace(/\D/g,'').length>=8);
const say=m=>{const e=document.querySelector(`[data-step="${s.step}"] .err`);if(e)e.textContent=m};
const fail=(i,m)=>{say(m);$(i).focus()};
const draft=()=>({to:val('to'),theirs:val('theirs'),note:val('note'),me:val('me')});
const wipe=()=>{for(const i of['to','note','theirs','me','mine','again','code'])$(i).value='';lit=0};
// one request at a time, with the button resting while it runs
let busy=false;async function go(f){if(busy)return;busy=true;const b=all(`[data-step="${s.step}"] .go`);b.forEach(x=>x.disabled=true);
 try{await f()}catch(e){if(e.status===401){me={...me,state:'out'};purpose='look';show('signin')}say(e.message)}finally{busy=false;b.forEach(x=>x.disabled=false)}}
const where=()=>purpose==='seal'?val('mine'):val('again');
const form=(id,f)=>$(id).addEventListener('submit',e=>{e.preventDefault();f()});
form('f1',()=>{if(!val('to'))return fail('to','Who is it for?');show('find');$('theirs').focus()});
form('f2',()=>{if(!ok(val('theirs')))return fail('theirs',me.sms?'Enter their phone number or email.':'Enter their email. Phone numbers are coming.');show('you');$('me').focus()});
const sendCode=()=>go(async()=>{await call('code',{contact:where(),draft:purpose==='seal'?draft():undefined});$('sentTo').textContent=where();$('code').value='';show('code');$('code').focus()});
form('f3',()=>{purpose='seal';if(!val('me'))return fail('me','Add your name, so they’d know it’s you.');if(!ok(val('mine')))return fail('mine',me.sms?'Enter your phone number or email.':'Enter your email. Phone numbers are coming.');sendCode()});
form('f5',()=>{if(!ok(val('again')))return fail('again',me.sms?'Enter your phone number or email.':'Enter your email.');sendCode()});
form('f4',()=>go(async()=>{const d=await call('verify',{contact:where(),code:val('code'),draft:purpose==='seal'?draft():undefined,add:purpose==='add'});
 me=d;wipe();show(me.state==='none'?'write':home());if(d.trouble)say(d.trouble)}));
$('resend').addEventListener('click',()=>go(async()=>{await call('code',{contact:where()});say('New code sent. The old one won’t work now.')}));
$('codeBack').addEventListener('click',()=>show(purpose==='seal'?'you':'signin'));
const signin=(why,title,hint)=>{purpose=why;$('inTitle').textContent=title;$('inHint').textContent=hint;open('signin');$('again').focus()};
$('back').addEventListener('click',()=>signin('look','Welcome back','The one you used when you wrote.'));
all('[data-add]').forEach(b=>b.addEventListener('click',()=>signin('add','Where else are you?','If they write to an older email of yours, their note can still find you.')));
$('begin').addEventListener('click',()=>open(home()));$('close').addEventListener('click',()=>shut());
all('[data-close]').forEach(b=>b.addEventListener('click',()=>shut()));
all('[data-go]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.go)));
all('[data-restart]').forEach(b=>b.addEventListener('click',()=>{if(!me.canWrite)return say(`You can write to someone new on ${day(me.writeAt)}.`);show('write');count()}));
// taking a note back and erasing everything both ask first
let sure=null;all('[data-ask]').forEach(b=>b.addEventListener('click',()=>{sure={what:b.dataset.ask,from:s.step};const f=sure.what==='forget';show('sure');
 $('sureTitle').textContent=f?'Erase everything?':'Let it go?';$('sureText').textContent=f?'Your name, your contact and anything you wrote will be deleted for good.':'Your note will be deleted for good.'+(me.writeAt>Date.now()?` You can’t write again until ${day(me.writeAt)}.`:'');$('sureYes').textContent=f?'Erase it':'Let it go';$('sureNo').textContent=f?'Not now':'Keep it'}));
$('sureNo').addEventListener('click',()=>show(sure.from));
$('sureYes').addEventListener('click',()=>go(async()=>{const d=await call(sure.what,{});me={...me,to:null,...d};if(sure.what==='forget'){me.writeAt=0;shut()}else show('gone')}));
let before='write';$('ask').addEventListener('click',()=>{before=s.step;open('about')});
dlg.addEventListener('cancel',e=>{if(e.target===dlg){e.preventDefault();shut()}});
dlg.addEventListener('close',()=>{dlg.classList.remove('shut');stage(false);show(s.step==='about'?before:home())});
call('status').then(d=>{me=d;labels();if(!dlg.open)show(home())}).catch(()=>{});labels();show('write');count();
}
