/* ───────── WebGL2 基礎設施與著色器 ─────────
   所有離屏貼圖都以「y 向下」儲存，只有最後輸出到畫布時才翻轉 */
let gl = null;
const GLX = { progs: {}, half: true };
const FOGK = 0.2; // 距離霧的濃度係數，地面與物件共用

function compileProg(name, vs, fs) {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); throw new Error(`著色器 ${name} 編譯失敗\n${log}`); }
    return s;
  };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`著色器 ${name} 連結失敗\n` + gl.getProgramInfoLog(p));
  const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace(/\[0\]$/, '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; }
  return (GLX.progs[name] = { p, U, name });
}
function setU(P, vals) {
  for (const k in vals) {
    const u = P.U[k]; if (!u) continue; const v = vals[k];
    switch (u.t) {
      case gl.FLOAT: v.length !== undefined ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
      default: gl.uniform1i(u.l, v);
    }
  }
}
function useP(name, vals) { const P = GLX.progs[name]; gl.useProgram(P.p); if (vals) setU(P, vals); return P; }

function makeTex(w, h, o = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const ifmt = o.ifmt ?? gl.RGBA8, fmt = o.fmt ?? gl.RGBA, type = o.type ?? gl.UNSIGNED_BYTE;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, o.data ?? null);
  const f = o.linear ? gl.LINEAR : gl.NEAREST, wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return { t, w, h, ifmt, fmt, type };
}
/* 離屏目標：count 張顏色附件，可帶深度 */
function makeRT(w, h, o = {}) {
  const fb = gl.createFramebuffer(), tex = []; const n = o.count ?? 1;
  for (let i = 0; i < n; i++) tex.push(o.hdr && GLX.half ? makeTex(w, h, { linear: true, ifmt: gl.RGBA16F, type: gl.HALF_FLOAT }) : makeTex(w, h, { linear: true }));
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0));
  let z = null; // 深度存成貼圖，補畫狗狗的眼睛時要讀
  if (o.depth) { z = makeTex(w, h, { ifmt: gl.DEPTH_COMPONENT16, fmt: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_SHORT }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z.t, 0); }
  gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  return { fb, tex, t: tex[0], w, h, z };
}
function freeRT(r) { if (!r) return; r.tex.forEach((t) => gl.deleteTexture(t.t)); if (r.z) gl.deleteTexture(r.z.t); gl.deleteFramebuffer(r.fb); }
function bindRT(r) { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null); if (r) gl.viewport(0, 0, r.w, r.h); else gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); }
function bindT(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex ? tex.t ?? tex : null); return unit; }

/* ───────── 著色器共用片段 ───────── */
const GLSL_COMMON = `
float bayer(ivec2 p){p&=3;int i=p.x+p.y*4;
 const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (b[i]+.5)/16.;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
/* 雨點打在平面上：x 是剛落下的亮點，y 是擴散的小圈。sheet 與粒子的 Sheet.at 是同一條公式 */
const GLSL_RAIN = `
uniform vec3 uSheet;
float sheet(vec2 w){return smoothstep(-1.1,1.2,sin(w.x*.019+w.y*.008-uSheet.x+1.1*sin(w.y*.017))+.6*sin(w.x*.031-w.y*.027-uSheet.y)+.5*sin(w.x*.011+w.y*.037-uSheet.z));}
vec2 spat(vec2 w,float cs,float rate,float grow,float th){vec2 g=floor(w/cs);float h1=hash(g+3.),T=uTime*(1.+h1*.9)+h1*17.,ti=mod(floor(T),97.),tf=fract(T);
  if(hash(g+ti*3.1+9.)>rate)return vec2(0.);float d=length(w-(g+.5+(.5-min(.42,grow/cs))*(vec2(hash(g+ti*1.7),hash(g+ti*2.3+50.))*2.-1.))*cs);
  return vec2(step(d,.8)*step(tf,.10),step(abs(d-.8-tf*grow),th)*(1.-tf)*(1.-tf));}
`;
const VS_FULL = `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

/* 鏡頭：uCam = 畫面中心 x、y、sin、cos；uCam2 = 鏡頭 x、y、z、距離；uCam3 = 焦距、直線要多直、眼睛高出地面多少 */
const GLSL_CAM = `
uniform vec4 uCam,uCam2,uCam3;
vec3 toGround(vec2 a,float h){float k=uCam.z/uCam.w,p=(a.y-uCam.y+uCam3.x*k)/(uCam2.w*k-uCam2.y-h/uCam.w);
  return vec3(uCam2.x+(a.x-uCam.x)/p,(uCam2.w-uCam3.x/p-h*uCam.z)/uCam.w+uCam2.z,p);}
`;

/* 和海疊在一起時：海那邊畫好的顏色與遠近（uSo 是兩邊畫面的位移，uSf 是海那邊的焦距） */
const GLSL_SEA = `
uniform sampler2D uSea;uniform vec4 uSo;uniform float uSf;
vec4 seaAt(vec2 a){return texelFetch(uSea,ivec2(clamp(vec2(floor(a.x+uSo.x),floor(uSo.y-a.y)),vec2(0.),uSo.zw-1.)),0);}
float seaP(vec2 a){return uSf/max(seaAt(a).a,1.);}
`;
/* 平滑的圓：狗狗的眼睛和鼻子（src/81-round.js）。uRd 是中心、半徑、形狀（0 眼睛、1 鼻子、3 閉眼），
   uRe 是左右壓扁多少、邊緣多柔、看得見的深度範圍；uRh 亮光的顏色，uRf 霧 */
const GLSL_ROUND = `
uniform vec4 uRd[3],uRe[3],uRf;uniform vec3 uRh;
float rdArc(vec2 p,float R,float a){p.x=abs(p.x);vec2 s=vec2(sin(a),cos(a));return s.y*p.x>s.x*p.y?length(p-s*R):abs(length(p)-R);}
float rdCov(float d,float s){return 1.-smoothstep(-s,s,d);}
vec4 rdDot(int i,vec2 d,float z){
  float r=uRd[i].z,k=uRd[i].w,w=uRe[i].x,s=uRe[i].y;if(r<=0.||z<uRe[i].z||z>uRe[i].w||max(abs(d.x),abs(d.y))>r*1.6+s)return vec4(0.);
  vec2 p=vec2(d.x/w,d.y);float lum=dot(uRh,vec3(.3,.6,.1)),a;vec3 c;
  if(k>1.5){a=rdCov(rdArc(vec2(p.x,p.y+r*1.35),r*1.6,.6)-r*.17,s);c=vec3(.09,.07,.09);}
  else if(k>.5){a=rdCov(length(p)-r,s);c=vec3(.05,.045,.06)*(1.-.35*p.y/r);c=mix(c,uRh*.62,rdCov(length((p-vec2(-.12,-.42)*r)*vec2(1.,1.7))-r*.34,s+r*.16)*.75);}
  else{a=rdCov(length(p)-r,s);c=mix(vec3(.045,.032,.04),vec3(.24,.14,.09),smoothstep(.1,1.,p.y/r)*smoothstep(1.15,.7,length(p)/r)*.8);
    c*=.3+.7*lum;c=mix(c,uRh,rdCov(length(p-vec2(-.3,-.36)*r)-r*.31,s));c=mix(c,uRh,rdCov(length(p-vec2(.36,.36)*r)-r*.13,s)*.45);}
  return vec4(mix(c,uRf.rgb,uRf.a),a);}
/* 海那一側：q 是由左下角算起的像素座標 */
vec3 roundAt(vec2 q,vec3 c,float z){if(uRd[0].z<=0.)return c;for(int i=0;i<3;i++){vec4 k=rdDot(i,vec2(q.x-uRd[i].x,uRd[i].y-q.y),z);c=mix(c,k.rgb,k.a);}return c;}
`;
const FS_ROUND = `out vec4 o;uniform sampler2D uZ;uniform vec2 uOff;uniform float uScale,uPadd;${GLSL_ROUND}
void main(){vec2 a=(gl_FragCoord.xy+uOff)/uScale+uPadd;float z=texelFetch(uZ,ivec2(a),0).r;o=vec4(0.);for(int i=0;i<3;i++){vec4 k=rdDot(i,a-uRd[i].xy,z);o=vec4(k.rgb*k.a+o.rgb*(1.-k.a),k.a+o.a*(1.-k.a));}if(o.a<=0.)discard;}`;
/* 海裡的小型生物另外用更細的格子畫（在 src/sea/80-render.js），放大到螢幕時才疊上來。
   uFi 是畫好的小生物：a 是離鏡頭多遠，正的在水裡、負的在空中、0 是沒有。uFx 是海面的折射位移、透得過去多少、是不是在水裡看。uFb 是牠們後面的水 */
const GLSL_FINE = `
uniform sampler2D uFi,uFx,uFb,uPi,uPm;uniform float uFk,uPk,uPc;uniform vec4 uPo;
/* uPi、uPk 是狗狗，格子大小和小魚不同；疊在一起時只取離鏡頭近的那一個。uPo 是那張小畫面放在哪裡、多大；毛茸茸的狗狗邊緣是半透明的，uPm 的第四格是蓋住多少（uPc 大於 0 才有） */
vec4 petAt(vec2 q,out float k){ivec2 t=ivec2(q*uPk)-ivec2(uPo.xy);k=1.;if(any(lessThan(t,ivec2(0)))||any(greaterThanEqual(t,ivec2(uPo.zw))))return vec4(0.);vec4 v=texelFetch(uPi,t,0);if(uPc>.5&&v.a!=0.)k=clamp(texelFetch(uPm,t,0).a,0.,1.);return v;}
vec3 fineAt(vec2 q,vec3 c){
  bool F=uFk>=1.,D=uPk>=1.;if(!F&&!D)return c;float k0=1.,k=1.,kd=1.;ivec2 p=ivec2(q);vec4 x=texelFetch(uFx,p,0),f=vec4(0.),d=f,d0=f;
  if(x.w<.5){if(F)f=texelFetch(uFi,ivec2(q*uFk),0);if(D)d0=petAt(q,k0);if(f.a<0.||d0.a<0.){if(f.a<0.)c=f.rgb;return d0.a<0.&&(f.a>=0.||d0.a>f.a)?mix(c,d0.rgb,k0):c;}} // 空中的：直接蓋上去
  if(x.z==0.)return c;ivec2 w=p+ivec2(floor(x.xy+.5)); // w：合成那一步在這一格看到的是哪一格的水
  if(x.w<.5){vec2 g=q-.5,e=fract(g);ivec2 i=ivec2(g);x.xy=mix(mix(texelFetch(uFx,i,0).xy,texelFetch(uFx,i+ivec2(1,0),0).xy,e.x),mix(texelFetch(uFx,i+ivec2(0,1),0).xy,texelFetch(uFx,i+ivec2(1,1),0).xy,e.x),e.y);} // 隔著海面看：跟著水波一起晃，位移要平順，小魚才不會被切成一塊一塊
  // 狗狗體型大又貼著水面，波紋只晃一點點，腿才不會被拉成方塊
  vec2 r=q+x.xy;f=F?texelFetch(uFi,ivec2(r*uFk),0):vec4(0.);if(D){d=petAt(q+x.xy*.35,kd);if(d.a<0.){d=d0;kd=k0;}} // 折射看到了水面上的身體：改看正下方的那一格，水線才不會裂開
  if(d.a>0.)k=kd;if(f.a>0.&&(d.a<=0.||f.a<d.a)){d=f;k=1.;}if(d.a<=0.)return c;if(x.z<0.)return mix(c,d.rgb,k);
  return max(c+x.z*k*(d.rgb-texelFetch(uFb,w,0).rgb),0.);}
`;
const FS_SEED = `out vec4 o;uniform sampler2D uSky;uniform float uScale,uO,uK,uPad;${GLSL_SEA}${GLSL_FINE}${GLSL_ROUND}
void main(){vec2 a=gl_FragCoord.xy/uScale-uO;vec4 s=seaAt(a);vec2 q=vec2(a.x+uSo.x,uSo.y-a.y);s.rgb=roundAt(q,fineAt(q,s.rgb),s.a);float k=step(5500.,s.a);o=vec4(mix(s.rgb,texelFetch(uSky,ivec2(floor(a+uPad)),0).rgb,k*uK),k);}`;

/* 光照：法線 × 太陽方向 → 調色盤階數。所有場景像素共用 */
const GLSL_LIGHT = GLSL_CAM + `
uniform sampler2D uRamp,uNoise,uGobo,uLight;
uniform vec3 uL,uSunTint,uAmbTint,uFogCol,uGlowCol;
uniform float uSunI,uAmbI,uRim,uDapple,uSnow,uWet,uTime,uLayerExp,uCloudSh,uFlash,uGlowMat,uTop;
uniform vec2 uSunPx,uRTs,uGoboT;
const int M_SNOW=${M.snow},M_GLOW=${M.glow},M_FALL=${M.fall},M_MOSS=${M.moss},M_GOLD=${M.eyeGold},M_LAMP=${M.lamp},M_FIRE=${M.fire},M_FUR=${M.fur};
uniform float uLamp;
vec3 rampC(int m,float lv){return texelFetch(uRamp,ivec2(int(clamp(lv,0.,7.)),m),0).rgb;}
/* 燈火：不受日照影響，亮度由天色決定 */
vec3 lampGlow(int m,vec3 c,float ao,inout float em){if(m>=M_LAMP&&m<M_FUR){float k=m==M_LAMP?uLamp:1.;c=mix(c,rampC(m,floor(clamp(ao*6.6,0.,7.)+.5)),k);em=max(em,k*smoothstep(.3,.8,ao)*(m>M_FIRE?.3:1.));}return c;}
float nz(vec2 p){p=p*256.+.5;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uNoise,(i+f-.5)/256.).b;} // 放大很多倍時仍然圓滑的雜訊
float nw(vec2 w){w+=(vec2(nz(w.yx*1.7/256.+.13),nz(w*1.9/256.+.71))-.5)*52.;return nz(mat2(.82,.57,-.57,.82)*w/256.);} // 大片不規則的斑塊：先扭曲再旋轉，邊緣不會沿著格線
float cloudShadow(vec2 w){vec2 q=w*vec2(.55,.42)+uGoboT*9.;float n=nz(mat2(.80,.60,-.60,.80)*q/1024.)*.68+nz(mat2(.45,-.89,.89,.45)*q*2.3/1024.+.37)*.32;return mix(1.,smoothstep(.39,.59,n),uCloudSh);}
float dapple(vec2 g){return mix(1.,texture(uGobo,(g+uGoboT)/256.).r,uDapple);}
vec3 applyFog(vec3 c,vec2 a,float fog,float mist,float my){
  float d=length((a-uSunPx)*vec2(1.,1.15))/uRTs.y;
  vec3 f=mix(uFogCol,uGlowCol,exp(-d*3.2)*.62);
  return mix(c,f,clamp(1.-(1.-fog)*(1.-mist*smoothstep(my-46.,my+6.,a.y)),0.,.97));}
vec3 shade(int m,vec3 N,float ao,float trans,float sunVis,float bright,vec2 tc,vec2 luv,out float lit){
  float ndl=dot(N,uL);
  float diff=clamp((ndl+.28)/1.28,0.,1.);
  float back=trans*clamp(.35-uL.z*1.1,0.,1.)*.75;
  float ln=length(N.xy);
  float rim=smoothstep(.5,.95,ln)*clamp(dot(N.xy,uL.xy)/max(1e-3,ln*length(uL.xy)),0.,1.)*uRim;
  float sun=uSunI*(max(diff,back)*mix(.55,1.,ao)+rim)*sunVis;
  float amb=uAmbI*mix(.62,1.12,.5-.5*N.y)*ao;
  vec3 pl=texture(uLight,luv).rgb;
  float pli=dot(pl,vec3(.34));
  float lum=(amb+sun*mix(.7,1.,ao)+pli*.8*ao)*uLayerExp;
  lum=1.16*lum/(1.+.42*lum); // 亮部壓縮，強光下仍保留層次
  float lv=lum*7.4+bright+(bayer(ivec2(tc))-.5)*.44;
  if(m>=M_FUR&&m<=M_FUR+3){ // 狗狗的白毛：明暗主要跟著身體的起伏走，太陽下才不會白成一片
    float S=uSunI*sunVis,k=uAmbI/(uAmbI+S+1e-3),f=ao*mix(diff*(.45+.55*diff),mix(.16,.98,pow(.5-.5*N.y,1.15)),.25+.6*k);
    lv=1.9+6.2*f*clamp(.5+.62*(uAmbI+S)*uLayerExp,.62,1.08)+rim*1.4*S+pli*1.2*ao+(bayer(ivec2(tc))-.5)*.3;lv=min(lv,6.9);}
  lit=clamp(sun/(sun+amb+1e-3),0.,1.);
  vec3 base=rampC(m,floor(lv+.5));
  vec3 tint=mix(uAmbTint,uSunTint,smoothstep(.12,.72,lit));
  if(m>=M_FUR&&m<=M_FUR+3){float g=max(tint.r,max(tint.g,tint.b))*.62+dot(tint,vec3(.15));tint=mix(tint,vec3(1.02,1.,.97)*g,.6);pl*=.32;} // 白毛不跟著環境色變藍變紫，只帶一點
  vec3 c=base*tint+base*pl*1.5+base*uFlash*vec3(.75,.85,1.)*(.55-.45*N.y);
  return c;}
`;

/* 場景物件（實例化，像素級彎曲與葉片顫動）
   i5 = 橫向倍率、透視收斂、外傾、縱向倍率：立面用完整的單應轉換，小植物只用倍率 */
const VS_SPRITE = `
layout(location=0) in vec2 aQ;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;layout(location=4) in vec4 i3;layout(location=5) in vec4 i4;layout(location=6) in vec4 i5;
uniform vec2 uRTs;${GLSL_CAM}
out vec2 vP;flat out vec4 vR,vA,vM,vE;flat out int vF;flat out vec2 vG;
void main(){
  int f=int(i0.w);float fl=float(f&1);
  float m=abs(i2.z)+abs(i2.w)+i3.x*1.5+2.;
  float fy=float((f>>6)&1);
  vec2 lo=vec2(mix(-i2.x,i2.x-i1.z,fl),mix(-i2.y,i2.y-i1.w,fy))-m,hi=lo+i1.zw+2.*m;
  vec2 p=mix(lo,hi,aQ);
  vP=p;vR=i1;vA=i2;vM=i3;vE=i4;vF=f;vG=toGround(i4.xy,0.).xy;
  float q=-p.y,w=1.+i5.y*q;vec2 d=i0.xy-uCam.xy,s=uCam.xy*w+d*(1.+i5.z*q)+vec2(p.x*i5.x,-q*i5.w);
  gl_Position=vec4(s/uRTs*2.-w,(1.-2.*clamp(i0.z,0.,1.))*w,w);
}`;
const GLSL_BEND = `
vec2 unbend(vec2 p,out float bendK){
  int mode=(vF>>1)&3;vec2 d=vec2(0.);bendK=0.;
  if(mode==1){float H=max(vA.y,1.),h=clamp(-p.y/H,0.,1.2);d.x=vA.z*pow(h,1.7);d.y=min(6.,vA.z*vA.z/(2.4*H))*h*h+((vF&2048)!=0?0.:vA.w*h);bendK=h;}
  else if(mode==2){float q=clamp(abs(p.x)/vR.z,0.,1.2);d.y=vA.w*pow(q,1.5);d.x=vA.z*q*q;bendK=q;}
  else if(mode==3){float H=max(vR.w-vA.y,1.),h=clamp(p.y/H,0.,1.2);d.x=vA.z*pow(h,1.35);d.y=vA.w*h;bendK=h;}
  if(vM.x>.02){vec2 n=texture(uNoise,(p*2.+vec2(vM.y*37.,vM.y*91.)+uFlutT*vec2(13.,9.))/256.).rg*2.-1.;d+=n*vM.x*1.7;}
  return p-floor(d+.5);}
ivec2 texel(vec2 s){float x=((vF&1)==1)?vA.x-1.-s.x:vA.x+s.x;float y=((vF&64)==64)?vA.y-1.-s.y:vA.y+s.y;
  if(x<0.||y<0.||x>=vR.z||y>=vR.w)return ivec2(-1);return ivec2(vR.xy+vec2(x,y));}
`;
const FS_SPRITE = `
in vec2 vP;flat in vec4 vR,vA,vM,vE;flat in int vF;flat in vec2 vG;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform sampler2D uA,uB,uShadow;uniform vec2 uFlutT,uShO;uniform float uShadowI,uFk; // uFk：這一層的格子比大格子密幾倍
${GLSL_COMMON}${GLSL_LIGHT}${GLSL_BEND}
void main(){
  float bk;vec2 p=floor(vP);
  if((vF&8)==8&&uSnow>.05){if(p.y>=0.)discard;p.y-=floor(uSnow*min(6.,vA.y*.5)+.5);} // 草沉進積雪，只露出葉尖
  vec2 s=unbend(p,bk),pd=p;ivec2 tc;vec4 A;float cu=0.;bool inner=false;
  if((vF&2048)!=0){ // 樹幹：把像素換算成圓柱上的角度，再依鏡頭方位 al 取出對應的樹皮
    float sg=(vF&1)==1?-1.:1.,al=vA.w*sg,X=sg<0.?vA.x-1.-s.x:vA.x+s.x,Y=vA.y+s.y;if(X<0.||Y<0.||X>=vR.z||Y>=vR.w)discard;
    ivec2 o=ivec2(vR.xy+vec2(vR.z,Y));vec4 d=texelFetch(uA,o,0)*255.;float c=d.x+d.y/255.,r=d.z+d.w/255.,u=(X+.5-c)/r,e=(abs(u)-1.)*r,th=asin(clamp(u,-1.,1.))+al;
    tc=o+ivec2(1+int(floor(texelFetch(uB,o,0).r*255.+.5+th*r)),0);A=texelFetch(uA,tc,0);int mm=int(A.r*255.+.5);
    bool hit=A.a>.5&&(e<=0.||e<1.+1.6*hash(vec2(tc))&&(mm==${M.ivy}||mm==${M.leafA}));
    if(hit){cu=clamp(u,-.999,.999);pd.x=sg*th*r;
      if(mm==${M.dark}){ivec2 q=tc+ivec2(int(floor(6.*cu/sqrt(1.-cu*cu)+.5)),0);if(abs(q.x-tc.x)<14&&int(texelFetch(uA,q,0).r*255.+.5)!=${M.dark})inner=true;}} // 樹洞的厚度：斜看時露出內壁
    else{float q=(X+.5-c)/cos(al);tc=ivec2(vR.xy+vec2(floor(c+q),Y-floor(q*sin(al)*.2+.5)));if(c+q<0.||c+q>=vR.z||tc.y<int(vR.y)||tc.y>=int(vR.y+vR.w))discard;A=texelFetch(uA,tc,0);if(A.a<.5)discard;}
  }else{tc=texel(s);if(tc.x<0)discard;A=texelFetch(uA,tc,0);if(A.a<.5)discard;}
  if(vE.w<1.&&bayer(ivec2(gl_FragCoord.xy))>vE.w)discard;
  vec4 B=texelFetch(uB,tc,0);
  int m=int(A.r*255.+.5);
  vec3 N;N.xy=B.rg*2.-1.;float ao=A.g*1.25,id=B.a;
  if(cu!=0.){N.x=cu*.88+N.x*(1.-abs(cu)*.7);N.xy*=min(1.,.97/max(length(N.xy),.01));ao*=1.-pow(abs(cu),5.)*.35;}
  if(inner){m=${M.bark};ao=.50+.16*hash(vec2(tc.x,tc.y>>1));N.xy=vec2(-cu*.6,.1);}
  if((vF&1)==1)N.x=-N.x;
  vec2 fc=gl_FragCoord.xy/uFk;
  // 積雪：從最朝上的像素開始逐漸覆蓋；從上方看下去，看得到的雪更多
  float sn=A.b+uTop*.26*smoothstep(.12,.5,A.b);bool snowy=false;
  if(uSnow>.003&&(vF&32)==0&&sn>1.02-uSnow*1.02+(id-.5)*.22*(1.-uSnow)){snowy=true;m=M_SNOW;N.xy=N.xy*.55+vec2(0.,-.35);ao=max(ao,.72);B.b*=.3;
    if(((vF>>1)&3)==0){float e=step(texelFetch(uA,tc-ivec2(0,1),0).a,.5);e=max(e,.75*max(step(texelFetch(uA,tc-ivec2(1,0),0).a,.5),step(texelFetch(uA,tc+ivec2(1,0),0).a,.5)));ao*=1.-.46*e;}} // 積雪物件的外緣稍暗，在雪地裡才看得出輪廓
  N.z=sqrt(max(0.,1.-dot(N.xy,N.xy)));
  // 物件所受的投影以根部位置取樣，整株一起變暗
  float sh=1.;
  if((vF&264)!=0){vec2 q=(vE.xy-uShO)/uRTs;sh=1.-texture(uShadow,q).r*uShadowI;}
  float sv=sh*cloudShadow(vG)*(((vF&16)==16)?1.:dapple(vG*vec2(.60,.50)+pd));
  float lit;vec3 c;vec2 luv=fc/uRTs;
  if(m==M_FALL){ // 瀑布：往下流動的水紋，邊緣較透、水落處起白沫
    float yy=-s.y,e=abs(s.x+.5)/11.;
    float n=texture(uNoise,vec2(s.x*17.,s.y*2.1-uTime*96.)/256.).r*.6+texture(uNoise,vec2(s.x*33.+60.,s.y*4.6-uTime*150.)/256.).g*.4;
    float lv=mix(.6,6.6,smoothstep(.24,.74,n))-e*1.4+smoothstep(9.,0.,yy)*2.4+smoothstep(56.,61.,yy)*1.2;
    if(n<.34-.2*(1.-e)&&yy>4.)discard;
    lit=.5;c=rampC(M_FALL,floor(clamp(lv,0.,7.)+.5))*(uAmbTint*uAmbI*1.25+uSunTint*uSunI*.62*sv+texture(uLight,luv).rgb*.6+uFlash*.6);
  }else c=shade(m,N,ao,B.b,sv,vM.z+(snowy?.6:0.),vec2(tc),luv,lit);
  float em=0.;
  if(m==M_GLOW||m==M_GOLD){float k=uGlowMat*(m==M_GLOW?1.:.8);vec3 g=rampC(m,floor(clamp(m==M_GLOW?1.2+ao*2.5-N.y*1.5-N.x*.7+(id-.5)*.6:3.+ao*3.,0.,m==M_GLOW?5.:7.)+.5));c=mix(c,g,k);em=k;}
  c=lampGlow(m,c,ao,em);
  if(uWet>.01&&!snowy){float sp=smoothstep(.86,.99,dot(N,normalize(uL+vec3(0.,-.25,1.))))*step(.87,hash(vec2(tc)));c=c*mix(vec3(1.),vec3(.76,.82,.86),uWet*.75)+sp*uWet*(uSunTint*uSunI*.35+uAmbTint*.22);}
  if((vF&128)!=0){o0=vec4(c,1.);o1=vec4((vF&512)!=0?1.:0.,vE.z,0.,1.);return;} // 倒影與水下的魚：交給水面著色器扭曲後再混入
  c=applyFog(c,fc,vM.w,vE.z,vE.y);
  o0=vec4(c,1.);o1=vec4(0.,em,0.,1.);
}`;

/* 小屋：真正的立體網格。投影公式與其他景物完全相同，深度由每個像素的 z 換算，所以能和草木、動物正確互相遮擋 */
const GLSL_MESH = `
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aO;layout(location=3) in vec3 aR;layout(location=4) in vec3 aD;layout(location=5) in vec4 aE;
uniform vec4 uPart[6],uTurn;uniform vec2 uPivot;
vec3 spin(vec3 v,vec4 q){return vec3(v.x*q.z-v.z*q.w,v.y,v.x*q.w+v.z*q.z);}
vec3 part(inout vec3 r,inout vec3 d){int k=int(aE.x+.5);vec3 p=aP;if(k==0)return p;vec4 q=uPart[k];
  if(q.w>2.){p.x+=q.z*(k==4?q.y-p.y:p.y-q.y);return p;}
  vec3 o=vec3(q.x,0.,q.y);r=spin(r,q);d=spin(d,q);return spin(p-o,q)+o;}
/* 整棟繞著 uPivot 轉，再放到森林裡的位置：uTurn = 世界的 x、z 與轉角的 cos、sin */
vec3 place(inout vec3 r,inout vec3 d){vec3 p=part(r,d)-vec3(uPivot.x,0.,uPivot.y);r=spin(r,uTurn);d=spin(d,uTurn);return spin(p,uTurn)+vec3(uTurn.x,0.,uTurn.y);}
`;
const VS_MESH = `${GLSL_MESH}uniform vec2 uRTs;${GLSL_CAM}
out vec3 vW;out vec2 vT;flat out vec4 vO;flat out vec3 vR,vD;out vec4 vE;
void main(){vec3 r=aR,d=aD,p=place(r,d);float w=(uCam2.w-p.z*uCam.w-p.y*uCam.z)/uCam3.x,lean=1.-uCam3.y*p.y*${SIN0.toFixed(8)}/(${DIST}.-p.z*${COS0.toFixed(8)});
  vec2 s=uCam.xy*w+vec2((p.x-uCam2.x)*lean,p.z*uCam.z-p.y*uCam.w-uCam2.y);gl_Position=vec4(s/uRTs*2.-w,0.,w);vW=p;vT=aT;vO=aO;vR=r;vD=d;vE=aE;}`;
const FS_MESH = `
in vec3 vW;in vec2 vT;flat in vec4 vO;flat in vec3 vR,vD;in vec4 vE;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform sampler2D uA,uB,uShadow;uniform vec4 uBandZ,uKf;uniform vec2 uTz;uniform float uShadowI;uniform vec2 uShO;
${GLSL_COMMON}${GLSL_LIGHT}
void main(){
  if(vW.z<uTz.x||vW.z>=uTz.y)discard;
  ivec2 tc=ivec2(vO.xy+mod(floor(vT),vO.zw));vec4 A=texelFetch(uA,tc,0);if(A.a<.5)discard;vec4 B=texelFetch(uB,tc,0);
  int m=int(A.r*255.+.5);float ao=A.g*1.25*vE.w,id=B.a;vec2 t=B.rg*2.-1.;
  vec3 n=normalize(cross(vD,vR));float sd=dot(n,vec3(0.,uCam.z,uCam.w))<-.02?-1.:1.;n*=sd;
  vec3 W=normalize(normalize(vR)*t.x+normalize(vD)*t.y+n*sqrt(max(0.,1.-dot(t,t)))),N=vec3(W.x,-W.y,W.z);
  float sn=A.b*vE.z;sn=mix(max(0.,sn-.60)*.9,sn,smoothstep(.12,.42,n.y));bool snowy=false; // 只有朝上的面會積雪，圓木牆只在每根的上緣留一線
  if(uSnow>.003&&sn>1.02-uSnow*1.02+(id-.5)*.22*(1.-uSnow)){snowy=true;m=M_SNOW;N=normalize(mix(N,vec3(n.x,-n.y,n.z),.6)+vec3(0.,-.35,0.));ao=mix(max(ao,.78),1.,.3);}
  if(vE.z>4.&&uSnow>.003&&texture(uNoise,vec2(vW.x*.019,vW.y*.043+vW.z*.031)).b*.8+.3<uSnow){snowy=true;m=M_SNOW;ao=.6;} // 瓦片下緣的積雪，留幾段露出深色
  // 樹冠的影子：沿著陽光找到地面上對應的位置
  vec2 g=vec2(vW.x+vW.y*uKf.x,vW.z+vW.y*uKf.y);float w=(uCam2.w-g.y*uCam.w)/uCam3.x;vec2 q=((uCam.xy-uShO)*w+vec2(g.x-uCam2.x,g.y*uCam.z-uCam2.y))/(w*uRTs);
  float sh=1.;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)sh=1.-texture(uShadow,q).b*uShadowI;
  float sv=sh*cloudShadow(vW.xz)*dapple(vec2(vW.x*1.05,vW.z*.7-vW.y));
  float lit;vec2 fc=gl_FragCoord.xy;vec3 c=shade(m,N,ao,0.,sv,vE.y-(snowy?.35:0.),vec2(tc),fc/uRTs,lit);
  float em=0.;c=lampGlow(m,c,ao,em);if(snowy)c*=vec3(.92,.91,.94);
  if(uWet>.01&&!snowy){float sp=smoothstep(.80,.98,dot(N,normalize(uL+vec3(0.,-.25,1.))))*step(.80,hash(vec2(tc)))*step(.2,n.y);c=c*mix(vec3(1.),vec3(.74,.80,.85),uWet*.8*step(.5,1.-em))+sp*uWet*(uSunTint*uSunI*.35+uAmbTint*.24);}
  c=applyFog(c,fc,uKf.z,uKf.w,uBandZ.z);
  gl_FragDepth=1.-clamp(.1+.8*(vW.z-uBandZ.x)/uBandZ.y,.002,.985);o0=vec4(c,1.);o1=vec4(0.,em,0.,1.);
}`;
const VS_MSHADOW = `${GLSL_MESH}uniform vec2 uRTs,uK;${GLSL_CAM}
void main(){vec3 r=aR,d=aD,p=place(r,d);vec2 g=vec2(p.x+p.y*uK.x,p.z+p.y*uK.y);float w=(uCam2.w-g.y*uCam.w)/uCam3.x;vec2 s=uCam.xy*w+vec2(g.x-uCam2.x,g.y*uCam.z-uCam2.y);gl_Position=vec4(s/uRTs*2.-w,0.,w);}`;
const FS_MSHADOW = `out vec4 o;void main(){o=vec4(1.);}`;

/* 針葉樹：頂點以「平視時的像素」為單位，先隨風擺動，再換算成世界座標，用同一套投影。
   uTr = 樹的 x、z、一像素有多寬；uTs = 平視投影的係數與樹高；uTa = 繞直軸轉的角度；uTw = 風、樹梢的位移、葉片顫動、積雪 */
const GLSL_TREE = `
layout(location=0) in vec3 aP;layout(location=1) in vec2 aT;layout(location=2) in vec4 aO;layout(location=3) in vec3 aR;layout(location=4) in vec3 aD;layout(location=5) in vec4 aE;
uniform vec4 uTr,uTs,uTw;uniform vec2 uTa,uRTs;uniform float uTime;
vec3 turn(vec3 v){return vec3(v.x*uTa.x-v.z*uTa.y,v.y,v.x*uTa.y+v.z*uTa.x);}
vec3 stand(vec3 p){float w=uTw.x,f=aE.x*6.2832,k=length(p.xz)*aE.z/uTs.z;
  p.y+=k*(15.*w*sin(uTime*2.3+f)-14.*uTw.w);p.x+=uTw.y*pow(clamp(p.y/uTs.z,0.,1.2),1.7)+k*w*(17.+11.*sin(uTime*1.7+f*1.7));p.z+=k*w*9.*sin(uTime*1.3+f);
  float y=max(p.y,-4.);return vec3(uTr.x+p.x*uTr.z,y*uTs.x/(uTs.y+${SIN0.toFixed(8)}*y),uTr.y+p.z*uTr.z);}
`;
const VS_TREE = `${GLSL_TREE}${GLSL_CAM}
out vec3 vW,vR,vD,vC;out vec2 vT;flat out vec4 vO;out vec4 vE;
void main(){vec3 q=turn(aP),p=stand(q);float w=(uCam2.w-p.z*uCam.w-p.y*uCam.z)/uCam3.x,lean=1.-uCam3.y*p.y*${SIN0.toFixed(8)}/(${DIST}.-p.z*${COS0.toFixed(8)});
  vec2 s=uCam.xy*w+vec2((p.x-uCam2.x)*lean,p.z*uCam.z-p.y*uCam.w-uCam2.y);gl_Position=vec4(s/uRTs*2.-w,0.,w);
  vW=p;vT=aT;vO=aO;vE=aE;vR=turn(aR);vD=turn(aD);vC=vec3(q.x,length(q.xz)*.75+1.,q.z);}`;
const FS_TREE = `
in vec3 vW,vR,vD,vC;in vec2 vT;flat in vec4 vO;in vec4 vE;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform sampler2D uA,uB;uniform vec4 uBandZ,uKf,uTw;uniform vec2 uFlutT,uTz;
${GLSL_COMMON}${GLSL_LIGHT}
void main(){
  if(vW.z<uTz.x||vW.z>=uTz.y)discard;
  vec2 t=floor(vT);if(uTw.z>.02&&vE.z>.5){vec2 j=texture(uNoise,(t*2.+vE.x*vec2(333.,819.)+uFlutT*vec2(13.,9.))/256.).rg*2.-1.;t-=floor(j*uTw.z*1.7+.5);}
  ivec2 tc=ivec2(vO.xy+mod(t,vO.zw));vec4 A=texelFetch(uA,tc,0);if(A.a<.5)discard;vec4 B=texelFetch(uB,tc,0);
  int m=int(A.r*255.+.5);float ao=A.g*1.25*vE.w,id=B.a,ed=abs(vT.y/vO.w*2.-1.)*step(.5,vE.z);vec2 q=B.rg*2.-1.;
  vec3 n=normalize(cross(vD,vR)),eye=vec3(uCam2.x,uCam2.w*uCam.z-uCam2.y*uCam.w,uCam2.w*uCam.w+uCam2.y*uCam.z)-vW;
  vec3 rd=normalize(vC),o=rd;if(dot(n,eye)<0.){n=-n;o.z=abs(o.z);ao=ao*.6+.2;} // 從底下看到的枝條背面
  ao=mix(sqrt(ao),ao,.25+.75*uTop); // 平視時光從側面照進枝條之間，內側沒那麼暗
  vec3 W=normalize(mix(n,o,.5)+(normalize(vR)*q.x+normalize(vD)*q.y)*.6),N=vec3(W.x,-W.y,W.z);
  // 雪沿著一根根小枝鋪開：露在外面的梢部積得厚，被上一層遮住的內側和小枝之間仍是暗綠色
  float tw=A.g*1.25,out1=smoothstep(.32,.74,vE.w+(id-.5)*.2),cov=vE.z*smoothstep(.08,.45,n.y)*out1*mix(.3,1.,smoothstep(.62,.88,tw))*(1.-.75*smoothstep(.5,1.,ed-(id-.5)*.3)),sn=cov*1.5-.5;bool snowy=false;
  if(uSnow>.003&&sn>1.-uSnow*1.02+(id-.5)*.22*(1.-uSnow)){snowy=true;m=M_SNOW;N=normalize(N*vec3(1.,.7,1.)+vec3(0.,-.2,0.));ao=mix(.42,1.,out1)*mix(.74,1.04,smoothstep(.6,1.05,tw));B.b*=.3;}
  float sv=cloudShadow(vW.xz)*mix(1.,dapple(vec2(vW.x*.8,vW.z*.6-vW.y*.8)),.35);
  sv*=mix(1.,smoothstep(-.5,.45,rd.x*uL.x+rd.z*uL.z-.1*uL.y),.66*vE.z)*(1.-.22*uTop*vE.z); // 樹自己擋住陽光，背光的那一面比較暗
  float lit;vec2 fc=gl_FragCoord.xy;vec3 c=shade(m,N,ao,B.b,sv,snowy?vE.y*.4+.1:vE.y-(.35+.55*smoothstep(.9,.4,vE.w))*uTop*vE.z,vec2(tc),fc/uRTs,lit);
  if(uWet>.01&&!snowy){float sp=smoothstep(.86,.99,dot(N,normalize(uL+vec3(0.,-.25,1.))))*step(.87,hash(vec2(tc)));c=c*mix(vec3(1.),vec3(.76,.82,.86),uWet*.75)+sp*uWet*(uSunTint*uSunI*.35+uAmbTint*.22);}
  c=applyFog(c,fc,uKf.z,uKf.w,uBandZ.z);
  float d=(vW.z-uBandZ.x)/uBandZ.y;d=d<0.?.1*exp(d*3.):d>1.?1.-.1*exp(3.-d*3.):.1+.8*d; // 超出這一帶的前後枝條壓縮在兩端，仍保持先後
  gl_FragDepth=1.-clamp(d,.002,.985);o0=vec4(c,1.);o1=vec4(0.,0.,0.,1.);
}`;
const VS_TSHADOW = `${GLSL_TREE}uniform vec2 uK;${GLSL_CAM}out vec2 vT;flat out vec4 vO;
void main(){vec3 p=stand(turn(aP));vec2 g=p.xz+p.y*uK;float w=(uCam2.w-g.y*uCam.w)/uCam3.x;vec2 s=uCam.xy*w+vec2(g.x-uCam2.x,g.y*uCam.z-uCam2.y);gl_Position=vec4(s/uRTs*2.-w,0.,w);vT=aT;vO=aO;}`;
const FS_TSHADOW = `in vec2 vT;flat in vec4 vO;uniform sampler2D uA;out vec4 o;void main(){if(texelFetch(uA,ivec2(vO.xy+mod(floor(vT),vO.zw)),0).a<.5)discard;o=vec4(1.);}`;

/* 地面：每個螢幕像素反推回地面座標，再對齊到「平視時的像素格」。
   平視時一格剛好一個像素；鏡頭升高後，格子沿深度方向再細分，所以俯視也保持細緻 */
const FS_GROUND = `
out vec4 o;
#ifdef MIX
${GLSL_SEA}uniform vec4 uEdge;
#endif
uniform sampler2D uShadow,uMap,uPondE;uniform vec4 uMapR,uPondR;uniform float uShadowI,uPuddle,uRain,uScale,uO,uFogD,uMist,uPad;uniform vec2 uShO;
${GLSL_COMMON}${GLSL_LIGHT}${GLSL_RAIN}
const float S0=${SIN0.toFixed(8)},C0=${COS0.toFixed(8)};
const int GA=${M.grassA},GB=${M.grassB},LC=${M.leafC},DI=${M.dirt},ST=${M.stone},LO=${M.leafOrange},LG=${M.leafGold},WH=${M.white},YE=${M.yellow},PK=${M.pink},VI=${M.violet},DR=${M.grassDry};
void main(){
  vec2 a=gl_FragCoord.xy/uScale-uO;float D=${DIST}.;if(a.y-uCam.y+uCam3.x*uCam.z/uCam.w<.7||uCam3.z<1.)discard;
  vec3 g=toGround(a,0.);float x=g.x,z=g.y,p=g.z;if(p<=.004||z>D*.92)discard;
  float pE=D/(D-z*C0),V=z*S0*pE,by=bayer(ivec2(floor(a)));
  float lv=clamp(floor(log2(max(.4,uCam3.z*uCam.w/uCam3.x/S0*p*p/(pE*pE)))+.5+(by-.5)*.45),0.,4.),q=exp2(lv);
  float iv=floor(V*q+1e-3),vc=(iv+.5)/q,k=1.+vc/${(DIST * SIN0 / COS0).toFixed(4)},ix=floor(x*k),xq=(ix+.5)/k,zq=vc*D/(D*S0+vc*C0);
  vec2 cell=vec2(ix,iv+lv*317.),w=vec2(xq,zq);
  vec4 mp=texture(uMap,(w-uMapR.xy)/uMapR.zw);
  float n2=texture(uNoise,w*vec2(3.1,2.3)/256.).b,n3=texture(uNoise,w*vec2(.9,.7)/256.+.37).b,h0=hash(cell);
  float far=smoothstep(-500.,-820.,zq),top=smoothstep(.0,.5,uTop);
  #ifdef MIX
  // 草地往海邊一塊塊散掉，露出底下的沙；近處照地上的位置，遠處照畫面上的位置
  if(seaP(a)>p*1.03+1.8/uCam3.z)discard;
  float ef=smoothstep(-340.,-620.,zq),e0=mix(uEdge.x-min(zq,0.)*.34,uCam2.x+uEdge.z/p,ef),e1=mix(uEdge.y+min(zq,0.)*.2,uCam2.x+uEdge.w/p,ef);
  float gn=texture(uNoise,w*vec2(.62,.86)/256.+.21).b*.70+texture(uNoise,w*vec2(2.7,3.7)/256.+.6).b*.24+(h0-.5)*.12-smoothstep(.3,.6,mp.r)*.16,mar=gn-mix(-.12,1.02,clamp((w.x-e0)/(e1-e0),0.,1.));
  if(mar<0.){vec2 q=texelFetch(uShadow,ivec2(floor(a+uPad+uShO)),0).rg;o=vec4(0.,0.,0.,clamp(q.r*uShadowI*.40*(1.-smoothstep(-140.,60.,zq))+q.g*.36,0.,.6));o.a=1.-(1.-o.a)*(1.-floor(exp(mar*11.)*5.+by*.9)/5.*.42);if(o.a<.01)discard;return;} // 緊貼草皮的沙混著泥土，顏色深一點，往外才慢慢變亮
  #endif
  int m=mp.b+(n3-.5)*.34>.55?GB:GA;float s=.64+floor(n2*5.)/5.*.34,nx=(n2-.5)*.5,ny=-.66,tr=.2;
  if(h0>.93)s+=.12;else if(h0<.06)s-=.14;
  if(far>by){m=LC;s=.5+n2*.4;}
  s*=1.-mp.g*.26;
  #ifdef MIX
  if(mar<.16&&h0>mar*5.-.1){m=DR;s=.62+n2*.36;}if(mar<.03)s*=.74; // 邊緣是曬乾的草，最外圈壓一道暗邊，看得出草皮有厚度
  #endif
  // 小徑與裸土
  float dd=mp.r+(n2-.5)*.42+(h0-.5)*.14;bool dirt=dd>.5;
  if(dirt){m=DI;s=.76+n2*.26+(h0>.94?.18:0.)-(h0<.07?.16:0.);tr=0.;ny=-.55;if(dd<.57)s*=.76;}
  // 池岸
  float e=-1.;vec2 pu=(w-uPondR.xy)/uPondR.zw;if(pu.x>0.&&pu.y>0.&&pu.x<1.&&pu.y<1.)e=texture(uPondE,pu).r;
  if(e>-.13){float kk=clamp(-e/.13,0.,1.);if(kk<.5+(h0-.5)*.3+(n2-.5)*.7){dirt=true;m=DI;s=mix(.5,.9,kk)+(n2-.5)*.2;ny=-.5;tr=0.;if(h0>.9)m=ST;}else s*=.94;}
  // 草紋：從根部往上長 1–3 格
  float dens=(dirt?.010:.040)*(1.+top*.5);bool hit=false;
  for(int j=0;j<3;j++){float v=iv+float(j),kj=1.+(v+.5)/q/${(DIST * SIN0 / COS0).toFixed(4)},r=hash(vec2(floor(x*kj),v+lv*317.)+5.);
    if(r<dens){float r2=r/dens;if(float(j)<1.+floor(r2*3.)){m=far>by?LC:fract(r2*7.)<.38?GB:GA;s=.78+float(j)*.13;ny=-.7;tr=.4;hit=true;break;}}}
  if(!hit){if(hash(cell+vec2(-1.,0.)+5.)<dens)s*=.8;if(hash(cell+vec2(0.,-1.)+5.)<dens)s*=.76;
    // 小石子、落葉、野花
    vec2 c2=floor(cell/2.),f2=cell-c2*2.;float r=hash(c2+91.);
    if(r<(dirt?.022:.0035)){m=ST;s=f2.y<.5?(f2.x<.5?.94:.8):(f2.x<.5?.62:.5);nx=f2.x<.5?-.3:.3;ny=f2.y<.5?-.6:.2;tr=0.;}
    else if(far<by&&e<-.02){float lf=.0032+mp.g*.055,r3=hash(vec2(floor((ix+iv)/2.),iv+lv*317.)+33.);
      if(r3<lf){m=fract(r3/lf*5.)<.45?LO:LG;s=.78+fract(r3/lf*13.)*.2;ny=-.7;tr=.5;}
      else if(!dirt&&h0<mp.a*.034*(.35+top)){float t=fract(h0*911.);m=t<.45?WH:t<.75?YE:t<.9?PK:VI;s=1.02;ny=-.6;tr=.5;}}}
  bool snowy=false;vec3 N=vec3(nx,ny,0.);float ao=s;
  float sn=texture(uNoise,w*vec2(1.7,1.2)/256.+.13).b*.8+.16;sn=min(sn,mix(.12,1.,clamp(-e/.13,0.,1.)));
  if(uSnow>.003&&sn>1.02-uSnow*1.05){snowy=true;m=M_SNOW;vec2 kk=vec2(.9,.62)/256.;float n=texture(uNoise,w*kk).b,a1=texture(uNoise,(w+vec2(4.,0.))*kk).b,a2=texture(uNoise,(w+vec2(0.,7.))*kk).b;N.xy=clamp(vec2((n-a1)*9.,-.34+(n-a2)*8.),-.85,.85);ao=.70+(n-.5)*.62-(dirt?.05:0.)-(h0<.05?.05:0.);tr=0.;}
  N.z=sqrt(max(0.,1.-dot(N.xy,N.xy)));
  vec2 sh=texelFetch(uShadow,ivec2(floor(a+uPad+uShO)),0).rg,luv=(a+uPad)/uRTs;
  float sv=(1.-sh.r*uShadowI)*cloudShadow(w)*dapple(w*vec2(.60,.50));
  float lit;vec3 c=shade(m,N,ao*(1.-sh.g*(snowy?.5:.42)),tr,sv,snowy?.1-sh.g*1.9:0.,cell,luv,lit); // 雪地上的影子與腳印偏藍、較深
  // 積水：雨越久水窪越大。外緣是一圈濕土，水面平滑地映著天色與雲，雨點打出一個個小水環
  float pd=0.;
  if(uPuddle>.01&&!snowy){
    float n=nw(w*vec2(.74,.90)+(n2-.5)*8.+49.)+smoothstep(.12,.62,mp.r)*.13,d=(n-.735+uPuddle*.148)/.05-smoothstep(-.17,-.05,e)*4.;
    if(d>-.5){if(d<0.)c*=mix(1.,.66,smoothstep(-.5,-.06,d));else{
      // 從上往下看，水面大半映著暗暗的樹冠，雲隙處才亮；視線越平，天光映得越滿
      float rp=texture(uNoise,(w*vec2(1.7,2.3)+vec2(uTime*9.,uTime*6.))/256.).r-.5,cl=nz((w*vec2(.62,.86)+vec2(uTime*1.6,0.)+rp*5.)/256.),gap=smoothstep(.44,.60,cl)*mix(.9,.50,top)+mix(.34,.10,top);
      vec3 sk=mix(uFogCol,uGlowCol,.28),r=mix(c*vec3(.40,.50,.54)+sk*.07,sk*(.76+rp*.14),clamp(gap,0.,1.));
      if(uRain>.02){vec2 rg=floor(w/11.);float h1=hash(rg+3.),T=uTime*(1.2+h1*.8)+h1*9.,ti=mod(floor(T),97.),tf=fract(T);vec2 rc=(rg+.42+.16*vec2(hash(rg+ti*1.7),hash(rg+ti*2.3+50.)))*11.;if(hash(rg+ti*3.1+9.)<uRain*.9&&abs(length(w-rc)-tf*4.7)<.55)r+=sk*(1.-tf)*.26;}
      if(d<.12)r=mix(r,sk*.62,.35); // 水面貼著岸邊的一線反光
      pd=1.;c=floor((mix(c*.62,r,clamp(.4+d*1.4,0.,1.))+uFlash*vec3(.16,.19,.25))*30.+by*.9)/30.;}}}
  c*=mix(vec3(1.),vec3(.76,.82,.88),uWet*.6*(1.-pd)*(snowy?0.:1.));
  // 俯視時整片地面都看得到雨點落下，樹蔭下較少；雨幕掃過的地方濺起一層薄薄的水霧
  if(uRain>.02&&top>.01&&!snowy){float sw=sheet(w),rt=uRain*(.18+.82*sw)*(1.-min(1.,mp.g*1.5)*.75);vec2 sp=spat(w,5.4,rt,2.,.5);
    vec3 sk=mix(uFogCol,uGlowCol,.35)+uFlash*.3;c+=sk*top*(sp.x*.52+sp.y*(dirt||pd>0.?.30:.13)+sw*uRain*.045);}
  float df=max(0.,1./p-1.),fog=1.-exp(-uFogD*df*${FOGK}-smoothstep(1.,.7,p)*max(0.,uFogD-1.6)*.1);
  c=applyFog(c,a,clamp(fog,0.,.95),uMist*.62*clamp(1.15-.75*p,0.,1.)*smoothstep(1.04,.6,p),-999.);
  o=vec4(c,1.);
}`;

/* 水面：取樣背後景物的倒影，用波動模擬扭曲；俯視時改看水色、池底、光網與游魚 */
const FS_WATER = `
out vec4 o0;
uniform sampler2D uSelf,uAux,uBack,uWave,uPondE,uShadow;
uniform vec4 uPondR;uniform vec2 uWTx,uShO;uniform float uShoreY,uIce,uHw,uTilt,uShadowI,uHz,uFallX;
uniform vec3 uDeep,uShallow;uniform float uRain;
${GLSL_COMMON}${GLSL_LIGHT}${GLSL_RAIN}
void main(){
  ivec2 fi=ivec2(gl_FragCoord.xy);vec2 fc=gl_FragCoord.xy;
  vec2 u0=(toGround(fc,0.).xy-uPondR.xy)/uPondR.zw;if(u0.x<0.||u0.y<0.||u0.x>1.||u0.y>1.||texture(uPondE,u0).r<=0.)discard;
  vec2 w=toGround(fc,uHw).xy,q=(w-uPondR.xy)/uPondR.zw;float edge=texture(uPondE,q).r;
  float T=smoothstep(.04,.42,uTilt),T2=smoothstep(.15,.85,uTilt);
  vec2 sh=texture(uShadow,(fc-uShO)/uRTs).rg;vec3 light=uAmbTint*uAmbI*1.5+uSunTint*uSunI*.6*(1.-sh.r*uShadowI);
  if(edge<=0.){float n=texture(uNoise,vec2(w.x*3.,fc.y*9.)/256.).r,e0=texture(uPondE,u0).r,wf=e0/max(1e-4,e0-edge); // 池岸的側面：上緣垂著草，下緣是濕土
    bool gr0=wf<.34+(texture(uNoise,vec2(w.x*7.,3.)/256.).g-.5)*1.1;vec3 wc=gr0?rampC(${M.grassA},2.1+n*2.6):rampC(${M.dirt},1.7+n*2.3);o0=vec4(floor(wc*light*26.+bayer(fi)*.9)/26.,1.);return;}
  vec2 px=uWTx;float hL=texture(uWave,q-vec2(px.x,0.)).r,hR=texture(uWave,q+vec2(px.x,0.)).r,hU=texture(uWave,q-vec2(0.,px.y)).r,hD=texture(uWave,q+vec2(0.,px.y)).r;
  vec2 gr=vec2(hR-hL,(hD-hU)*mix(1.6,1.,T))*2.;gr/=1.+length(gr)*3.4; // 壓縮陡坡，大雨時水面也不會變成硬邊條紋
  float row=floor(fc.y-uCam.y);
  float rip=mix((texture(uNoise,vec2(w.x*.9+uTime*7.,row*13.-uTime*3.)/256.).r-.5)*2.,(texture(uNoise,(w*vec2(1.5,1.9)+vec2(uTime*6.,uTime*4.))/256.).r-.5)*2.,T);
  float cover=smoothstep(.30,.26,edge*.55+nw(w*vec2(1.3,1.2)+105.)*.45-uIce*.62+.24)*step(.02,uIce);
  float still=1.-cover;
  vec2 disp=vec2(rip*1.7+gr.x*17.,rip*T*1.1+gr.y*11.)*still;
  float dy=fc.y-uShoreY;
  // 倒影：遠方的樹與天空以地平線為鏡軸，岸邊的岩石與草以後岸為鏡軸；鏡頭壓低看不到天空時，改用雲與樹冠的大塊明暗
  float hy=uHz*2.-fc.y;vec2 sp=vec2(fc.x+disp.x,uShoreY-1.-dy*1.16+disp.y),sf=vec2(fc.x+disp.x*1.5,hy+disp.y*1.6);
  float kn=max(smoothstep(7.,2.,dy+rip*2.),smoothstep(60.,46.,abs(w.x-uFallX)+rip*4.)*smoothstep(66.,56.,dy*1.16));
  float cl=texture(uNoise,(w*vec2(.8,.7)+vec2(uTime*2.4,0.)+gr*60.)/256.).b;
  vec3 sky=mix(uFogCol,uGlowCol,.3)*mix(.72,1.12,smoothstep(.36,.66,cl));
  vec3 rF=mix(sky,texelFetch(uBack,clamp(ivec2(floor(sf)),ivec2(0),ivec2(uRTs)-1),0).rgb,smoothstep(2.,18.,hy)),rN=mix(sky,texelFetch(uBack,clamp(ivec2(floor(sp)),ivec2(0),ivec2(uRTs)-1),0).rgb,smoothstep(2.,18.,sp.y));
  vec3 refl=mix(mix(rF,rN,kn),sky,T);
  float fres=mix(mix(.86,.52,smoothstep(0.,34.,dy)),.24,T2);
  vec3 body=mix(uShallow,uDeep,smoothstep(.0,.55,edge))*(uAmbTint*uAmbI*1.5+uSunTint*uSunI*.45)*(1.-sh.r*uShadowI*.4);
  // 清澈處看得到池底：沙、卵石與水草
  if(T2>.01){vec2 b=floor(w/1.2)+floor(disp*.6),bc=floor(b/3.);float pb=hash(bc),bn=texture(uNoise,b*3.4/256.).b;
    vec3 bot=rampC(${M.dirt},2.3+bn*2.2);if(pb>.72&&length(b-bc*3.-1.)<1.5)bot=rampC(${M.stone},2.4+pb*2.+(b.y-bc.y*3.<1.?1.:0.));else if(texture(uNoise,b*1.1/256.+.4).b>.60)bot=rampC(M_MOSS,1.6+bn*2.);
    float vis=(1.-smoothstep(.02,.44,edge))*.62*T2;body=mix(body,bot*light*mix(vec3(1.),uShallow*1.7,.55),vis);
    // 陽光在池底織成的光網
    vec2 cw=(w+disp*1.6+(vec2(texture(uNoise,w*1.3/256.+uTime*.012).r,texture(uNoise,w*1.3/256.-uTime*.010).g)-.5)*9.)/13.;vec2 ci=floor(cw),cf=cw-ci;float f1=9.,f2=9.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),h=vec2(hash(ci+g),hash(ci+g+37.));h=.5+.38*sin(uTime*(.7+h.yx*.8)+h*6.283);float d=length(g+h-cf);if(d<f1){f2=f1;f1=d;}else f2=min(f2,d);}
    body+=(uSunTint*uSunI*.30+uAmbTint*uAmbI*.05)*T2*smoothstep(.16,.02,f2-f1)*(1.-smoothstep(.12,.62,edge))*(1.-sh.r*uShadowI);}
  ivec2 ri=ivec2(floor(fc+disp*vec2(.9,.5)));vec4 rs=texelFetch(uSelf,ri,0),ra=texelFetch(uAux,ri,0);
  if(rs.a>.5&&ra.r>.5){body=mix(body,rs.rgb*mix(vec3(1.),uShallow*1.8,.35),mix(.62,.86,T2)*ra.g);fres*=mix(.8,.62,T2);} // 水面下的錦鯉
  vec3 c=mix(body,refl*vec3(.86,.95,.98),fres);
  if(rs.a>.5&&ra.r<.5)c=mix(c,rs.rgb*vec3(.74,.88,.95),.62*ra.g);
  // 波紋高光與水面光斑
  float g0=gr.x*-.6+gr.y*-.9,hl=smoothstep(.035,.17,g0)*still;
  c+=hl*(mix(uFogCol,uGlowCol,.4)*.27+uSunTint*uSunI*.12);
  c*=1.-smoothstep(.03,.17,-g0)*.2*still;
  float sx=abs(fc.x-uSunPx.x);float gl1=texture(uNoise,vec2(w.x*2.4-uTime*10.,mix(row*29.,w.y*2.6,T)+uTime*21.)/256.).g;
  float spark=step(.86-exp(-sx*sx/5200.)*.11*(1.-T)+T*.075,gl1)*uSunI*still*(1.-sh.r*uShadowI);c+=spark*uSunTint*(.14+.5*exp(-sx*sx/2600.)*(1.-T)+.16*T);
  // 雨點：落下的亮點與一圈圈漣漪，貼著水面散開
  if(uRain>.02&&T>.01){float sw=sheet(w),rt=uRain*(.2+.8*sw)*still;vec2 a1=spat(w,11.,rt*.95,4.4,.55),a2=spat(w+vec2(37.,71.),15.,rt*.85,6.4,.6),a3=spat(w+vec2(13.,29.),7.,rt*.7,2.4,.5);
    vec3 sk=mix(uFogCol,uGlowCol,.4)+uFlash*.3;c+=sk*T*((a1.y+a2.y)*.42+a3.y*.26+max(a1.x,max(a2.x,a3.x))*.34+sw*uRain*.04);}
  // 岸邊的亮線
  float shore=step(edge,.03+.014*sin(uTime*1.4+w.x*.15+w.y*.11));c=mix(c,c*.7+uFogCol*.22,shore*.55*still);
  // 薄冰
  if(cover>.01){
    float fr=nz(w*vec2(.9,.9)/256.+.23),dust=smoothstep(.45,.58,nw(w*vec2(1.2,1.5)+156.)+(hash(floor(w))-.5)*.10);
    vec2 iw=(w+(vec2(texture(uNoise,w*1.1/256.).r,texture(uNoise,w*1.1/256.+.5).g)-.5)*16.)/34.,ii=floor(iw),jf=iw-ii;float g1=9.,g2=9.,gi=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),h=vec2(hash(ii+g+11.),hash(ii+g+53.));float d=length(g+h-jf);if(d<g1){g2=g1;g1=d;gi=h.x;}else g2=min(g2,d);}
    float crack=smoothstep(.055,.02,g2-g1)*step(.36,fr+gi*.25);vec3 il=uAmbTint*uAmbI*1.5+uSunTint*uSunI*.5*(1.-sh.r*uShadowI*.6);
    vec3 ic=mix(vec3(.40,.60,.74),vec3(.62,.80,.90),clamp(fr*1.2-.1+gi*.14,0.,1.))*il;ic=mix(ic,body,.20*smoothstep(.15,.6,edge));ic+=crack*(1.-dust)*.16;ic=mix(ic,vec3(.80,.88,.97)*il,dust*.8);
    c=mix(c,mix(ic,refl,.22*(1.-T*.6)),cover*.94);
    float rimI=smoothstep(.0,.5,cover)*(1.-smoothstep(.5,1.,cover));c+=rimI*.35;}
  c*=1.-sh.g*.34;
  c+=uFlash*vec3(.35,.4,.5);
  c=floor(c*26.+bayer(fi)*.9)/26.;
  o0=vec4(c,1.);
}`;

/* 投影：依太陽方向把物件的剪影鋪到地面上
   i0 = x、z、離地高度、旗標；i2 = 錨點 x、y、彎曲、每單位像素數 */
const VS_SHADOW = `
layout(location=0) in vec2 aQ;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;
uniform vec2 uRTs,uK;uniform float uFlat;${GLSL_CAM}out vec2 vT;flat out vec4 vR;
void main(){int f=int(i0.w);float fl=float(f&1);vec2 l=vec2(mix(-i2.x,i2.x-i1.z,fl),-i2.y)+aQ*i1.zw;
  vT=vec2(mix(aQ.x,1.-aQ.x,fl),aQ.y)*i1.zw;vR=i1;
  float q=-l.y,bend=((f>>1)&3)==1?i2.z*clamp(q/max(i2.y,1.),0.,1.):0.;
  float h=max(0.,i0.z+q/i2.w);vec2 g=vec2(i0.x+(l.x+bend)/i2.w+h*uK.x,i0.y+h*uK.y);
  if((f&1024)!=0){float hb=i0.z+i2.y*.45/i2.w;g=mix(g,vec2(i0.x+l.x/i2.w+hb*uK.x,i0.y+l.y/(i2.w*max(.3,uCam.z))+hb*uK.y),uFlat);} // 俯視時動物的影子直接平鋪
  float zz=g.y-uCam2.z,w=(uCam2.w-zz*uCam.w)/uCam3.x;vec2 s=uCam.xy*w+vec2(g.x-uCam2.x,zz*uCam.z-uCam2.y);
  gl_Position=vec4(s/uRTs*2.-w,0.,w);}`;
const FS_SHADOW = `in vec2 vT;flat in vec4 vR;uniform sampler2D uA;out vec4 o;void main(){vec2 t=clamp(floor(vT),vec2(0.),vR.zw-1.);if(texelFetch(uA,ivec2(vR.xy+t),0).a<.5)discard;o=vec4(1.);}`;

/* 粒子：方點、光暈、雨絲、水環、散景圓、柔影 */
const VS_PART = `
layout(location=0) in vec2 aQ;layout(location=1) in vec4 i0;layout(location=2) in vec4 i1;layout(location=3) in vec4 i2;
uniform vec2 uRTs,uOf;out vec2 vP;flat out vec4 vA,vC;flat out vec2 vS;
void main(){vec2 h;int t=int(i0.w);
  if(t==2||t==6)h=abs(i1.xy)*.5+i0.z+1.;else if(t==3||t==5)h=vec2(i0.z,i0.z*i1.x)+1.;else h=vec2(i0.z);
  vec2 p=(aQ*2.-1.)*h;vec2 c=(t==0)?floor(i0.xy)+fract(i0.z):i0.xy;vP=p;vA=vec4(i0.z,i0.w,i1.xy);vC=i2;vS=i1.zw;gl_Position=vec4((c+p-uOf)/uRTs*2.-1.,0.,1.);}`;
const FS_PART = `
in vec2 vP;flat in vec4 vA,vC;flat in vec2 vS;out vec4 o;
void main(){int t=int(vA.y);float a=1.;
  if(t==1){float d=length(vP)/vA.x;a=pow(max(0.,1.-d),2.2);}
  else if(t==2){vec2 d=vA.zw;float L=length(d);vec2 n=d/max(L,.01);float u=dot(vP,n),v=abs(dot(vP,vec2(-n.y,n.x)));if(abs(u)>L*.5||v>.62*vA.x)discard;a=smoothstep(-.5,.5,u/L);}
  else if(t==6){vec2 d=vA.zw;float L=max(length(d),.01);vec2 n=d/L;float u=dot(vP,n),v=abs(dot(vP,vec2(-n.y,n.x)))/vA.x,e=max(0.,abs(u)-L*.5)/vA.x,q=v*v+e*e;if(q>1.)discard;float m=u/L*2.;a=(1.-q)*(1.-q)*mix(mix(.2,1.,smoothstep(-1.2,.6,m)),1.-m*m*.85,smoothstep(1.,2.2,vA.x));} // 失焦的雨絲
  else if(t==3){vec2 e=vP/vec2(vA.x,vA.x*vA.z);float d=length(e);float w=1.3/vA.x;if(d>1.||d<1.-w*1.6)discard;}
  else if(t==4){float d=length(vP)/vA.x;if(d>1.)discard;a=mix(.55,1.,smoothstep(.55,.95,d))*(1.-smoothstep(.93,1.,d));}
  else if(t==5){vec2 e=vP/vec2(vA.x,vA.x*vA.z);float d=length(e);a=1.-smoothstep(.25,1.,d);}
  else if(t==7){float d=length(vP)/vA.x;if(d>1.)discard;a=1.-smoothstep(.55,1.,d)*.7;} // 一團煙
  a*=vC.a;o=vec4(vC.rgb*a,a*(1.-vS.x));}`;

/* 天空 */
const FS_SKY = `
in vec2 uv;out vec4 o;
uniform vec2 uRTs,uSunPx;uniform vec3 uSky[4];uniform vec3 uSunCol,uCloudLit,uCloudSh2;uniform float uSunSize,uHalo,uMoon,uStars,uAurora,uCloud,uTime,uCloudT,uFlash,uCamX,uDy;
uniform sampler2D uNoise;
${GLSL_COMMON}
float cl(vec2 p){vec2 q=p*vec2(1.,2.5);float n=texture(uNoise,q*.55/256.).b*.66+texture(uNoise,q*1.5/256.+.31).b*.29+texture(uNoise,q*3.1/256.+.7).r*.05;return n;}
void main(){
  vec2 p=floor(gl_FragCoord.xy);p.y-=uDy;float y=p.y/uRTs.y;
  vec3 c=y<.28?mix(uSky[0],uSky[1],y/.28):y<.5?mix(uSky[1],uSky[2],(y-.28)/.22):mix(uSky[2],uSky[3],clamp((y-.5)/.2,0.,1.));
  float b=bayer(ivec2(p));
  if(uStars>.01){
    vec2 g=floor(p/3.);float h=hash(g+7.);vec2 of=vec2(hash(g+1.),hash(g+2.))*3.;
    float band=exp(-pow((p.x*.42+p.y-uRTs.y*.42)/46.,2.));float th=.985-band*.05;
    if(h>th&&all(equal(floor(of),mod(p,3.)))){float tw=.55+.45*sin(uTime*(1.+h*4.)+h*400.);float mg=pow(hash(g+5.),4.);c+=uStars*(.25+.95*mg)*tw*mix(vec3(.7,.8,1.),vec3(1.,.9,.75),hash(g+9.));}
    float mw=texture(uNoise,p*vec2(1.2,1.6)/256.).b;c+=uStars*band*vec3(.10,.12,.22)*smoothstep(.35,.8,mw);
  }
  float d=length(p-uSunPx);
  if(uMoon>.5){
    c+=uSunCol*uHalo*(.22*exp(-d/22.)+.12*exp(-d/70.));
    if(d<uSunSize){vec2 m=(p-uSunPx)/uSunSize;float cr=texture(uNoise,(m*20.+80.)/256.).r;float cr2=texture(uNoise,(m*44.+20.)/256.).g;float sh=1.-.22*step(.56,cr)-.12*step(.62,cr2);sh*=1.-.35*smoothstep(.1,1.2,dot(m,vec2(.6,.55))+length(m)*.35);c=uSunCol*sh;}
  }else{
    c+=uSunCol*uHalo*(.5*exp(-d/16.)+.30*exp(-d/52.)+.16*exp(-d/130.));
    if(d<uSunSize)c=mix(c,vec3(1.,.98,.9)*1.25,clamp(uHalo*1.6,0.,1.));
  }
  if(uAurora>.01){
    float x=p.x+uCamX*.02;float a=0.;vec3 ac=vec3(0.);
    for(int i=0;i<3;i++){float fi=float(i);float base=uRTs.y*(.19+.075*fi)+(texture(uNoise,vec2(x*.32+fi*70.+uTime*1.8,fi*40.+uTime*.7)/256.).b-.5)*76.;
      float st=.45+.55*texture(uNoise,vec2(x*2.6+uTime*(5.+fi*3.),fi*31.)/256.).r;float h=base-p.y;float v=h>0.?exp(-h/(34.+18.*st)):exp(h/3.5);float amp=smoothstep(.36,.66,texture(uNoise,vec2(x*.5-uTime*2.2,fi*90.+12.)/256.).b);
      float k=v*st*amp;ac+=k*mix(vec3(.18,1.,.55),vec3(.55,.28,.95),clamp(h/72.,0.,1.));}
    c+=ac*uAurora*.95;
  }
  if(uCloud>.01){
    vec2 q=vec2(p.x+uCamX*.03+uCloudT*6.,p.y+30.);float s=mix(1.15,.62,y);q=vec2(q.x*s,q.y*s*.9);
    float th=mix(.74,.30,uCloud);float n=cl(q),n2=cl(q+normalize(uSunPx-p+.01)*vec2(9.,5.));
    float dn=smoothstep(th,th+.05,n);float body=smoothstep(th,th+.24,n);
    float lt=clamp(.62+(n-n2)*3.4-body*.35,0.,1.);lt=floor(lt*5.+b*.75)/5.;
    vec3 cc=mix(uCloudSh2,uCloudLit,lt);cc+=uSunCol*exp(-d/60.)*uHalo*.35*(1.-body*.6);cc+=uFlash*vec3(.40,.45,.60)*smoothstep(.3,.7,texture(uNoise,(q+uTime*3.)/300.).b);
    c=mix(c,cc,step(.5+(b-.5)*.7,dn)*mix(.96,.9,y)*(1.-smoothstep(.55,.72,y)*.6));
  }
  c+=uFlash*vec3(.16,.18,.24);
  c=floor(c*30.+b)/30.;o=vec4(c,1.);
}`;

/* 圓形散景模糊：亮部權重較高，模擬鏡頭光斑 */
const FS_BLUR = `
in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uR;uniform vec2 uPx;
void main(){vec4 a=texture(uT,uv);float w=1.;for(int i=0;i<36;i++){float f=(float(i)+.5)/36.,r=sqrt(f)*uR,t=float(i)*2.399963;vec4 c=texture(uT,uv+vec2(cos(t),sin(t))*r*uPx);float l=1.+3.*smoothstep(.55,1.1,max(c.r,max(c.g,c.b)))*step(2.,uR);a+=c*l;w+=l;}o=a/w;}`;

/* 地面的景深：每一列依距離決定模糊半徑，輸出預乘透明度 */
const FS_GBLUR = `
in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform vec4 uG,uBk;uniform vec3 uF;
void main(){float p=(gl_FragCoord.y-uG.x)*uG.y,d=uF.x-p,r=(d>0.?max(0.,d-.16)*1.9:max(0.,-d-.25)*2.2)*uF.y;float k=smoothstep(.3,.85,r);if(p<=0.||k<=.002)discard;
  vec2 b=uv*uBk.xy+uBk.zw;vec4 a=texture(uT,b);for(int i=0;i<24;i++){float f=(float(i)+.5)/24.,q=sqrt(f)*r,t=float(i)*2.399963;a+=texture(uT,b+vec2(cos(t),sin(t))*q*uPx);}
  #ifdef MIX
  o=a/25.*k;
  #else
  if(a.a<.5)discard;o=vec4(a.rgb/a.a,1.)*k;
  #endif
}`;

/* 圖層合成 */
const FS_COMP = `
in vec2 uv;out vec4 o;uniform sampler2D uT,uB;uniform vec2 uRTs,uOff;uniform float uScale,uPadd,uMix,uAlpha;
#ifdef MIX
${GLSL_SEA}uniform float uO,uCut;
#endif
#ifdef PET
uniform sampler2D uLz,uPz;uniform float uFk; // 狗狗的細格子層：uFk 是比大格子密幾倍，兩張深度比一比，前面的草葉照樣擋得住
#endif
vec4 bic(sampler2D t,vec2 p){vec2 i=floor(p-.5),f=p-.5-i;vec2 f2=f*f,f3=f2*f;vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w2=(1.+3.*f+3.*f2-3.*f3)/6.,w3=f3/6.;vec2 g0=w0+w1,g1=w2+w3;vec2 h0=(i-.5+w1/g0)+.0,h1=(i+1.5+w3/g1);h0+=.0;vec2 s=1./uRTs;h0=(h0+.0)*s;h1=(h1)*s;
 return g0.y*(g0.x*texture(t,vec2(h0.x,h0.y))+g1.x*texture(t,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture(t,vec2(h0.x,h1.y))+g1.x*texture(t,vec2(h1.x,h1.y)));}
void main(){vec2 a=(gl_FragCoord.xy+uOff)/uScale+uPadd;vec4 c=vec4(0.);
  #ifdef MIX
  if(seaP(gl_FragCoord.xy/uScale-uO)>uCut)discard; // 海邊的東西離鏡頭比較近，就擋在前面
  #endif
  
  #ifdef PET
  ivec2 q=ivec2(a*uFk);if(texelFetch(uLz,ivec2(a),0).r<texelFetch(uPz,q,0).r)discard;if(uMix<.999)c=texelFetch(uT,q,0);
  #else
  if(uMix<.999)c=texelFetch(uT,ivec2(a),0);
  #endif
  if(uMix>.001)c=mix(c,bic(uB,a),uMix);
  o=c*uAlpha;}`;

/* 霧幕 */
const FS_FOG = `
in vec2 uv;out vec4 o;uniform sampler2D uNoise;uniform vec3 uCol,uGlowCol;uniform vec3 uBand;uniform vec2 uScroll,uSunPx,uView;uniform float uAmt,uScale,uPar,uSeed,uO,uTop;
void main(){vec2 p=gl_FragCoord.xy/uScale-uO;float yy=(p.y-uBand.x)/uBand.y;float v=exp(-yy*yy)*step(yy,0.)+step(0.,yy)*exp(-yy*yy*uBand.z);
  vec2 q=(p+uScroll)*vec2(.42,mix(1.15,.55,uTop))*uPar;float n=texture(uNoise,q/256.+uSeed).b*.6+texture(uNoise,q*2.3/256.+uSeed*1.7-uScroll.x*.0006).b*.4;
  float a=uAmt*v*smoothstep(.28,.72,n);float d=length(p-uSunPx)/uView.y;vec3 c=mix(uCol,uGlowCol,exp(-d*2.6)*.8);o=vec4(c*a,a);}`;

/* 林間光束：從太陽方向放射的光帶，夾在圖層之間 */
const FS_SHAFT = `
in vec2 uv;out vec4 o;uniform sampler2D uNoise;uniform vec2 uSunPx,uView;uniform vec3 uCol;uniform float uAmt,uScale,uTime,uSeed,uSway,uO;
void main(){vec2 p=gl_FragCoord.xy/uScale-uO;vec2 d=p-uSunPx;float r=length(d),a=atan(d.x,d.y);
  float n=texture(uNoise,vec2(a*70.+uSeed*50.+uSway,uTime*1.2+uSeed*90.)/256.).r;float m=texture(uNoise,vec2(a*150.-uSway*1.7+uSeed*20.,40.-uTime*1.7)/256.).g;
  float s=smoothstep(.50,.80,n*.68+m*.40);float dust=.75+.5*texture(uNoise,(p*.8+vec2(uTime*5.,-uTime*2.))/256.).b;
  float fall=smoothstep(8.,60.,r)*exp(-r/(uView.y*.95));float k=s*fall*dust*uAmt;o=vec4(uCol*k,0.);}`;

/* 彩虹 */
const FS_BOW = `
in vec2 uv;out vec4 o;uniform vec2 uCen;uniform float uRad,uAmt,uScale,uO;
vec3 hue(float h){vec3 k=mod(vec3(5.,3.,1.)+h*6.,6.);return clamp(min(k,4.-k),0.,1.);}
void main(){vec2 p=floor(gl_FragCoord.xy/uScale)-uO;float d=length(p-uCen);float t=(uRad-d)/17.;float t2=(d-uRad-24.)/22.;vec3 c=vec3(0.);float a=0.;
  if(t>0.&&t<1.){c=hue(floor(t*9.)/9.*.76);a=.5*smoothstep(0.,.16,t)*smoothstep(1.,.8,t);}
  else if(t2>0.&&t2<1.){c=hue((1.-floor(t2*8.)/8.)*.76);a=.15*smoothstep(0.,.2,t2)*smoothstep(1.,.8,t2);}
  a*=uAmt*smoothstep(uCen.y,uCen.y-90.,p.y);o=vec4(c*a*.8,a*.35);}`;

/* 泛光與放射光 */
const FS_BRIGHT = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uTh;void main(){vec3 c=texture(uT,uv).rgb;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uTh,uTh+.45,l),1.);}`;
const FS_GAUSS = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uD;void main(){vec4 c=texture(uT,uv)*.227;c+=(texture(uT,uv+uD*1.385)+texture(uT,uv-uD*1.385))*.316;c+=(texture(uT,uv+uD*3.231)+texture(uT,uv-uD*3.231))*.0703;o=c;}`;
const FS_RAYMASK = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uSun;uniform float uAsp;void main(){vec4 c=texture(uT,uv);vec2 d=(uv-uSun)*vec2(uAsp,1.);float g=exp(-dot(d,d)*5.5);float l=dot(c.rgb,vec3(.3,.5,.2));o=vec4(vec3(c.a*g*smoothstep(.25,.9,l)),1.);}`;
const FS_RADIAL = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform vec2 uSun;uniform float uLen;void main(){vec2 d=(uSun-uv)*uLen/24.;vec2 p=uv;float s=0.,w=1.,t=0.;for(int i=0;i<24;i++){s+=texture(uT,p).r*w;t+=w;w*=.955;p+=d;}o=vec4(vec3(s/t),1.);}`;
const FS_COPY = `in vec2 uv;out vec4 o;uniform sampler2D uT;uniform float uK;void main(){o=texture(uT,uv)*uK;}`;

/* 最終調色 */
const FS_FINAL = `
in vec2 uv;out vec4 o;uniform sampler2D uT,uBloom,uBloom2,uRays;uniform vec3 uRayCol,uLift,uGain;uniform vec4 uBk;uniform float uBloomI,uRayI,uExp,uCon,uSat,uVig,uTime,uAsp,uFlash,uFade,uSeaK;
${GLSL_COMMON}
void main(){vec2 q=vec2(uv.x,1.-uv.y);vec3 c=texture(uT,q).rgb;
  vec2 b=q*uBk.xy+uBk.zw;
  c+=(texture(uBloom,b).rgb*.55+texture(uBloom2,b).rgb*.65)*uBloomI;
  c+=texture(uRays,b).r*uRayCol*uRayI;
  c*=uExp;c=c*uGain+uLift*(1.-c);
  float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uSat);
  c=max(c,0.);c=mix(c,c*c*(3.-2.*c),uCon*step(max(c.r,max(c.g,c.b)),1.));
  c=c/(1.+max(c-.72-.02*uSeaK,0.)*(.55-.03*uSeaK)); // 柔和壓縮過亮處
  vec2 v=(uv-.5)*vec2(1.,.92+.02*uSeaK);c*=1.-uVig*smoothstep(.22+.02*uSeaK,.82+.02*uSeaK,length(v)*1.12);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.*1.6;
  o=vec4(c*uFade,1.);}`;

function initGL(canvas) {
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return false;
  GLX.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  compileProg('sprite', VS_SPRITE, FS_SPRITE);
  compileProg('shadow', VS_SHADOW, FS_SHADOW); compileProg('part', VS_PART, FS_PART); compileProg('mesh', VS_MESH, FS_MESH); compileProg('mshadow', VS_MSHADOW, FS_MSHADOW); compileProg('tree', VS_TREE, FS_TREE); compileProg('tshadow', VS_TSHADOW, FS_TSHADOW); compileProg('room', VS_ROOM, FS_ROOM);
  for (const [n, f] of [['ground', FS_GROUND], ['water', FS_WATER], ['sky', FS_SKY], ['blur', FS_BLUR], ['gblur', FS_GBLUR], ['comp', FS_COMP], ['fog', FS_FOG], ['shaft', FS_SHAFT], ['bow', FS_BOW], ['bright', FS_BRIGHT], ['gauss', FS_GAUSS], ['raymask', FS_RAYMASK], ['radial', FS_RADIAL], ['copy', FS_COPY], ['final', FS_FINAL], ['seed', FS_SEED], ['round', FS_ROUND], ['groundM', '#define MIX\n' + FS_GROUND], ['gblurM', '#define MIX\n' + FS_GBLUR], ['compM', '#define MIX\n' + FS_COMP], ['compP', '#define PET\n' + FS_COMP], ['compMP', '#define MIX\n#define PET\n' + FS_COMP]]) compileProg(n, VS_FULL, f);
  // 實例化用的頂點陣列
  const quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const mkInst = (attrs, cap) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const stride = attrs * 4, data = new Float32Array(cap * stride), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < attrs; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribDivisor(i + 1, 1); }
    gl.bindVertexArray(null);
    return { vao, buf, data, n: 0, cap, attrs, stride };
  };
  GLX.inst = mkInst(6, 14000); GLX.shInst = mkInst(3, 3000); GLX.part = mkInst(3, 11000);
  GLX.emptyVAO = gl.createVertexArray();
  return true;
}
function uploadInst(I) { gl.bindBuffer(gl.ARRAY_BUFFER, I.buf); if (I.n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.data, 0, I.n * I.stride); }
function drawInst(I, first, count) {
  if (count <= 0) return; gl.bindVertexArray(I.vao); gl.bindBuffer(gl.ARRAY_BUFFER, I.buf);
  for (let i = 0; i < I.attrs; i++) gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, I.stride * 4, (first * I.stride + i * 4) * 4);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
}
function drawFull() { gl.bindVertexArray(GLX.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }

/* 色階、雜訊、光斑貼圖 */
function buildSharedTextures() {
  const rd = new Uint8Array(8 * RAMP_COUNT * 4);
  RAMPS.forEach((c, j) => c.forEach((h, i) => { const [r, g, b] = hex3(h), k = (j * 8 + i) * 4; rd[k] = r * 255; rd[k + 1] = g * 255; rd[k + 2] = b * 255; rd[k + 3] = 255; }));
  GLX.ramp = makeTex(8, RAMP_COUNT, { data: rd });
  const N = 256, nd = new Uint8Array(N * N * 4);
  const tile = (cells, seed) => { const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = hash1(i * 7919 + seed * 104729); return (x, y) => { const u = x / N * cells, v = y / N * cells, xi = Math.floor(u), yi = Math.floor(v); let fx = u - xi, fy = v - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = g[(yi % cells) * cells + (xi % cells)], b = g[(yi % cells) * cells + ((xi + 1) % cells)], c = g[((yi + 1) % cells) * cells + (xi % cells)], d = g[((yi + 1) % cells) * cells + ((xi + 1) % cells)]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }; };
  const r1 = tile(32, 1), g1 = tile(32, 2), r2 = tile(64, 3), g2 = tile(64, 4), fb = [4, 8, 16, 32, 64].map((c, i) => tile(c, 10 + i));
  let lo = 9, hi = -9; const fv = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = 0.5; for (const f of fb) { v += a * f(x, y); a *= 0.52; } fv[y * N + x] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; nd[k] = clamp((r1(x, y) * 0.75 + r2(x, y) * 0.25 - 0.5) * 1.25 + 0.5) * 255; nd[k + 1] = clamp((g1(x, y) * 0.75 + g2(x, y) * 0.25 - 0.5) * 1.25 + 0.5) * 255; nd[k + 2] = (fv[y * N + x] - lo) / (hi - lo) * 255; nd[k + 3] = hash2(x, y, 77) * 255; }
  GLX.noise = makeTex(N, N, { data: nd, linear: true, repeat: true });
  // 陽光穿過葉隙，在地上成像的是一個個太陽，所以光斑是圓的，成群疊在一起
  const g = new Float32Array(N * N), rr = RNG(42), spot = (cx, cy, r, a) => { const m = Math.ceil(r) + 1; for (let y = Math.floor(cy) - m; y <= cy + m; y++) for (let x = Math.floor(cx) - m; x <= cx + m; x++) { const k = mod(y, N) * N + mod(x, N), v = a * (1 - sstep(r - 0.9, r + 0.9, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))); if (v > g[k]) g[k] = v; } };
  for (let i = 0; i < 72; i++) { const cx = rr() * N, cy = rr() * N, R0 = rr.range(5, 19), n = 3 + R0 * 0.75 | 0; for (let j = 0; j < n; j++) { const a = rr() * TAU, d = Math.sqrt(rr()) * R0; spot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr.range(2.4, 6.6), rr.range(0.8, 1)); } }
  for (let i = 0; i < 160; i++) spot(rr() * N, rr() * N, rr.range(1.4, 3.4), rr.range(0.6, 0.95));
  const gd = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { gd[i * 4] = lerp(0.16, 1, g[i]) * 255; gd[i * 4 + 3] = 255; }
  GLX.gobo = makeTex(N, N, { data: gd, linear: true, repeat: true });
}

/* ───────── 圖集 ───────── */
class Atlas {
  constructor(w, h) { this.w = w; this.h = h; this.A = new Uint8Array(w * h * 4); this.B = new Uint8Array(w * h * 4); this.shelves = []; this.y = 0; this.queue = []; }
  alloc(w, h) {
    let best = null; for (const s of this.shelves) if (s.h >= h && s.x + w <= this.w && (!best || s.h < best.h)) best = s;
    if (!best) { if (this.y + h > this.h) throw new Error('圖集空間不足'); best = { x: 0, y: this.y, h }; this.y += h + 1; this.shelves.push(best); }
    const p = [best.x, best.y]; best.x += w + 1; return p;
  }
  blit(S, u, v, x0 = 0, y0 = 0, w = S.w, h = S.h) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y + y0) * S.w + x + x0, k = ((v + y) * this.w + u + x) * 4, m = S.m[i];
      if (!m) { this.A[k + 3] = 0; continue; }
      let nx = S.nx[i], ny = S.ny[i]; const l = Math.hypot(nx, ny); if (l > 0.97) { nx *= 0.97 / l; ny *= 0.97 / l; }
      this.A[k] = m; this.A[k + 1] = clamp(S.s[i] / 1.25) * 255; this.A[k + 2] = clamp(S.sn[i]) * 255; this.A[k + 3] = 255;
      this.B[k] = (nx * 0.5 + 0.5) * 255; this.B[k + 1] = (ny * 0.5 + 0.5) * 255; this.B[k + 2] = clamp(S.t[i]) * 255; this.B[k + 3] = clamp(S.id[i]) * 255;
    }
  }
  /* 裁掉空白邊後放入圖集，回傳引用；full 則整張保留 */
  add(g) {
    const S = g.S; let x0 = S.w, x1 = -1, y0 = S.h, y1 = -1; if (g.full) { x0 = y0 = 0; x1 = S.w - 1; y1 = S.h - 1; }
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.m[y * S.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const ref = { ...g, S: null, u: 0, v: 0, w: x1 - x0 + 1, h: y1 - y0 + 1, ax: Math.floor((g.ax ?? S.w / 2) - x0), ay: Math.floor((g.ay ?? S.h / 2) - y0) };
    this.queue.push([ref, S, x0, y0]);
    if (g.cyl) { const c = g.cyl; ref.cyl = { u: 0, v: 0, w: c.S.w, h: c.S.h, ax: c.ax, ay: c.ay, c }; this.queue.push([ref.cyl, c.S, 0, 0]); } return ref;
  }
  upload() {
    // 由高到低排列，空間利用率最好
    this.queue.sort((a, b) => b[0].h - a[0].h); for (const [f, S, x0, y0] of this.queue) { [f.u, f.v] = this.alloc(f.w, f.h); this.blit(S, f.u, f.v, x0, y0, f.w, f.h);
      if (f.c) { // 樹幹展開圖：把每一列的中心、半徑寫進分隔欄；對外的寬度只算左邊那一塊
        const { wf, cu, rows } = f.c; rows.forEach(([c, r], y) => { const k = ((f.v + y) * this.w + f.u + wf) * 4; this.A.set([c | 0, (c % 1) * 255, r | 0, (r % 1) * 255], k); this.B.set([cu, 0, 0, 255], k); }); f.w = wf; f.c = null; } } this.queue = [];
 this.tA = makeTex(this.w, this.h, { data: this.A }); this.tB = makeTex(this.w, this.h, { data: this.B }); }
}
