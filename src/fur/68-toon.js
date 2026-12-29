/* ───────── 三渲二的阿土 ─────────
   骨架、動作和臉都跟毛髮版同一隻，只是不畫一根一根的毛：把身體往外推到毛的厚度、加上一撮一撮的毛束，
   光影切成幾個色階，再縮成像素格（VIEW.dc：其他動物的 3/4 大），最後描邊。
   眼睛和鼻子不進像素格，用螢幕的完整解析度補上真正的圓。
   一格取樣 SS×SS 次，挑最多的那種顏色，不取平均，所以每一格都是乾淨的一個顏色 */
const SS = 4, TN = { w: 0, h: 0, nw: 0, nh: 0, r: 0.75 }, TOON = { on: false };
const VS_TOON = G_COMMON + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in uvec4 aB;layout(location=3) in vec4 aW;layout(location=4) in vec4 aC;layout(location=5) in vec4 aM;layout(location=6) in vec2 aF;layout(location=7) in vec3 aFc;layout(location=8) in vec3 aFl;
out vec3 vP,vN,vR,vFc;out vec4 vC,vM;out vec2 vT;uniform float uLight;
vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
/* 毛束：最近的那一撮，越往毛尖翹得越高 */
float tuft(vec3 p,vec3 f){vec3 q=p/3.4,i=floor(q);float b=99.,s=0.;for(int k=0;k<27;k++){vec3 g=vec3(k%3,(k/3)%3,k/9)-1.,d=(i+g+.15+h3(i+g)*.7)*3.4-p;float a=dot(d,f),e=dot(d,d)-a*a*.55;if(e<b){b=e;s=-a;}}return clamp(s/5.+.5,0.,1.);}
void main(){ivec4 b=ivec4(aB)*3;vec4 r0=B[b.x]*aW.x+B[b.y]*aW.y+B[b.z]*aW.z+B[b.w]*aW.w,r1=B[b.x+1]*aW.x+B[b.y+1]*aW.y+B[b.z+1]*aW.z+B[b.w+1]*aW.w,r2=B[b.x+2]*aW.x+B[b.y+2]*aW.y+B[b.z+2]*aW.z+B[b.w+2]*aW.w;
vec4 p=vec4(aP,1.);vP=vec3(dot(r0,p),dot(r1,p),dot(r2,p));vN=normalize(vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN)));
float k=smoothstep(1.5,3.2,aF.x),t=k>0.?tuft(aP,normalize(aFl)):.5;vP+=vN*(aF.x*aF.y*.85+k*(t-.35)*1.25);vP.y=FLAT(vP.y);
vC=aC;vM=aM;vR=aP;vFc=aFc;vT=vec2(aF.x,(t-.5)*k);gl_Position=(uLight>.5?uLVP:uVP)*vec4(vP,1.);}`;
/* 第四格記下這是什麼：.2 毛、.4 粉紅色（耳朵裡、舌頭）、.6 嘴巴的線和爪子、.8 眼睛的位置、1 鼻子的位置 */
const FS_TOON = G_COMMON + '#define TOON\n' + G_SHADOW + PLACE.frag + `in vec3 vP,vN,vR,vFc;in vec4 vC,vM;in vec2 vT;layout(location=0) out vec4 o;uniform vec4 uWet;uniform vec2 uBd;uniform vec3 uC1,uC2;
${FS_SKIN.slice(FS_SKIN.indexOf('/* 眼線'), FS_SKIN.indexOf('float n3('))}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;float w=vM.w*255.,id=.2;if(abs(w-1.)<.5)discard; /* 鼻頭用圓的補 */
vec3 al=vec3(${COL.white.map((v) => v.toFixed(4))});float sat=(vFc.r-vFc.b)/max(vFc.r,.01),cr=clamp((sat-.09)/.44,0.,1.);bool ear=vM.z>.9;
if(vT.x>.01&&!(ear&&vM.y<.75))al=mix(al,vec3(${COL.cream.map((v) => v.toFixed(4))}),cr<.16?0.:cr<.38?.22:.42);
else if(ear){id=.4;al=vec3(.60,.185,.155);}else if(w>1.5){id=.4;al=vec3(.62,.12,.17);}else if(vC.r>.8){al=vec3(.86,.82,.72);}else{id=.6;al=vec3(.055,.045,.05);}
if(vM.y>.5&&!ear){vec3 q=vec3(abs(vR.x),vR.yz),d=q-LC;float h=dot(d,LA),r=length(d-h*LA);if(h>-1.5&&r<1.)id=.8;else if(length((q-NC)/vec3(1.35,1.2,1.5))<1.)id=1.;else if(r>1.7&&dark(vR,1.)>.5){id=.6;al=vec3(.06,.045,.05);}}
float nl=dot(N,uSun),sh=1.-thick(vP+N*.6,.8,.4,1.6,8),s=sunAt(vP),v=nl*.5+.5+vT.y*.30-(1.-vC.a)*.30;
float b=v>uBd.x&&sh>.55?2.:v>uBd.y?1.:0.;if(s<.42)b=max(b-1.,0.);if(id>.35&&id<.45)b=max(b,1.);
/* 三個色階：亮面、中間色、陰影。先算亮面，其他兩階是它的固定比例，陰影往藍紫色偏一點；身上永遠只有這幾個顏色 */
vec3 c=al*(uSunC*mix(.70,1.,smoothstep(.1,.6,s))+mix(uGndC,uSkyC,.95)*1.15)*(b>1.5?vec3(1.):b>.5?uC1:uC2);
c+=al*uRimC*step(.62,dot(N,uRim))*.25;c*=mix(1.,.88,uWet.x);
o=DONE(c,vP,id);}`;
/* 一格的顏色：蓋住不到四成就空著；不同的東西先投票（細細的嘴巴線多算一點），再挑最接近平均的那一點 */
const FS_CELL = `#version 300 es
precision highp float;precision highp sampler2D;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D uT,uE;
void main(){ivec2 q=ivec2(gl_FragCoord.xy)*${SS};float n[6];for(int i=0;i<6;i++)n[i]=0.;int c=0;for(int y=0;y<${SS};y++)for(int x=0;x<${SS};x++){float a=texelFetch(uT,q+ivec2(x,y),0).a;int k=int(a*5.+.5);if(k>0){n[k]+=k==3?1.9:k>3?3.:1.;c++;}}
if(c<${Math.round(SS * SS * 0.42)})discard;int m=1;for(int i=2;i<6;i++)if(n[i]>n[m])m=i;vec3 u=vec3(0.);float w=0.;for(int y=0;y<${SS};y++)for(int x=0;x<${SS};x++){vec4 a=texelFetch(uT,q+ivec2(x,y),0);if(int(a.a*5.+.5)==m){u+=a.rgb;w++;}}u/=w;
float b=9.;ivec2 z=q;for(int y=0;y<${SS};y++)for(int x=0;x<${SS};x++){vec4 a=texelFetch(uT,q+ivec2(x,y),0);if(int(a.a*5.+.5)==m){vec3 d=a.rgb-u;float e=dot(d,d)+.0004*length(vec2(x,y)-${(SS / 2 - 0.5).toFixed(1)});if(e<b){b=e;z=q+ivec2(x,y);}}}
o0=vec4(texelFetch(uT,z,0).rgb,float(m)*.2);o1=texelFetch(uE,z,0);}`;
/* 放大到螢幕：描邊、被草擋住的地方、眼睛和鼻子 */
const FS_TOUT = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;layout(location=0) out vec4 o0;layout(location=1) out vec2 o1;uniform sampler2D uT,uE,uLz;uniform float uK,uGap,uFy;uniform vec4 uOcc,uDz;uniform vec4 uN;uniform vec4 uLn;
${GLSL_ROUND}
vec4 A(ivec2 c){return any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,ivec2(uN.xy)))?vec4(0.):texelFetch(uT,c,0);}
bool sees(int i){ivec2 c=ivec2(floor(uRd[i].xy/uK));float t=uRd[i].w>.5&&uRd[i].w<1.5?1.:.8;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)if(abs(A(c+ivec2(x,y)).a-t)<.05)return true;return false;}
void main(){ivec2 c=ivec2(gl_FragCoord.xy/uK);vec4 a=A(c),e=a.a>0.?texelFetch(uE,c,0):vec4(0.);float k=a.a>0.?e.g:0.;vec3 l=a.rgb;
if(a.a>0.){float s=0.,r=0.,u=0.;vec3 m=l;for(int i=0;i<4;i++){ivec2 n=c+(i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1));vec4 b=A(n);if(a.a<.3&&abs(b.a-a.a)<.05&&distance(b.rgb,a.rgb)>.05){u++;m=b.rgb;}if(b.a<=0.)s=1.;else if(abs(texelFetch(uE,n,0).r)<abs(e.r)-uGap)r=1.;}
  if(u>2.5)l=m; /* 孤零零的一格跟著旁邊走，陰影才是乾淨的大塊 */
  if(a.a<.3||a.a>.7)l*=mix(vec3(1.),uLn.rgb,s>.5?1.:r*uLn.a);}
vec4 d=vec4(0.);for(int i=0;i<3;i++)if(uRd[i].z>0.&&sees(i)){vec2 p=gl_FragCoord.xy-uRd[i].xy;p.y*=uFy;vec4 q=rdDot(i,p,0.);if(q.a>0.){if(a.a<=0.||e.r==0.)e=texelFetch(uE,ivec2(floor(uRd[i].xy/uK)),0);d=vec4(q.rgb*q.a+d.rgb*(1.-q.a),q.a+d.a*(1.-q.a));}}
float g=max(e.g,step(e.g,0.));l=l*(1.-d.a)+d.rgb*g;k=k*(1.-d.a)+d.a*g;if(k<=0.)discard;
if(uOcc.z>0.){float z=1.-clamp(uDz.x+uDz.y*(e.b-uDz.z),.06,.965);if(texelFetch(uLz,ivec2((gl_FragCoord.xy+uOcc.xy)*uOcc.z+uOcc.w),0).r<z)discard;}
o0=vec4(l,k);o1=vec2(e.r,1.)*k;}`;
function toonInit(M) {
  prog('toon', VS_TOON, FS_TOON); prog('toonD', VS_TOON, FS_NONE); prog('cell', VS_FULL, FS_CELL); prog('tout', VS_FULL, FS_TOUT);
  const n = M.k, D = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const o = i * 8, j = i * 3; D[o] = M.f[i * 4]; D[o + 1] = M.f[i * 4 + 1]; for (let k = 0; k < 3; k++) { D[o + 2 + k] = M.fc[j + k]; D[o + 5 + k] = M.fl[j + k]; } }
  gl.bindVertexArray(GL.mesh.v); vbo(D); for (const [l, c, o] of [[6, 2, 0], [7, 3, 8], [8, 3, 20]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, gl.FLOAT, false, 32, o); } gl.bindVertexArray(null);
}
/* 三組小畫面：細的（一格 SS×SS 點）、一格一點的、放大到螢幕的 */
function toonTarget(nw, nh, r) {
  const T = TN; if (nw <= T.nw && nh <= T.nh && r === T.dc) return; const W = T.dc === r ? Math.max(T.nw, Math.ceil(nw * 1.15 / 16) * 16) : Math.ceil(nw * 1.15 / 16) * 16, H = T.dc === r ? Math.max(T.nh, Math.ceil(nh * 1.15 / 16) * 16) : Math.ceil(nh * 1.15 / 16) * 16;
  if (T.fb) { for (const t of [T.c, T.d, T.cc, T.cd, T.m, T.e]) gl.deleteTexture(t); gl.deleteRenderbuffer(T.z); for (const f of [T.fb, T.fc, T.fo]) gl.deleteFramebuffer(f); }
  T.nw = W; T.nh = H; T.dc = r; T.c = tex2(gl.RGBA8, W * SS, H * SS); T.d = tex2(gl.RGBA16F, W * SS, H * SS); T.cc = tex2(gl.RGBA8, W, H); T.cd = tex2(gl.RGBA16F, W, H); T.m = tex2(gl.RGBA8, W * r, H * r); T.e = tex2(gl.RG16F, W * r, H * r); T.z = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, T.z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W * SS, H * SS);
  for (const [k, a, b] of [['fb', T.c, T.d], ['fc', T.cc, T.cd], ['fo', T.m, T.e]]) { T[k] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T[k]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.z); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('這張顯示卡沒辦法畫三渲二');
}
/* 像素格跟著狗狗走（從腳下的點往外數），鏡頭平移時身上的格子才不會一直閃 */
function toonBox(V, W, H) {
  const c = VIEW.dc, M = m4mul(V, MD.M), X = Math.round((M[12] / M[15] * 0.5 + 0.5) * W), Y = Math.round((M[13] / M[15] * 0.5 + 0.5) * H), B = BX, x1 = B.x + B.w, y1 = B.y + B.h; B.x = X - Math.ceil((X - B.x) / c) * c; B.y = Y - Math.ceil((Y - B.y) / c) * c; B.w = Math.ceil((x1 - B.x) / c) * c; B.h = Math.ceil((y1 - B.y) / c) * c;
}
function toonShade() {
  const G = GL.frame; gl.bindFramebuffer(gl.FRAMEBUFFER, GL.shF); gl.viewport(0, 0, GL.shN, GL.shN); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE0 + TU.sh); gl.bindTexture(gl.TEXTURE_2D, null); G.uLight = 1; use('toonD'); gl.bindVertexArray(GL.mesh.v); gl.drawElements(gl.TRIANGLES, GL.mesh.n, gl.UNSIGNED_INT, 0); G.uLight = 0;
}
/* 眼睛和鼻子：圓心、半徑（螢幕的點）、種類（0 睜眼、1 鼻子、3 閉著）、轉到側面時變多窄 */
function toonDots(V, W, H) {
  const M = m4mul(V, MD.M), R = POSM[BN.hd].R, d = new Float32Array(12), e = new Float32Array(12), put = (i, p, r, k, w) => { const q = M[3] * p[0] + M[7] * p[1] + M[11] * p[2] + M[15]; d.set([((M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12]) / q * 0.5 + 0.5) * W - BX.x, ((M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13]) / q * 0.5 + 0.5) * H - BX.y, r * MD.px / q, k], i * 4); e.set([w, 0.75, -1, 1e9], i * 4); };
  [1, -1].forEach((s, i) => { const p = at(BN.hd, mir(vmad(J.eye, EYEA, 0.75), s)), n = mrot(R, mir(EYEA, s)), f = vdot(n, vnorm(vsub(MD.eye, p))); put(i, p, f > 0.18 ? TOON.eye : 0, MD.lid < 0.4 ? 3 : 0, clamp(0.42 + f * 1.1, 0.55, 1)); });
  put(2, at(BN.hd, vadd(NOSE, [0, 0.02, 0.1])), TOON.nose, 1, 1); return { uRd: d, uRe: e };
}
Object.assign(TOON, { bd: [0.665, 0.47], c1: [0.42, 0.47, 0.63], c2: [0.20, 0.235, 0.38], eye: 1.32, nose: 1.34, line: [0.70, 0.66, 0.74, 0.75], gap: 1.5 });
function toonPaint(V, W, H, flip) {
  const G = GL.frame, B = BX, c = VIEW.dc, nw = B.w / c, nh = B.h / c, w = nw * SS, h = nh * SS, occ0 = G.uOcc, T = TN; toonTarget(nw, nh, c); boxVP(V, W, H, SS / c);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); if (flip) gl.frontFace(gl.CW); bindAt(TU.sh, GL.sh);
  use('toon', { uBd: TOON.bd, uC1: TOON.c1, uC2: TOON.c2 }); gl.bindVertexArray(GL.mesh.v); gl.drawElements(gl.TRIANGLES, GL.mesh.n, gl.UNSIGNED_INT, 0); if (flip) gl.frontFace(gl.CCW); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(GL.empty);
  const full = (fb, x, y, n, u) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, x, y); gl.scissor(0, 0, x, y); gl.clear(gl.COLOR_BUFFER_BIT); use(n, u); gl.drawArrays(gl.TRIANGLES, 0, 3); }, Q = { uT: TU.sh, uE: TU.seaZ };
  bindAt(TU.sh, T.c); bindAt(TU.seaZ, T.d); full(T.fc, nw, nh, 'cell', Q); bindAt(TU.sh, T.cc); bindAt(TU.seaZ, T.cd);
  full(T.fo, B.w, B.h, 'tout', { ...Q, uK: c, uGap: TOON.gap, uFy: flip ? 1 : -1, uOcc: occ0, uN: [nw, nh, 0, 0], uLn: TOON.line, ...toonDots(V, W, H), uRf: [G.uFogC[0], G.uFogC[1], G.uFogC[2], G.uFogC[3] * 0.35], uRh: G.uDot }); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
