/* ───────── 畫法 ─────────
   所有光照都在著色器裡算完直接輸出，畫布本身有邊緣平滑，細毛才乾淨 */
let gl; const GL = { p: {}, u: {} };
const G_COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
#define NB ${NB}
layout(std140) uniform Bones{vec4 B[NB*3];vec4 G[NB*3];};
uniform mat4 uVP,uLVP;uniform vec3 uEye,uSun,uSunC,uSkyC,uGndC,uRim,uRimC;uniform vec4 uTime;uniform float uExpo;
const float LR=62.;const float LD=190.; // 光源看出去的半徑與深度
const float LAW=.86;float lidK(float x){return sqrt(max(0.,1.-pow(min(abs(x)/LAW,1.),2.05)));}
float lidUp(float x,float l){float k=lidK(x);return mix(-.30,.72,l)*k+(1.-k)*-.05-x*.2*(1.-smoothstep(.5,1.,l))*k;}
float lidDn(float x,float l){float k=lidK(x);return mix(-.325,-.62,smoothstep(0.,.75,l))*k-(1.-k)*.05-x*.2*(1.-smoothstep(.5,1.,l))*k;}
#define FLAT(y) (uFloor+((y)-uFloor<.8?.8*exp(max((y)-uFloor,-12.)/.8-1.):(y)-uFloor))
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
${PLACE.glsl}
`;
const G_SHADOW = `uniform sampler2D uSh;
const vec2 PD[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
/* 毛會透光：前面擋著越厚的毛就越暗，而不是一刀切的影子 */
float thick(vec3 P,float r,float rot,float bias,int n){vec4 q=uLVP*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(any(greaterThan(abs(s-.5),vec3(.499))))return 0.;float a=0.,c=cos(rot),d=sin(rot);mat2 R=mat2(c,d,-d,c);for(int i=0;i<n;i++){float z=textureLod(uSh,s.xy+R*PD[i]*r/(2.*LR),0.).r;a+=1.-exp(-max((s.z-z)*LD-bias,0.)*.8);}return a/float(n);}
`;
const VS_SKIN = G_COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in uvec4 aB;layout(location=3) in vec4 aW;layout(location=4) in vec4 aC;layout(location=5) in vec4 aM;
out vec3 vP,vN,vR;out vec4 vC,vM;uniform float uLight,uPuff;
void main(){ivec4 b=ivec4(aB)*3;vec4 r0=B[b.x]*aW.x+B[b.y]*aW.y+B[b.z]*aW.z+B[b.w]*aW.w,r1=B[b.x+1]*aW.x+B[b.y+1]*aW.y+B[b.z+1]*aW.z+B[b.w+1]*aW.w,r2=B[b.x+2]*aW.x+B[b.y+2]*aW.y+B[b.z+2]*aW.z+B[b.w+2]*aW.w;
vec4 p=vec4(aP,1.);vP=vec3(dot(r0,p),dot(r1,p),dot(r2,p));vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN)));vP.y=FLAT(vP.y);vP+=vN*uPuff*aM.y;vC=aC;vM=aM;vR=aP;gl_Position=(uLight>.5?uLVP:uVP)*vec4(vP,1.);}`;
const FS_NONE = `#version 300 es
precision mediump float;void main(){}`;
const FS_SKIN = G_COMMON + G_SHADOW + PLACE.frag + `in vec3 vP,vN,vR;in vec4 vC,vM;layout(location=0) out vec4 o;uniform vec4 uMode;
/* 眼線、鼻頭、嘴唇：照身體站直時的位置算，邊緣不受網格粗細影響 */
const vec3 LC=vec3(${LIDC.map((v) => v.toFixed(4))}),LA=vec3(${EYEA.map((v) => v.toFixed(4))}),NC=vec3(${NOSE.map((v) => v.toFixed(4))}),JA=vec3(${JAW[0].a.map((v) => v.toFixed(4))}),JB=vec3(${JAW[0].c.map((v) => v.toFixed(4))});
float lipY(float z){return ${(MY - 2.2).toFixed(4)}+1.15*smoothstep(0.,1.,(${(HD[2] + 10).toFixed(4)}-z)/5.);}
float dark(vec3 p,float lid){p.x=abs(p.x);float k=0.;vec3 d=p-LC;float h=dot(d,LA),r=length(d-h*LA);if(h>-2.5)k=(1.-smoothstep(.97,1.06,r))*mix(.08,h<-.3?.85:.8,smoothstep(.1,.85,lid));k=max(k,1.-smoothstep(.95,1.03,length((p-NC+vec3(0.,.10,0.))/vec3(1.2,1.04,1.05))));if(p.z>JA.z-.3){vec3 b=JB-JA;float t=clamp(dot(p-JA,b)/dot(b,b),0.,1.),j=max(length(p-JA-b*t)-mix(${JAW[0].ra.toFixed(3)},${JAW[0].rc.toFixed(3)},t),p.y-lipY(p.z));k=max(k,(1.-smoothstep(.25,.36,j))*smoothstep(-.34,-.2,p.y-lipY(p.z))*smoothstep(JA.z-.3,JA.z+.8,p.z));}return k;}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float a=0.;for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,k>>2);vec3 w=mix(1.-f,f,c);a+=w.x*w.y*w.z*hash(i.xy+c.xy+(i.z+c.z)*37.);}return a;}
void main(){float rim=0.;if(vM.y>.5&&vM.w*255.<.5){vec3 q=vec3(abs(vR.x),vR.yz)-LC;float h=dot(q,LA);if(h>-.75&&h<2.){float rr=length(q-h*LA)-clamp(h,0.,.45)*mix(.07,.22,smoothstep(.0,.5,uMode.z));if(rr<.99&&gl_FrontFacing)discard;rim=smoothstep(1.2,1.06,rr);}} /* 眼眶：乾淨的圓洞，往外稍微張開，鼻梁才不會擋到眼角 */vec3 N=normalize(vN),V=normalize(uEye-vP);bool cl=uMode.x>.5;vec3 al=vC.rgb*vC.rgb;float gl=vM.x,wetN=step(.5,vM.w*255.)*step(vM.w*255.,1.5);
al=mix(al,cl?vec3(.62,.40,.33):vec3(.74,.70,.62),smoothstep(.35,.9,vM.y)); // 毛底下還有一層絨毛，不會看到粉紅的皮膚
bool jw=vM.w*255.>2.5;float dk=vM.y>.5?(jw?smoothstep(-.34,-.24,vR.y-lipY(vR.z)+.2*smoothstep(${(HD[2] + 10).toFixed(2)},${(HD[2] + 8).toFixed(2)},vR.z)):dark(vR,uMode.z)):0.;vec3 lp=vec3(.020,.017,.018);if(jw)lp=mix(lp,vec3(.20,.045,.05),smoothstep(-.16,-.04,vR.y-lipY(vR.z))*.8);al=mix(al,lp,dk);gl=mix(gl,.7,dk);al*=1.-rim*mix(.36,${(0.36 + 0.38 * LINER).toFixed(3)},smoothstep(.15,.7,uMode.z));gl*=1.-rim; /* 眼眶邊那圈沒有毛，壓到跟旁邊的毛一樣深 */
if(wetN>.5){vec3 q=vR*5.2;float h=n3(q),e=.07;vec3 g=vec3(n3(q+vec3(e*4.,0,0))-h,n3(q+vec3(0,e*4.,0))-h,n3(q+vec3(0,0,e*4.))-h);N=normalize(N-g*.55);}
if(dot(N,V)<0.)N=-N;float rot=hash(gl_FragCoord.xy)*6.28,sh=(1.-thick(vP+N*.15,.7,rot,.45,12))*sunAt(vP);float ao=vC.a*mix(.55,1.,smoothstep(-1.,9.,vP.y-uFloor));
float nl=dot(N,uSun),df=max((nl+.25)/1.25,0.)*sh;vec3 amb=mix(uGndC,uSkyC,N.y*.5+.5)*ao;vec3 c=al*(uSunC*df+amb);
// 耳朵很薄，背光時會透出紅色
float sss=vM.z;c+=al*vec3(1.,.42,.30)*sss*(uSunC*max(-nl*.7+.3,0.)*.55+uRimC*max(dot(-N,uRim)*.6+.4,0.)*.55)*ao*(1.-vM.y*.4);
c+=al*uRimC*max(dot(N,uRim),0.)*.5;
vec3 H=normalize(uSun+V);float nh=max(dot(N,H),0.),rg=mix(28.,120.,gl),fr=.04+.96*pow(1.-max(dot(N,V),0.),5.);c+=uSunC*sh*pow(nh,rg)*(rg+8.)*.0035*gl*2.2*max(nl,0.);
vec3 R=reflect(-V,N);float win=smoothstep(.72,.95,dot(R,normalize(vec3(-.35,.8,.5))));c+=(mix(uGndC,uSkyC,smoothstep(-.3,.6,R.y))*.5+vec3(2.2)*win*gl*uGlint)*fr*gl*ao*1.6;
if(uMode.y>.5){float f=1.-abs(dot(N,V));if(.10+.5*f*f<hash(gl_FragCoord.xy))discard;c=mix(c,vec3(.75,.55,.45),.4);}
o=DONE(c,vP,1.);}`;
/* 一根毛是一條細長的帶子，永遠轉向鏡頭；形狀由毛根、彎曲方向和一撮的中心決定 */
const VS_HAIR = G_COMMON + G_SHADOW + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aT;layout(location=3) in vec4 aK;layout(location=4) in vec2 aL;layout(location=5) in uvec4 aB;layout(location=6) in vec4 aW;layout(location=7) in vec4 aC;layout(location=8) in float aG;
out vec3 vC,vS,vQ;out float vA;uniform float uSeg,uWide,uPx,uLight,uLidH;uniform vec3 uWind;uniform vec4 uWet;uniform mat4 uEyeM[2];uniform vec2 uEyeS;
void main(){int id=gl_VertexID;float t=min(float(id>>1)/uSeg,1.),s=float(id&1)*2.-1.;ivec4 b=ivec4(aB)*3;
vec4 r0=B[b.x]*aW.x+B[b.y]*aW.y+B[b.z]*aW.z+B[b.w]*aW.w,r1=B[b.x+1]*aW.x+B[b.y+1]*aW.y+B[b.z+1]*aW.z+B[b.w+1]*aW.w,r2=B[b.x+2]*aW.x+B[b.y+2]*aW.y+B[b.z+2]*aW.z+B[b.w+2]*aW.w;
#define ROT(v) vec3(dot(r0.xyz,v),dot(r1.xyz,v),dot(r2.xyz,v))
vec4 p=vec4(aP,1.);vec3 P=vec3(dot(r0,p),dot(r1,p),dot(r2,p)),N=normalize(ROT(aN.xyz)),T=normalize(ROT(aT.xyz)),K=ROT(aK.xyz)*2.;P.y=FLAT(P.y);float L=aL.x,lf=aN.w;
// 身體一動，毛尖慢半拍才跟上
vec3 P1=vec3(dot(B[b.x],p),dot(B[b.x+1],p),dot(B[b.x+2],p)),Q=vec3(dot(G[b.x],p),dot(G[b.x+1],p),dot(G[b.x+2],p)),d=Q-P1;float dl=length(d),mx=L*.75;d*=min(1.,mx/(dl+1e-4));
float G=aG,lk=1.;if(aG>1.5){ // 眼皮上的毛：跟著眼皮邊緣一起往下滑，睜開時捲進眉毛底下
G=0.;d=vec3(0.);K=vec3(0.);{float o=(1.-smoothstep(.10,.55,aP.y))*smoothstep(.3,.82,uLidH);float cn=smoothstep(.62,.88,abs(aP.x));lk=mix(${(1 - 0.14 * LINER).toFixed(3)},${(1 - 0.9 * LINER).toFixed(3)},o*(1.-cn));L*=mix(1.,${(1 - 0.4 * LINER).toFixed(3)},o)*mix(1.,${(1 - 0.55 * LINER).toFixed(3)},cn*smoothstep(.3,.82,uLidH));} /* 睜開時，靠眼球那圈是深色的眼線；閉起來才露出白毛 */ float sd=aP.z,qx=aP.x,up=aG<2.5?1.:-1.,e=aG<2.5?lidUp(qx,uLidH)+.05:lidDn(qx,uLidH)-.05,c=sqrt(max(1.-qx*qx,1e-3)),f=asin(clamp(e/c,-1.,1.))+up*aP.y;
float af=abs(f),yy=sign(f)*c*(af<1.2?sin(af):.932+(af-1.2)*.8);mat4 M=sd>0.?uEyeM[0]:uEyeM[1];float cr=cos(.14),sr=sin(.14);
vec2 qp=vec2(qx*cr-yy*sr,yy*cr+qx*sr)/uEyeS.x;float ql=length(qp)*uEyeS.x,qm=.985-.05*(uEyeS.x-1.)/.34;if(ql>qm){qp*=qm/ql;if(up<0.)L*=mix(1.,.22,smoothstep(.985,1.12,ql)*smoothstep(.2,.6,uLidH));}vec3 q=vec3(qp.x*sd,qp.y,sqrt(max(0.,1.-dot(qp,qp))));if(af>1.75)L=.02;
vec2 tt=vec2(aT.x,aT.y*up);P=M[3].xyz+mat3(M)*q*1.012;N=normalize(mat3(M)*(q/vec3(uEyeS.xx*uEyeS.xx,uEyeS.y*uEyeS.y)));T=mat3(M)*vec3((tt.x*cr-tt.y*sr)*sd,tt.y*cr+tt.x*sr,0.);T=normalize(T-N*dot(T,N));}
lf*=1.-.55*uWet.x;vec3 D=normalize(T*sqrt(1.-lf*lf)+N*lf),S0=cross(N,T);
float ph=aT.w*20.+aP.z*.35+aP.y*.2;vec3 wd=uWind*(.55+.45*sin(uTime.x*2.1+ph))+S0*sin(uTime.x*1.3+ph*1.7)*length(uWind)*.4;
vec3 c1=P+normalize(N*(.55+lf)+T*.55)*L*.36,c2=P+D*L*.97+K*mix(.62,.95,uWet.x)*G*smoothstep(.25,1.6,L)+d+(wd*L*.2-vec3(0.,1.,0.)*L*L*.022*G)*step(.8,L);
float dp=dot(c2-P,N),mn=.1*L;if(dp<mn)c2+=N*(mn-dp);c2.y=max(c2.y,uFloor+.12);
float it=1.-t;vec3 X=it*it*P+2.*it*t*c1+t*t*c2,dX=normalize(2.*it*(c1-P)+2.*t*(c2-c1));X+=S0*sin(t*4.+aK.w*9.)*L*.05*t*G;
vec3 V=uLight>.5?uSun:normalize(uEye-X),sd=normalize(cross(dX,V));float w=aL.y*uWide*(1.-.9*t*t),al=1.;
if(uLight<.5){float cw=dot(vec4(uVP[0].w,uVP[1].w,uVP[2].w,uVP[3].w),vec4(X,1.)),m=.62*cw/uPx;al=clamp(w/m,0.,1.);w=max(w,m);}
gl_Position=(uLight>.5?uLVP:uVP)*vec4(X+sd*s*w*.5,1.);vA=al;vQ=X;
if(uLight<.5){
  float sh=(1.-.86*thick(X+N*.2,.55,aK.w*3.1,1.15,5))*sunAt(P);vec3 al0=aC.rgb*aC.rgb;float ao=mix(.5,1.,aC.a)*mix(.55,1.,smoothstep(-1.,9.,X.y-uFloor)),rt=mix(mix(.82,.66,smoothstep(.3,2.2,L)),1.,smoothstep(0.,.7,t)); // 毛根深處比較暗
  vec3 n=normalize(N+(dX-N*dot(dX,N))*.25+S0*aK.w*.22);float nl=dot(n,uSun),tl=dot(dX,uSun),kk=sqrt(max(0.,1.-tl*tl));float df=max((nl+.42)/1.42,0.);df*=mix(.62,1.,kk);
  vec3 amb=mix(uGndC,uSkyC,n.y*.5+.5);vec3 ms=mix(vec3(1.),al0,.35); // 白毛之間互相反光，暗處也不會死黑
  float rl=max(dot(n,uRim)+.35,0.)/1.35,fw=pow(max(dot(-V,uRim),0.),3.),fk=pow(max(dot(-V,uSun),0.),3.);
  vC=lk*al0*ms*rt*(uSunC*df*sh+amb*ao+uRimC*(rl*.55+fw*.9)*ao+uSunC*fk*sh*.5);if(uWet.x>.01)vC*=mix(1.,.72,uWet.x);
  float th=dot(dX,normalize(uSun+V)),s1=sqrt(max(0.,1.-th*th));vS=uSunC*sh*rt*(pow(s1,70.)*.055+pow(s1,14.)*.05*al0)*max(nl+.3,0.)*(1.+uWet.x*3.);
}else{vC=vec3(0.);vS=vec3(0.);}}`;
const FS_HAIR = G_COMMON + PLACE.frag + `in vec3 vC,vS,vQ;in float vA;layout(location=0) out vec4 o;void main(){o=DONE(vC+vS,vQ,vA);}`;
/* 眼球：深棕色的虹膜、圓圓的瞳孔、濕亮的角膜；眼皮也畫在同一顆球上 */
const VS_EYE = G_COMMON + `layout(location=0) in vec3 aP;uniform mat4 uM;out vec3 vL,vP;void main(){vL=aP;vec4 p=uM*vec4(aP,1.);vP=p.xyz;gl_Position=uVP*p;}`;
const FS_EYE = G_COMMON + G_SHADOW + PLACE.frag + `in vec3 vL,vP;layout(location=0) out vec4 o;uniform mat4 uM;uniform vec4 uLid,uGaze;uniform vec3 uFurC;uniform vec2 uEyeS;
void main(){vec3 d=normalize(vL);if(uEyeS.x>1.001&&length(d.xy)*uEyeS.x>1.02)discard; /* 閉眼時裁到跟眼眶一樣大，才不會凸出臉頰外 */ vec3 N=normalize(mat3(uM)*(d/vec3(uEyeS.xx*uEyeS.xx,uEyeS.y*uEyeS.y))),V=normalize(uEye-vP);float x=d.x*uLid.w*uEyeS.x,y=d.y*uEyeS.x;float cr=cos(.14),sr=sin(.14);vec2 q=vec2(x*cr+y*sr,y*cr-x*sr);
float up=lidUp(q.x,uLid.x),dn=lidDn(q.x,uLid.x),e=min(up-q.y,q.y-dn);if(abs(q.x)>LAW)e=-.2;if(d.z<0.)e=-1.;
float sh=(1.-thick(vP+N*.4,.7,1.,1.4,8))*sunAt(vP);vec3 c;float px=fwidth(e)*1.2;
vec3 g=normalize(vec3(uGaze.xy,1.));float ca=dot(d,g),r=acos(clamp(ca,-1.,1.));vec3 iris;
{float a=atan(dot(d,normalize(cross(g,vec3(0,1,0)))),d.y-g.y*ca);float f=hash(vec2(floor(a*22.),3.))*.35+.8;iris=mix(vec3(.030,.016,.010),vec3(.012,.007,.005),smoothstep(.35,.75,r))*f;float pu=smoothstep(uGaze.z+.03,uGaze.z-.03,r);iris*=1.-pu*.94;iris=mix(iris,vec3(.012,.008,.008),smoothstep(.80,.88,r));iris=mix(iris,vec3(.20,.17,.16)*.5,smoothstep(.94,1.03,r));}
vec3 Ng=normalize(mat3(uM)*normalize(d+g*.35*smoothstep(.9,.2,r)));vec3 R=reflect(-V,Ng);float shade=mix(.45,1.,smoothstep(0.,.35,up-q.y));
c=iris*(uSunC*max(dot(N,uSun)*.6+.4,0.)*sh+uSkyC*1.2)*shade;
vec3 wd=normalize(vec3(-.42,.62,.66)),wx=normalize(cross(vec3(0,1,0),wd)),wy=cross(wd,wx);vec2 wq=vec2(dot(R,wx),dot(R,wy));float win=glint(wq)*step(0.,dot(R,wd));
float fr=.045+.955*pow(1.-max(dot(Ng,V),0.),5.);c+=vec3(1.,.97,.92)*win*.95*uGlint*mix(.5,1.,sh);c+=mix(uGndC,uSkyC,smoothstep(-.4,.7,R.y))*fr*1.5*shade+uSkyC*.02*smoothstep(.1,.9,R.y);
float la=atan(q.x*1.3,q.y+1.6)*130.,st=mix(hash(vec2(floor(la),1.)),hash(vec2(floor(la)+1.,1.)),smoothstep(0.,1.,fract(la)));vec3 lidA=mix(vec3(.018,.015,.016),uFurC*(.80+.12*st),smoothstep(.04+${(0.12 * LINER).toFixed(3)}*uLid.x,.13+${(0.26 * LINER).toFixed(3)}*uLid.x,-e));vec3 lid=lidA*(uSunC*max((dot(N,uSun)+.3)/1.3,0.)*sh+mix(uGndC,uSkyC,N.y*.5+.5)*.8)+uSkyC*.06*smoothstep(.0,-.08,e)*smoothstep(-.16,-.05,e);
c=mix(lid,c,smoothstep(-px,px,e));c*=mix(1.,.35,smoothstep(.07,.0,abs(e))*step(0.,e));o=DONE(c,vP,1.);}`;
/* 房間：磨石子地板、後面失焦的木櫃 */
const VS_FULL = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.99999,1.);}`;
const FS_ROOM = G_COMMON + G_SHADOW + `out vec4 o;uniform mat4 uIVP;uniform vec2 uRes;uniform sampler2D uAO;uniform float uRoll;
vec3 chips(vec2 p,float w){vec3 base=vec3(.30,.31,.27),c=base;for(int k=0;k<2;k++){float s=k==0?1.55:.62;vec2 q=p/s,i=floor(q);float bd=9.;float id=0.;vec2 f=q-i;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=vec2(a,b);float h=hash(i+g+float(k)*71.),h2=hash(i+g+17.+float(k)*31.);vec2 e=g+vec2(h,h2)-f;e=mat2(cos(h*6.),sin(h*6.),-sin(h*6.),cos(h*6.))*e;float d=length(e*vec2(1.,1.45+h2));if(d<bd){bd=d;id=hash(i+g+5.+float(k)*9.);}}
vec3 cc=id<.26?vec3(.12,.13,.115):id<.52?vec3(.47,.46,.40):id<.74?vec3(.20,.235,.20):vec3(.36,.31,.25);float m=smoothstep(.50+w/s,.40-w/s*.5,bd)*(k==0?.85:.6);c=mix(c,cc,m*clamp(1.4-w/s*1.6,0.,1.));}return c;}
vec3 wall(vec3 d){float a=atan(d.x,d.z),y=d.y;vec3 wood=mix(vec3(.30,.125,.036),vec3(.42,.19,.062),.5+.5*sin(a*7.+sin(a*3.)*2.));wood*=1.3*mix(.86,1.06,.5+.5*sin(y*9.+a*2.));float s=0.;for(int i=0;i<3;i++){float h=float(i)*.36+.02;s+=exp(-pow((y-h)/.028,2.))*.5;}float an=fract(a*1.05+.13)-.5;s+=exp(-pow(an/.022,2.))*.45*smoothstep(-.1,.05,y);wood*=1.-min(s,.75)*.75;return wood;}
void main(){vec2 uv=gl_FragCoord.xy/uRes*2.-1.;vec4 a=uIVP*vec4(uv,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);
vec3 cyl=vec3(0.);float A=dot(d.xz,d.xz),Bq=dot(uEye.xz,d.xz),C=dot(uEye.xz,uEye.xz)-190.*190.,tw=(-Bq+sqrt(max(Bq*Bq-A*C,0.)))/max(A,1e-5);vec3 W=uEye+d*tw;vec3 wc=wall(vec3(W.x,W.y/190.,W.z));float az=dot(normalize(W.xz),normalize(vec2(-.55,.62)));wc*=mix(.34,.8,.5+.5*az)*mix(1.08,.62,smoothstep(20.,230.,W.y));
vec3 c=wc;if(d.y<-1e-4){float t=-uEye.y/d.y;vec3 P=uEye+d*t;float r=length(P.xz),w=t*fwidth(uv.y)*.55/max(-d.y,.12)+max(0.,t-150.)*.004+smoothstep(40.,110.,r)*.7;vec3 al=chips(P.xz+vec2(0.,uRoll),w);
float sh=1.-thick(P+vec3(0.,.1,0.),2.2,hash(gl_FragCoord.xy)*6.28,.3,12);vec2 q=P.xz/120.+.5;float oc=0.;if(all(lessThan(abs(q-.5),vec2(.49))))oc=textureLod(uAO,q,2.5).r*.35+textureLod(uAO,q,4.).r*.45+textureLod(uAO,q,5.3).r*.45;oc=clamp(oc*1.05,0.,.94);
vec3 fl=al*(uSunC*max(uSun.y,0.)*sh*.62+uSkyC*.95)*(1.-oc);vec3 R=reflect(d,vec3(0,1,0));float fr=.03+.5*pow(1.-max(-d.y,0.),4.);fl=mix(fl,wall(normalize(vec3(R.x,R.y*.6,R.z)))*.5*(1.-oc*.8),fr);fl*=mix(1.,.55,smoothstep(50.,180.,r));c=mix(fl,wc,smoothstep(120.,186.,r));}
vec2 vg=uv*vec2(.8,.75);c*=1.-.30*dot(vg,vg);c=tone(c*.92);o=vec4(c+(hash(gl_FragCoord.xy)-.5)/200.,1.);}`;
const FS_AO = G_COMMON + `in vec3 vP;out vec4 o;void main(){o=vec4(exp(-max(vP.y,0.)/5.5),0.,0.,1.);}`;
/* 骨架與水珠：直接給世界座標 */
const VS_LINE = G_COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aC;out vec4 vC;uniform float uPt;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);gl_PointSize=max(1.5,uPt*aC.a/gl_Position.w);}`;
const FS_LINE = G_COMMON + `in vec4 vC;out vec4 o;uniform float uDot;void main(){if(uDot>.5){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;o=vec4(tone(vC.rgb*(.7+.9*smoothstep(.5,0.,length(p-vec2(-.3,-.35))))),.85);}else o=vec4(vC.rgb,1.);}`;

function prog(n, vs, fs) {
  const sh = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); return h; }, p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ' ' + (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const q = gl.getActiveUniform(p, i); u[q.name.replace('[0]', '')] = [gl.getUniformLocation(p, q.name), q.type]; } const bi = gl.getUniformBlockIndex(p, 'Bones'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, PLACE.ubo); GL.p[n] = { p, u };
}
function use(n, v = {}) {
  const { p, u } = GL.p[n]; gl.useProgram(p); for (const s of [GL.frame, v]) for (const k in s) { const q = u[k]; if (!q) continue; const [l, t] = q, x = s[k]; if (t === gl.FLOAT) gl.uniform1f(l, x); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, x); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, x); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, x); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, x); else gl.uniform1i(l, x); }
}
/* 身體、毛、眼睛和影子：棚拍和森林都要。shN 是影子圖的邊長 */
function initBody(shN) {
  prog('skin', VS_SKIN, FS_SKIN); prog('skinD', VS_SKIN, FS_NONE); prog('hair', VS_HAIR, FS_HAIR); prog('hairD', VS_HAIR, FS_NONE); prog('eye', VS_EYE, FS_EYE); GL.ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, GL.ubo); gl.bufferData(gl.UNIFORM_BUFFER, NB * 24 * 4, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, PLACE.ubo, GL.ubo);
  const SZ = GL.shN = shN; GL.sh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, GL.sh); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SZ, SZ); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  GL.shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, GL.shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, GL.sh, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function initGL(cv) {
  gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('這個瀏覽器不支援 WebGL2，沒辦法顯示阿土。');
  initBody(2048); prog('ao', VS_SKIN, FS_AO); prog('room', VS_FULL, FS_ROOM); prog('line', VS_LINE, FS_LINE); GL.empty = gl.createVertexArray();
  GL.ao = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, GL.ao); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA8, 256, 256); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  GL.aoF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, GL.aoF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, GL.ao, 0); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 256, 256); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const vbo = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
function uploadMesh(M) {
  const n = M.k, S = 40, D = new DataView(new ArrayBuffer(n * S)), un = (v) => Math.round(clamp(v) * 255); for (let i = 0; i < n; i++) { const o = i * S; for (let j = 0; j < 3; j++) { D.setFloat32(o + j * 4, M.p[i * 3 + j], true); D.setInt16(o + 12 + j * 2, sn(M.n[i * 3 + j]), true); } for (let j = 0; j < 4; j++) { D.setUint8(o + 20 + j, M.b[i * 4 + j]); D.setUint8(o + 24 + j, un(M.w[i * 4 + j])); D.setUint8(o + 28 + j, j < 3 ? un(Math.sqrt(M.c[i * 4 + j])) : un(M.c[i * 4 + j])); D.setUint8(o + 32 + j, j === 3 ? M.m[i * 4 + 3] : un(M.m[i * 4 + j])); } }
  const v = gl.createVertexArray(); gl.bindVertexArray(v); vbo(D.buffer); const A = (l, c, t, nm, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, t, nm, S, o); }; A(0, 3, gl.FLOAT, false, 0); A(1, 3, gl.SHORT, true, 12); gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, S, 20); A(3, 4, gl.UNSIGNED_BYTE, true, 24); A(4, 4, gl.UNSIGNED_BYTE, true, 28); A(5, 4, gl.UNSIGNED_BYTE, true, 32); vbo(new Uint32Array(M.i), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); GL.mesh = { v, n: M.i.length };
}
function uploadFur(F, seg) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v); vbo(F.data); const S = FUR.STRIDE, A = (l, c, t, nm, o, int) => { gl.enableVertexAttribArray(l); if (int) gl.vertexAttribIPointer(l, c, t, S, o); else gl.vertexAttribPointer(l, c, t, nm, S, o); gl.vertexAttribDivisor(l, 1); }; A(0, 3, gl.FLOAT, false, 0); A(1, 4, gl.SHORT, true, 12); A(2, 4, gl.SHORT, true, 20); A(3, 4, gl.SHORT, true, 28); A(4, 2, gl.FLOAT, false, 36); A(5, 4, gl.UNSIGNED_BYTE, false, 44, 1); A(6, 4, gl.UNSIGNED_BYTE, true, 48); A(7, 4, gl.UNSIGNED_BYTE, true, 52); A(8, 1, gl.FLOAT, false, 56); gl.bindVertexArray(null); return { v, n: F.n, seg, vn: seg * 2 + 1 };
}
function uploadBall() { const P = [], I = [], n = 28, m = 20; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, b = j / m * Math.PI; P.push(Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } const v = gl.createVertexArray(); gl.bindVertexArray(v); vbo(new Float32Array(P)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); vbo(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); GL.ball = { v, n: I.length }; }
