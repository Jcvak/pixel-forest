/* ───────── 天空、海面、水體 ───────── */
const GLSL_M = RAMPS.map((_, i) => `#define M_${Object.keys(M).find((k) => M[k] === i).toUpperCase()} ${i}`).join('\n') + '\n';

/* 輪廓：旁邊是更遠的別的東西，就把這一格壓暗。只有一兩格寬的地方（細腳、鬚、小魚）不壓，才不會變成黑色雜點 */
const GLSL_EDGE = (ids, z) => `float edgeK(ivec2 f,float id,float vz){float k=1.;bvec4 e,g;ivec2 mx=ivec2(uRes.xy)-1;ivec2 o4[4]=ivec2[4](ivec2(0,-1),ivec2(-1,0),ivec2(1,0),ivec2(0,1));float w4[4]=float[4](.56,.70,.70,.90);
  for(int i=0;i<4;i++){ivec2 q=clamp(f+o4[i],ivec2(0),mx),r=clamp(f+o4[i]*2,ivec2(0),mx);e[i]=abs(texelFetch(${ids},q,0).r-id)>.002&&${z}(q)>vz+1.5;g[i]=abs(texelFetch(${ids},r,0).r-id)>.002&&${z}(r)>vz+1.5;if(e[i])k=min(k,w4[i]);}
  bool thin=(e[0]&&g[3])||(e[3]&&g[0])||(e[1]&&g[2])||(e[2]&&g[1]);return thin?mix(k,1.,.72):k;}`;

/* 天空：漸層、太陽或月亮、星星、流星、雲層、彩虹。倒影那一次用上下顛倒的方向再畫一遍 */
const FS_SKY = `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;${GLSL}
vec3 hue(float h){vec3 k=mod(vec3(5.,3.,1.)+h*6.,6.);return clamp(min(k,4.-k),0.,1.);}
vec3 grad(float y){float t=clamp(y/196.,0.,1.);vec3 c=t<.26?mix(uSky[3].rgb,uSky[2].rgb,t/.26):t<.62?mix(uSky[2].rgb,uSky[1].rgb,(t-.26)/.36):mix(uSky[1].rgb,uSky[0].rgb,(t-.62)/.38);return c;}
void main(){
  vec2 fc=gl_FragCoord.xy;vec3 d=rayDir(fc);d.y*=uPass.y;o1=vec4(0.);
  float hz=max(-d.z,.18);vec2 p=vec2(d.x/hz*uCam.w+uCam.x*.05,max(d.y,0.)/hz*uCam.w);float steep=smoothstep(.6,1.6,d.y/hz);
  float b=uPass.y>0.?bayer(fc):.5;vec3 c=grad(p.y);c=mix(c,mix(uSky[1].rgb,uSky[2].rgb,.35),steep);
  // 星空與銀河
  if(uSkyP.x>.01){vec2 sp=floor(p),g=floor(sp/3.);float h=hash(g+7.);vec2 of=floor(vec2(hash(g+1.),hash(g+2.))*3.);float band=exp(-pow((p.x*.46+p.y-128.)/42.,2.)),th=.986-band*.06-max(uSkyP.x-1.,0.)*.012;
    float low=smoothstep(4.,46.,p.y);if(h>th&&all(equal(of,mod(sp,3.)))){float tw=.6+.4*sin(uT.x*(1.+h*4.)+h*400.),mg=pow(hash(g+5.),4.);c+=min(uSkyP.x,1.3)*(.22+.95*mg)*tw*low*mix(vec3(.7,.82,1.),vec3(1.,.9,.74),hash(g+9.));}
    float mw=nz(p*vec2(1.1,1.5)).b;c+=floor(uSkyP.x*band*smoothstep(.36,.82,mw)*low*9.+.5+(b-.5)*.5)/9.*vec3(.10,.13,.23);}
  // 極光：三道簾幕，和森林那邊同一種光
  if(uSnw.z>.01){vec3 ac=vec3(0.);for(int i=0;i<3;i++){float fi=float(i),bs=118.-19.*fi+(nz(vec2(p.x*.32+fi*70.+uT.x*1.8,fi*40.+uT.x*.7)).b-.5)*76.,st=.45+.55*nz(vec2(p.x*2.6+uT.x*(5.+fi*3.),fi*31.)).r,h=p.y-bs,v=h>0.?exp(-h/(34.+18.*st)):exp(h/3.5),am=smoothstep(.36,.66,nz(vec2(p.x*.5-uT.x*2.2,fi*90.+12.)).b);ac+=v*st*am*mix(vec3(.18,1.,.55),vec3(.55,.28,.95),clamp(h/72.,0.,1.));}c+=ac*uSnw.z*.95*(1.-steep*.7);}
  // 流星
  if(uSkyP.y>.01)for(int i=0;i<6;i++){float fi=float(i),T=uT.x*(.19+.037*fi)+fi*3.7,n=floor(T),f=fract(T);vec2 r=hash2(vec2(n,fi*17.+3.));vec2 a=vec2((r.x-.5)*460.,70.+r.y*120.),v=normalize(vec2(-1.-r.y*.4,-.46-r.x*.2));float s=f*5.2;if(s<1.){vec2 q=p-(a+v*s*150.);float al=-dot(q,v),pe=abs(dot(q,vec2(-v.y,v.x)));float k=step(pe,.8)*step(0.,al)*smoothstep(64.*sin(min(s,1.)*3.1416),0.,al);c+=k*uSkyP.y*vec3(.8,.92,1.)*sin(s*3.1416);}}
  // 太陽、月亮
  vec2 sq=p-uSunP.xy;float r=length(sq);
  if(uSunK.w>.5){c+=uSunK.rgb*uSunP.w*(.20*exp(-r/20.)+.13*exp(-r/64.));if(r<uSunP.z){vec2 m=sq/uSunP.z;float cr=nz(m*20.+80.).r,c2=nz(m*46.+20.).g;c=uSunK.rgb*(1.-.2*step(.56,cr)-.12*step(.62,c2))*(1.-.35*smoothstep(.1,1.2,dot(m,vec2(.6,-.55))+length(m)*.35));}}
  else{c+=uSunP.w*(.50*exp(-r/18.)+.28*exp(-r/56.)+.15*exp(-r/140.))*uSunK.rgb;if(r<uSunP.z)c=mix(c,vec3(1.,.985,.9)*1.3,clamp(uSunP.w*1.5,0.,1.));}
  // 高空雲層：陰天與暴風雨時整片壓下來
  float cm=0.;if(uCl1.a>.01){float py=max(p.y,2.),pz=9000./(py+26.);vec2 q=vec2(p.x*pz*.0034+uSkyP.w*.8,pz*.62+uSkyP.w*.24);float n=nz(q*1.5).b*.62+nz(q*3.7+40.).b*.38,n2=nz(q*1.5+vec2(3.,2.)).b*.62+nz(q*3.7+44.).b*.38;
    float a=smoothstep(.62-.58*uCl1.a,.86-.62*uCl1.a,n);float lt=clamp(.5+(n-n2)*2.2+(n-.5)*.9,0.,1.);lt=floor(lt*20.+.5+(b-.5)*.4)/20.;vec3 cc=mix(uCl1.rgb,uCl0.rgb,lt);cm=a*uCl1.a*smoothstep(0.,30.,p.y+16.*uCl1.a)*.94;c=mix(c,cc,cm);}
  // 彩虹
  if(uSkyP.z>.01){float rr=length(p-vec2(40.,-92.)),t=(rr-196.)/19.,t2=(262.-rr)/24.;float a=0.;vec3 h=vec3(0.);if(t>0.&&t<1.){h=hue((1.-floor(t*8.)/8.)*.78);a=.46*smoothstep(0.,.14,t)*smoothstep(1.,.84,t);}else if(t2>0.&&t2<1.){h=hue((1.-floor(t2*8.)/8.)*.78);a=.13*smoothstep(0.,.2,t2)*smoothstep(1.,.8,t2);}c=mix(c,c*.72+h*.62,a*uSkyP.z*smoothstep(0.,26.,p.y));}
  c=mix(c,uHaz.rgb,clamp(exp(-p.y/(16.+uHaz.a*14.))*min(1.,.34+uHaz.a*.2)+smoothstep(4.,9.,uHaz.a)*.72,0.,.97));
  c+=uT.z*vec3(.26,.30,.40)*(.5+.5*nz(p*.9+uT.x*20.).b);
  if(uPass.y>0.)c=floor(c*96.+.5+(b-.5)*.36)/96.;o0=vec4(c,1.); // 一層一層的淡色階，只有交界處有一點網點；倒影裡的天空完全不加，水面才乾淨
}`;

/* 雲朵：預先捏好的立體雲，依當下的陽光重新打光 */
const VS_CLOUD = `layout(location=0) in vec2 aQ;layout(location=1) in vec4 iA;layout(location=2) in vec4 iB;out vec2 vT;out vec2 vSk;flat out vec4 vB;
void main(){vec2 s=iA.xy+vec2(aQ.x-.5,aQ.y)*iB.zw*abs(iA.z);vT=vec2(iA.z<0.?1.-aQ.x:aQ.x,aQ.y)*iB.zw+iB.xy;vSk=s;vB=vec4(iA.z,iA.w,iB.zw);float X=(s.x-uCam.x*.05)/uCam.w,Y=s.y/uCam.w*uPass.y;
  float w=uBas.y-Y*uBas.x,vy=Y*uBas.y+uBas.x;if(w<.05){gl_Position=vec4(2.,2.,2.,1.);return;}vec2 px=vec2(X,vy)/w*uCam.w+uBas.zw;gl_Position=vec4(px*uRes.zw*2.-1.,.9999,1.);}`;
const FS_CLOUD = `in vec2 vT;in vec2 vSk;flat in vec4 vB;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D uCloudT;${GLSL}
void main(){vec4 t=texelFetch(uCloudT,ivec2(vT),0);float b=bayer(gl_FragCoord.xy);float amt=vB.y,thin=t.a*.62+nz(vT*1.7+vB.zw).b*.38;if(t.a<.04||thin<(1.-amt)*1.02+(b-.5)*.03)discard; // 變少的時候從邊緣一絲一絲散開，不是整朵變成網點
  vec2 n=t.xy*2.-1.;if(vB.x<0.)n.x=-n.x;vec2 L=normalize(uSunP.xy-vSk+vec2(0.,40.));float hi=smoothstep(26.,170.,vSk.y);
  float l=.56+.50*dot(n,L)+.16*(t.b-.5)-(1.-t.a)*.10;l=floor(clamp(l,0.,1.)*5.+.5+(b-.5)*.55)/5.;vec3 c=mix(uCl1.rgb,uCl0.rgb,clamp(l,0.,1.));
  float d=length(vSk-uSunP.xy);c+=uSunK.rgb*uSunP.w*exp(-d/52.)*.5*(1.-t.b*.6);c=mix(c,uHaz.rgb,(1.-hi)*min(.72,.22+uHaz.a*.24));c+=uT.z*vec3(.36,.40,.52)*t.b;o0=vec4(c,1.);o1=vec4(0.);}`;

/* 把水下畫面套上水的顏色：越遠越藍、越深越暗；再加上從海面射下來的光束與物件輪廓 */
const FS_SEA = `out vec4 o;uniform sampler2D uA,uB,uC;${GLSL}
#ifdef FINE
uniform sampler2D uD,uE;uniform float uFk;uniform vec2 uFo; // uFo：這塊小畫面在整張畫面上的位置
/* 大格子那一層在這裡有多遠：斜面上同一格的前後差很多，留一點餘地，貼著沙地的魟魚才不會缺角 */
float wall(sampler2D t,ivec2 p){float z=linZ(texelFetch(t,p,0).r),a=linZ(texelFetch(t,p+ivec2(0,1),0).r),b=linZ(texelFetch(t,max(p-ivec2(0,1),ivec2(0)),0).r);return z+1.+.6*min(min(abs(a-z),abs(b-z)),14.);}
#endif
float zAt(ivec2 p){return linZ(texelFetch(uC,p,0).r);}
${GLSL_EDGE('uB','zAt')}
void main(){
  ivec2 f=ivec2(gl_FragCoord.xy);vec2 fc=gl_FragCoord.xy;
#ifdef FINE
  fc+=uFo;
#endif
  float b=bayer(fc);vec4 c0=texelFetch(uA,f,0),a0=texelFetch(uB,f,0);float zr=texelFetch(uC,f,0).r,vz=linZ(zr);bool bg=zr>=.99999;
#ifdef FINE
  if(a0.r<=0.||bg){o=vec4(0.);return;}
  if(c0.a<.75){vec3 q=c0.rgb;if(vz>wall(uE,ivec2(fc/uFk))){o=vec4(0.);return;}q*=mix(1.,edgeK(f,a0.r,vz),a0.g);q+=c0.rgb*a0.b*.8;q=mix(q,uHaz.rgb,1.-exp(-max(vz-180.,0.)*uHaz.a*.00033));o=vec4(q,-vz);return;} // 空中的鳥、沙灘上的螃蟹
  if(vz>wall(uD,ivec2(fc/uFk))){o=vec4(0.);return;}
#endif
  vec3 rd=rayDir(fc),ro=uCam.xyz;float tMax=bg?1500.:vz;
  // 光線從哪裡開始在水裡：穿過海面，或穿過玻璃
  float ts=rd.y<-1e-4&&ro.y>0.?-ro.y/rd.y:0.,t0=max(ts,uGl.y);bool viaTop=ts>uGl.y;float ln=length(rd),L=max(tMax-t0,0.)*ln;
  vec3 P=ro+rd*tMax,E=ro+rd*t0;vec3 c=c0.rgb;
  // 輪廓：旁邊是更遠的別的東西，就把這一格壓暗
  float ek=a0.g*mix(1.,.6,uGl.w);
#ifdef FINE
  if(viaTop)ek*=mix(.3,1.,smoothstep(0.,.3,uGl.w)); // 平視時隔著反光的海面看，輪廓線太清楚會像一圈鐵絲
#endif
  if(a0.r>0.)c*=mix(1.,edgeK(f,a0.r,vz),ek);
  float clear=viaTop?mix(60.,40.,smoothstep(0.,.5,uGl.w)):uWatP.y+50.,Lf=max(L-clear,0.),ym=mix(E.y,P.y,bg?.42:.55);
  float dm=viaTop?mix(1.7,1.75,smoothstep(0.,.42,uGl.w)):.56; // 潛在水裡時看得很遠；從空中往下看：越深越藍，靠近海面的魚就浮得出來
  // 從海面上往下看，淺水也先帶一層水色（紅光最先被吸走），一眼就看得出底下隔著一層清澈的水
  if(viaTop&&!bg){float v=(1.-exp(-L*.018))*(a0.r>0.?.5:1.);c*=mix(vec3(1.),vec3(.44,.96,1.02),v);c=mix(c,uWat[0].rgb,v*.30);}
  vec3 T=exp(-Lf*uWatP.x*vec3(1.75,1.,.80)*dm);
  // 往上看比較亮，往下看比較暗
  float yb=E.y+rd.y/ln*mix(300.,420.,uCam.y>0.?0.:1.);float gone=viaTop&&!bg?smoothstep(-330.,-850.,P.z)*smoothstep(-30.,-120.,P.y):0.;T*=1.-gone;vec3 fog=watC(bg?yb:mix(mix(ym,yb,.45),yb,gone)); // 斜著往下看時，遠方的海底慢慢融進水色，不會露出地形的盡頭
  fog*=1.+.05*(nz(vec2(rd.x*300.+uT.x*1.2,yb*.7)*.35).b-.5);
  vec3 col=bg?fog:c*T+fog*(1.-T);
  // 水裡的遠近靠顏色，不靠模糊：越後排的魚越像一道淡藍的影子，邊緣還是清楚的，沙地和水本身保持透亮
  if(!viaTop&&!bg)col=mix(col,fog,a0.r>0.?.66*smoothstep(390.,640.,vz)+.34*smoothstep(700.,1000.,vz):smoothstep(430.,960.,vz));
  col=mix(col,c0.rgb*(1.+a0.b*.4),a0.b*exp(-Lf*uWatP.x*.45)); // 自己會發光的東西穿透得比較遠
  // 光束：前後六層，每一層都是一道一道完整的光，物件會擋住後面的層。邊緣柔和、亮度有上限，水才顯得透
  if(uSunC.a>.01&&!viaTop){float acc=0.;for(int i=0;i<6;i++){float fi=float(i),t=t0+40.+fi*52.+fi*fi*9.;if(t>tMax)break;vec3 Q=ro+rd*t;if(Q.y>-1.)continue;vec2 s=Q.xz-uSun.xz/uSun.y*Q.y;
      float n=nz(vec2(s.x*.62+fi*41.+uT.x*.9,s.y*.16+fi*17.+uT.x*.7)).b;acc+=smoothstep(.50,.80,n)*exp(Q.y/290.)*shadowAt(Q,.5);}
    col=mix(col,uSunC.rgb*.40+vec3(.34,.60,.64),uSunC.a*(1.-exp(-acc*.85))*.34);}
  col=floor(col*72.+.5+(b-.5)*.36)/72.;
  o=vec4(col,bg?4000.:vz);
}`;

/* 最後的合成：每一格判斷是天空、海面（從上看或從下看）、還是水裡 */
const FS_COMP = `layout(location=0) out vec4 o;layout(location=1) out vec4 oX;uniform sampler2D uA,uB,uC,uD,uE,uF,uG,uP;uniform float uHasAir,uFk,uPk;uniform vec4 uPo;${GLSL}${GLSL_M}
/* oX 留給細格子畫的小生物：折射的位移、後面的東西透得過來多少（負的是直接蓋上去）、是不是在水裡看 */
/* uA 水下成色、uB 水上顏色、uC 水上附加、uD 水上深度、uE 倒影顏色、uF 倒影深度 */
float ripH(vec2 p){return texture(uRip,mapUV(p)).r;}
float zD(ivec2 p){return linZ(texelFetch(uD,p,0).r);}
/* 一格像素沿著視線蓋住多長的海面。貼著海面看，遠處一格就有好幾十個單位長 */
float foot(float t,float l2,float h){return t*t*l2/(uCam.w*max(abs(h),5.));}
/* 起伏的海浪。比一格像素還短的浪先淡掉，遠處才不會碎成雜點 */
float wt(vec2 k,float fz){return smoothstep(.44,.18,fz*length(k)*.159);}
float wavesL(vec2 p,float fz){float h=0.;for(int i=0;i<6;i++){vec4 w=uSw[i];float s=sin(dot(p,w.xy)-w.z);h+=w.w*wt(w.xy,fz)*(s+.3*(s*s-.5));}return h;}
vec2 waveL(vec2 p,float fz){vec2 g=vec2(0.);for(int i=0;i<6;i++){vec4 w=uSw[i];float a=dot(p,w.xy)-w.z;g+=w.xy*w.w*wt(w.xy,fz)*cos(a)*(1.+.6*sin(a));}return g;}
float H(vec2 p,float fz){float d=depthAt(p);return wavesL(p,fz)*clamp(d/46.,.08,1.)+swash(p,d);} // 每一步都用當下的水深：浪碰到岸就變小，不會從沙灘中間穿過去
/* 細波紋：尺度跟著距離換，近處細、遠處粗，所以在畫面上永遠是看得出形狀的橫條。hr 是想要的高度（幾格像素），回傳大約 -1..1 */
float wN(vec2 p,float hr,float fz,vec2 s){float n=log2(hr*fz/8.),i=floor(n),f=n-i,r=0.;f=f*f*(3.-2.*f);
  for(int k=0;k<2;k++){float e=i+float(k),v=uT.x*inversesqrt(exp2(e));vec2 q=p/vec2(10.*exp2(e*.45),8.*exp2(e))*4.+s+e*37.;r+=(nz(q+vec2(v*.8,-v*2.3)).g+nz(q*vec2(.83,1.21)+vec2(90.-v*1.,-v*1.5)).g-1.)*(k==0?1.-f:f);}
  return r*inversesqrt(f*f+(1.-f)*(1.-f));}
${GLSL_EDGE('uC','zD')}
float mist(vec3 q,float T){if(T<.01||uHaz.a<2.)return 1.;float n=nz(q.xz*vec2(.16,.20)+vec2(uT.x*1.3,uT.x*.35)).b*.68+nz(q.xz*.46+vec2(uT.x*2.,-uT.x*.5)).b*.32;return mix(1.,.12+.98*smoothstep(.40,.66,n),T);}
void main(){
  vec2 fc=gl_FragCoord.xy;ivec2 f=ivec2(fc);float b=bayer(fc);vec4 sea=texelFetch(uA,f,0);
  if(uHasAir<.5){o=sea;oX=vec4(0.,0.,1.,1.);return;}oX=vec4(0.);
  vec3 ro=uCam.xyz,rd=rayDir(fc);float ln=length(rd),l2=ln*ln,amp=uSea.w,tg=uGl.y;
  vec3 G=ro+rd*tg;float hg=waves(G.xz)*.9;bool wet=G.y<hg;float ts=-1.,tFar=5200.;
  // 找出視線穿過起伏海面的位置
  {float ta=tg,tb=tFar;if(abs(rd.y)>1e-5){float a=(amp-ro.y)/rd.y,c=(-amp-ro.y)/rd.y;ta=max(tg,min(a,c));tb=min(tFar,max(a,c));}
    if(tb>ta&&!(ro.y+rd.y*ta>amp+.01&&ro.y+rd.y*tb>amp+.01)){float pt=ta,pf=G.y-hg;if(ta>tg){vec3 q=ro+rd*ta;pf=q.y-H(q.xz,foot(ta,l2,ro.y));}bool st=wet;
      float rt=tb/max(ta,1.);for(int i=1;i<=30;i++){float u=float(i)/30.,t=rt>3.?ta*pow(rt,u):mix(ta,tb,u);vec3 q=ro+rd*t;float v=q.y-H(q.xz,foot(t,l2,ro.y));if((v<0.)!=st){for(int k=0;k<3;k++){float m=mix(pt,t,clamp(pf/(pf-v),.08,.92));vec3 qm=ro+rd*m;float vm=qm.y-H(qm.xz,foot(m,l2,ro.y));if((vm<0.)!=st){t=m;v=vm;}else{pt=m;pf=vm;}}ts=mix(pt,t,clamp(pf/(pf-v),0.,1.));break;}pt=t;pf=v;}
      if(ts<0.&&!wet&&rd.y<-1e-5)ts=min(-ro.y/rd.y,1e5);}
    else if(!wet&&rd.y<-1e-5)ts=min(-ro.y/rd.y,1e5);}
  vec3 col;float dist=sea.a;
  float lowS=(1.-uSunK.w)*smoothstep(120.,30.,uSunP.y)*min(uSunP.w,1.); // 太陽貼近海平面的程度
  if(wet&&ts<0.){col=sea.rgb;oX=vec4(0.,0.,1.,1.);}
  else if(wet){ // 從水裡往上看到海面的底側：大多是全反射，像一面緩緩晃動的鏡子
    if(sea.a<ts-1.){col=sea.rgb;oX=vec4(0.,0.,1.,1.);}else{oX=vec4(0.,0.,-1.,1.);
      vec3 q=ro+rd*ts;vec2 p=q.xz;float fz=foot(ts,l2,ro.y),dh=uCam.w*abs(rd.y)/ln,hr=min(2.6+dh*.075,13.),K=.6+.5*uSea.y;vec2 g=waveL(p,fz);
      float a1=wN(p,hr,fz,vec2(0.)),a2=wN(p,hr,fz,vec2(31.,77.)),el=max(rd.y,0.)/ln;
      vec2 of=vec2(a1,a2)*(1.2+min(dh,90.)*.05)*K+g*vec2(50.,80.)/(1.+length(g)*14.);
      float cp=2.*(-ro.y)/520.*uCam.w,my=uBas.w-(fc.y-uBas.w)+cp;float gz=smoothstep(.10,.34,el);vec3 mir=vec3(0.);for(int k=-2;k<=2;k++)mir+=texelFetch(uA,ivec2(clamp(vec2(fc.x+of.x*mix(.5,1.,gz)+float(k)*mix(.5,3.,gz),my+of.y+float(k*k)*1.5-3.),vec2(0.),uRes.xy-1.)),0).rgb*.2; // 取旁邊幾格平均，鏡面裡的石頭才不會碎成雜點
      /* 越貼著水面看越像鏡子，柱子的倒影才接得上 */ vec3 lit=uSunC.rgb*uSun.w*.62+uAmb.rgb*uAmb.a*.5,base=mix(uWat[0].rgb,mix(uSky[2].rgb,uSky[1].rgb,.75*lowS),.20+.12*lowS)*(uAmb.a*.9+uSun.w*.8+.18);
      float w=a1*.6+a2*.5+g.y*1.6+el*.5,b1=smoothstep(-.10,.06,w),b2=smoothstep(.26,.36,w),b3=smoothstep(.50,.56,w);
      col=mix(mir,base,mix(.22,.68,gz)+.08*b1+.12*b2);col+=lit*(.05*b2+.16*b3);col=mix(col,uSunK.rgb,b3*.45*lowS);
      if(uWet.y>.02){vec2 rc=p/13.,ri=floor(rc);float h1=hash(ri+3.),tf=fract(uT.x*(1.1+h1)+h1*9.);vec2 dv=(rc-ri-.5)*13.;float dd=length(dv)+1e-3,pw1=length(dv/dd*vec2(ts/uCam.w,fz));col+=step(abs(dd-tf*5.5),pw1*.55)*(1.-tf)*(1.-tf)*step(h1,uWet.y*.42)*.13*smoothstep(9.,3.,fz);} // 雨打在頭頂的海面上：細細的圈
      col+=uT.z*vec3(.30,.36,.42);
      float fd=(1.-exp(-max(ts-tg-uWatP.y*.6,0.)*uWatP.x*.72))*mix(1.,mix(.45,1.,gz),smoothstep(1000.,520.,ts));col=mix(col,sea.rgb,fd);dist=ts;col=floor(col*72.+.5+(b-.5)*.3)/72.;}
  }else{ // 視線在空氣中
    float za=zD(f);vec4 ac=texelFetch(uB,f,0),aa=texelFetch(uC,f,0);bool ho=texelFetch(uD,f,0).r<.99999;
    if(ts<0.||(ho&&za<ts+.5)){col=ac.rgb;dist=ho?za:6000.;
      if(ho&&aa.r>0.)col*=mix(1.,edgeK(f,aa.r,za),aa.g);
      col+=ac.rgb*aa.b*.8;if(ho)col=mix(col,uHaz.rgb,(1.-exp(-max(za-180.,0.)*uHaz.a*.00033))*mist(ro+rd*za*.72,smoothstep(.05,.5,uGl.w)));
    }else{ // 從上面看海面
      vec3 q=ro+rd*ts;vec2 p=q.xz;float dp=depthAt(p),sh=clamp(dp/46.,.08,1.),ti=uGl.w,T=smoothstep(.05,.5,ti),ch=uSea.y;
      float px=ts/uCam.w,fz=foot(ts,l2,ro.y),dh=uCam.w*abs(rd.y)/ln,near=min(dh,110.),far=smoothstep(1.5,9.,dh); // px 是一格的寬、fz 是一格的長、dh 是離海平線幾格
      vec2 pw=p;float gust=1.;if(T>.01){vec2 w1=vec2(nz(p*.12+vec2(uT.x*.5,7.)).b,nz(p*.12+vec2(60.,uT.x*.4)).b)-.5,w2=vec2(nz(p*.42+vec2(20.,uT.x*.8)).b,nz(p*.42+vec2(uT.x*.7,90.)).b)-.5;pw+=(w1*150.+w2*34.)*T;gust=mix(1.,.25+1.5*smoothstep(.30,.72,nz(p*.17+vec2(uT.x*1.1,30.)).b*.7+nz(p*.5+vec2(uT.x*1.6,11.)).b*.3),T);}
      vec2 g=waveL(pw,fz)*sh*gust,rp=vec2(ripH(p+vec2(3.,0.))-ripH(p-vec2(3.,0.)),ripH(p+vec2(0.,3.))-ripH(p-vec2(0.,3.)));rp/=1.+length(rp)*2.6;rp*=smoothstep(9.,2.5,fz);
      // 兩組互不相關的細波紋，倒影、透視和亮線都跟著同一組走，所以看起來是一整片水
      float hr=min(2.4+dh*.058,12.),a1=wN(p,hr,fz,vec2(0.))*far,a2=wN(p,hr,fz,vec2(31.,77.))*far,K=.42+.80*ch;
      vec3 light=uAmb.rgb*uAmb.a*1.35+uSunC.rgb*uSun.w*.7;float shd=ts<1400.?shadowAt(vec3(p.x,1.,p.y),.5):1.;
      // 倒影：天空、椰子樹、飛過的鳥。離倒影的主人越遠晃得越多
      vec2 of=vec2(a1,a2*.8)*(.7+near*.045)*K+g*vec2(46.,84.)/(1.+length(g)*84./(2.+near*.05+uSea.w*.5))+rp*vec2(9.,14.);
      vec2 r1=clamp(fc+of,vec2(1.),uRes.xy-2.);float z1=texelFetch(uF,ivec2(r1),0).r;if(z1<.99999){r1=clamp(fc+of*clamp(1.-ts/max(linZ(z1),ts+1.),0.,1.),vec2(1.),uRes.xy-2.);z1=texelFetch(uF,ivec2(r1),0).r;}
      if(z1>=.99999){vec2 r2=clamp(r1-vec2(0.,(3.+uSea.w*1.4)*(1.-T)),vec2(1.),uRes.xy-2.);if(texelFetch(uF,ivec2(r2),0).r>=.99999)r1=r2;}
      vec3 rf=texelFetch(uE,ivec2(r1),0).rgb;
      // 透視：往下看進水裡。整片一起緩緩晃動，不讓每一格各自亂跳，魚的樣子才看得清楚
      float vd=clamp(max(dp,0.)/90.,.10,1.);vec2 wob=(vec2(nz(p*.26+vec2(uT.x*2.1,uT.x*.7)).b,nz(p*.26+vec2(50.-uT.x*.8,uT.x*1.9)).b)-.5)*(5.+uSea.w*.5);
      vec2 rr=mix(vec2(a1,a2)*(1.+near*.018)*K+g*vec2(12.,18.),g*12.+rp*22.+wob,T);float lm=mix(5.+uSea.w*.4,3.4+uSea.w*.22,T);rr=clamp(rr,vec2(-lm),vec2(lm))*mix(vd,.35+.65*vd,T);oX=vec4(rr,1.-(1.-shd)*.2,0.);rr=floor(rr+.5);
      vec4 un=texelFetch(uA,ivec2(clamp(fc+rr,vec2(1.),uRes.xy-2.)),0);vec3 body=un.rgb;
      float cr=smoothstep(0.,1.,(q.y+uSea.w*.2)/max(uSea.w,.6));body+=uWat[0].rgb*cr*(.10+.05*ch)*sh;body*=mix(1.,.80,1.-shd); // 浪的背光面透出碧綠色
      {float k=lowS*.62*(1.-T)*smoothstep(120.,20.,dh);body=mix(body,mix(uSky[1].rgb,uSky[2].rgb,.30)*.86,k);oX.z*=1.-k;} // 太陽低的時候水裡也帶著天色，和金色倒影疊起來才不會變濁
      // 遠處像鏡子，近處看得進水裡
      float F=mix(mix(.86,mix(.44,.62,max(lowS,uSunK.w)),smoothstep(5.,95.,dh))+a2*.10,.02+.10*smoothstep(.3,.9,length(g)*6.)+.03,T);
      col=mix(body,rf,clamp(F,0.,.95));oX.z*=1.-clamp(F,0.,.95);
      // 波紋的亮線與暗面
      float hl=smoothstep(.36,.46,a2)*far,dk=smoothstep(.34,.48,-a2)*far;col+=hl*light*mix(.045,.03,T)*sh;col*=1.-dk*mix(.07,.03,T);
      if(T>.02){vec2 cw=(p+(vec2(nz(p*.24+uT.x*1.2).b,nz(p*.24+vec2(70.,30.)-uT.x*1.).b)-.5)*46.+g*40.)/vec2(38.,29.),ci=floor(cw),cf=cw-ci;float f1=9.,f2=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 gg=vec2(i,j),h=hash2(ci+gg+5.);h=.5+.36*sin(uT.x*(.35+h.yx*.4)+h*6.283);float d=length(gg+h-cf);if(d<f1){f2=f1;f1=d;}else f2=min(f2,d);}
        float net=smoothstep(.075,.015,f2-f1)*smoothstep(.40,.62,nz(p*.33+vec2(uT.x,0.)).b);col+=net*T*light*.075*(.4+.6*shd);}
      // 陽光或月光在水面上碎成一條一條的亮光
      float gx=abs(fc.x-uBas.z-uSunP.x+uCam.x*.05),path=exp(-gx*gx/(260.+pow(max(uBas.w-fc.y,0.),1.5)*5.))*(1.-T)*min(uSunP.w,1.)*step(uSunP.y,260.)*(1.-.8*smoothstep(2.,7.,uHaz.a));
      float spk=wN(p,1.5+min(dh,110.)*.016,fz,vec2(7.,43.)),sp=step(mix(.62,.02,path),spk+a2*.25)*shd*(1.-T)*smoothstep(.02,.10,path+uSun.w*.30*step(260.,uSunP.y));
      col=mix(col,uSunK.rgb*mix(1.16,1.,uSunK.w),sp*mix(.55,.9,path));oX.z*=1.-sp*mix(.55,.9,path);col+=uSunK.rgb*path*.07;
      // 白浪與岸邊的泡沫
      float n3=.5+.75*wN(p,mix(2.2,4.,T),fz,vec2(11.,5.)),n4=.5+.75*wN(p,mix(4.5,10.,T),fz,vec2(51.,15.)),fm=texture(uRip,mapUV(p)).b;
      float hs=wavesL(pw,fz)*mix(1.,gust,.6),cap=smoothstep(.16,.5,uSea.z)*uSea.z*smoothstep(.56,.84,hs/max(uSea.w*.62,.5)+(n4-.5)*1.1-.12+(g.y>0.?.12:0.))*step(.46,n3+uSea.z*.12);
      // 浪花一道一道往岸上推：照離岸的距離算，所以不管沙灘多平都是細細的一線
      float dsh=shoreAt(p+(vec2(nz(p*.62+3.).b,nz(p*.62+90.).b)-.5)*30.)+(n4-.5)*5.-swash(p,0.)*2.2,edge=smoothstep(3.2+uSea.w*.7,.4,dsh+(n3-.5)*3.);float bnd=0.;for(int i=0;i<2;i++){float ph=fract(uT.x*.10+float(i)*.5),dw=mix(44.+uSea.w*5.,0.,ph*(2.-ph));bnd=max(bnd,step(abs(dsh-dw),.5+ph*1.5+uSea.w*.14)*(1.-pow(ph,6.))*smoothstep(0.,.3,ph));}
      float foam=max(max(cap,max(step(.5,edge),bnd*step(.36,n3))),step(.34,fm*(.55+n3*.9))*smoothstep(12.,5.,fz));foam*=smoothstep(4200.,900.,ts);
      vec3 fc3=mix(vec3(.80,.91,.95),vec3(1.),n3)*(uAmb.rgb*uAmb.a*1.28+uSunC.rgb*uSun.w*.62);
      col=mix(col,fc3,foam*mix(.76,.86,T));oX.z*=1.-foam*mix(.76,.86,T);
      // 藍眼淚：被攪動的水發出藍光
      if(uWatQ.z>.01){float gd=smoothstep(.40,.62,n3),gl=max(max(cap*1.2,bnd),max(edge*.9,min(fm*1.5+length(rp)*2.4,1.15)*mix(.22+gd*1.0,.12+gd*1.05,T)));gl+=smoothstep(.46,.86,n4*.6+hs/max(uSea.w,.5)*.55)*(.22+.55*gd);gl*=.55+.75*n3;gl*=smoothstep(3000.,300.,ts);col+=uWatQ.z*floor(gl*5.+b*.6+.2)/5.*vec3(.05,.52,1.)*1.05;}
      // 雨點
      if(uWet.y>.02){float kk=smoothstep(11.,3.,fz);for(int i=0;i<3;i++){float cs=i==0?11.:i==1?16.:23.,fi=float(i);vec2 w=p+vec2(37.,71.)*fi,gg=floor(w/cs);float h1=hash(gg+3.+fi),TT=uT.x*(1.1+h1*.9)+h1*17.,ti2=mod(floor(TT),97.),tf=fract(TT);if(hash(gg+ti2*3.1+9.)>uWet.y*mix(.20,.24,T))continue;vec2 cc=(gg+.5+.25*(hash2(gg+ti2*1.7)*2.-1.))*cs,dv=w-cc;float d=length(dv)+1e-3,pw1=length(dv/d*vec2(px,fz)); // pw1 是這個方向上一格像素有多寬，圈圈才會永遠是細線
          col+=(step(d,max(.7,px))*step(tf,.05)*.18*T+step(abs(d-1.-tf*cs*.42),pw1*.55)*(1.-tf)*(1.-tf)*mix(.15,.16,T))*light*kk*1.3;}}
      col+=uT.z*vec3(.30,.35,.42)*(.4+.6*F);
      {float k=(1.-exp(-max(ts-160.,0.)*uHaz.a*.00034))*mist(ro+rd*ts*.72,T);col=mix(col,uHaz.rgb,k);oX.z*=1.-k;}
      col=floor(col*72.+.5+(b-.5)*.3)/72.;dist=T>.3?un.a:ts;
    }
  }
  // 玻璃上的水線：一道亮邊，下面接一條暗帶
  if(uGl.w<.02){float hh=waves(G.xz)*.9,dl=(G.y-hh)*uCam.w/tg;if(abs(dl)<1.1){col=mix(col,mix(uWat[0].rgb,vec3(1.),.62)*(uAmb.rgb*uAmb.a*1.3+uSunC.rgb*uSun.w*.8),.86);if(uWatQ.z>.01)col+=vec3(.05,.5,1.)*uWatQ.z;}else if(dl<0.&&dl>-5.)col=mix(col,uWat[0].rgb*.62*(uAmb.a+uSun.w),.34*(1.+dl/5.));}
  if((uFk>1.||uPk>=1.)&&!wet){for(int i=0;i<5;i++){vec2 e=i==0?vec2(0.):vec2((i&1)>0?.34:-.34,i>2?.34:-.34);float z=uFk>1.?texelFetch(uG,ivec2((fc+e)*uFk),0).a:0.;if(z<0.)dist=min(dist,-z);if(uPk>=1.){ivec2 t=ivec2((fc+e)*uPk)-ivec2(uPo.xy);z=all(greaterThanEqual(t,ivec2(0)))&&all(lessThan(t,ivec2(uPo.zw)))?texelFetch(uP,t,0).a:0.;if(z<0.)dist=min(dist,-z);}}} // 森林的沙地要知道這裡站著一隻鳥或狗狗，才不會蓋掉牠
  o=vec4(col,dist);
}`;

/* 漣漪：r 是高度，g 是上一刻的高度，b 是泡沫。雨點、跳水、游過的動物都會往裡面加東西。左右循環使用，所以整片海都有漣漪 */
const FS_RIPPLE = `in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec4 uDrop[12];uniform int uN;uniform float uRain;${GLSL}
void main(){vec2 px=1./vec2(600.,256.);vec4 c=texture(uA,uv);float l=texture(uA,uv-vec2(px.x,0.)).r,r=texture(uA,uv+vec2(px.x,0.)).r,u=texture(uA,uv+vec2(0.,px.y)).r,d=texture(uA,uv-vec2(0.,px.y)).r;
  float h=((l+r+u+d)*.5-c.g)*.982;vec2 p=uv*vec2(${MAP.w}.,${MAP.h}.)+vec2(${MAP.x}.,${MAP.z}.);float fo=texture(uA,uv-vec2(.35,.25)*px*uSea.w*.12).b*.986-.0011;
  for(int i=0;i<uN;i++){vec2 e=p-uDrop[i].xy;e.x-=${MAP.w}.*round(e.x/${MAP.w}.);float q=length(e)/uDrop[i].z;if(q<1.){float k=.5+.5*cos(q*3.1416);h+=k*uDrop[i].w;fo+=k*abs(uDrop[i].w)*.62;}}
  if(uRain>.01){vec2 g=floor(uv*vec2(600.,256.));if(hash(g+fract(uT.x)*913.)>1.-uRain*.0012)h-=.15;}
  o=vec4(clamp(h,-6.,6.),c.r,clamp(fo,0.,1.6),1.);}`;

/* 泛光、景深與最後的放大調色 */
const FS_BRIGHT = `in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC;uniform float uTh;void main(){vec3 c=texture(uA,uv).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uTh,uTh+.45,l),1.);}`;
const FS_GAUSS = `in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uD2;void main(){vec4 c=texture(uA,uv)*.227;c+=(texture(uA,uv+uD2*1.385)+texture(uA,uv-uD2*1.385))*.316;c+=(texture(uA,uv+uD2*3.231)+texture(uA,uv-uD2*3.231))*.0703;o=c;}`;
const FS_DOF = `out vec4 o;uniform sampler2D uA;${GLSL}
float air=0.;
float coc(float z){float n=smoothstep(uFocus.x,uFocus.x*.45,z),fr=air>.5?0.:smoothstep(uFocus.y,uFocus.y*1.5,z);if(z>5500.)fr=0.; // 天空不糊，星星才是一顆一顆的
  return max(n*uFocus.z,fr*uFocus.w);}
void main(){vec2 fc=gl_FragCoord.xy;vec4 c=texelFetch(uA,ivec2(fc),0);air=step(1.,uCam.y+rayDir(fc).y*c.a); // 露在海面上的部分不糊，小屋和椰子樹才看得清楚
  float r0=coc(c.a),R=max(uFocus.z,uFocus.w);if(R<.3){o=c;return;}vec4 a=vec4(c.rgb,1.);
  for(int i=0;i<22;i++){float f=(float(i)+.5)/22.,q=sqrt(f)*R,t=float(i)*2.399963;vec4 s=texture(uA,(fc+vec2(cos(t),sin(t))*q)*uRes.zw);float rs=coc(s.a),k=s.a<c.a-8.?rs:min(rs,r0);float w=smoothstep(q-.8,q+.2,k);a+=vec4(s.rgb,1.)*w;}o=vec4(a.rgb/a.a,c.a);}`;
const FS_FINAL = `in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC;uniform vec4 uView;uniform vec3 uLift,uGain;uniform vec4 uGrade;uniform vec4 uMisc;${GLSL}${Land.fine}
void main(){vec2 q=gl_FragCoord.xy/uView.z+uView.xy;vec4 s0=texelFetch(uA,ivec2(floor(q)),0);vec3 c=roundAt(q,fineAt(q,s0.rgb),s0.a);vec2 b=q*uRes.zw;
  c+=(texture(uB,b).rgb*.55+texture(uC,b).rgb*.65)*uMisc.x;c*=uGrade.x;c=c*uGain+uLift*(1.-c);
  float l=dot(c,vec3(.299,.587,.114));c=max(mix(vec3(l),c,uGrade.z),0.);c=mix(c,c*c*(3.-2.*c),uGrade.y*step(max(c.r,max(c.g,c.b)),1.));c=c/(1.+max(c-.74,0.)*.52);
  vec2 v=(uv-.5)*vec2(1.,.94);c*=1.-uGrade.w*smoothstep(.24,.84,length(v)*1.12);c+=(hash(gl_FragCoord.xy+uT.w*61.)-.5)/255.*1.5;o=vec4(c*uMisc.y,1.);}`;
