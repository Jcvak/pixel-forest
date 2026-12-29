/* ───────── WebGL2 基礎設施 ─────────
   畫面先畫在低解析度的緩衝區（一格就是一個大像素），最後才放大。每一格都存三樣東西：顏色、附加資訊（物件編號、輪廓、自發光）、深度 */
let gl = null;
const GLX = { progs: {}, half: true, uni: { uPal: 0, uNoise: 1, uHgt: 2, uShadow: 3, uBones: 4, uSkin: 5, uRip: 6, uA: 8, uB: 9, uC: 10, uD: 11, uE: 12, uF: 13, uG: 14, uCloudT: 7, uFi: 11, uFx: 12, uFb: 13, uPi: 14, uP: 15, uPm: 15 } };

/* ── 共用參數：一塊 UBO，全部的著色器都看得到 ── */
const FRAME = { f: [['uVP', 'm'], ['uShM', 'm'], ['uCam'], ['uBas'], ['uRes'], ['uPass'], ['uGl'], ['uT'], ['uSun'], ['uSunC'], ['uSunW'], ['uAmb'], ['uWat', 6], ['uWatP'], ['uWatQ'], ['uSw', 6], ['uSea'], ['uSky', 4], ['uSunP'], ['uSunK'], ['uSkyP'], ['uCl0'], ['uCl1'], ['uHaz'], ['uShP'], ['uWet'], ['uSnw'], ['uFocus'], ['uPL', 8], ['uPC', 8]], o: {}, d: null, buf: null, glsl: '' };
{ let o = 0, s = ''; for (const [n, k = 1] of FRAME.f) { FRAME.o[n] = o; if (k === 'm') { s += `mat4 ${n};`; o += 16; } else { s += k > 1 ? `vec4 ${n}[${k}];` : `vec4 ${n};`; o += 4 * k; } } FRAME.d = new Float32Array(o); FRAME.glsl = `layout(std140) uniform Frame{${s}};`; }
const setF = (n, a, b, c, d, i = 0) => { const o = FRAME.o[n] + i * 4, D = FRAME.d; D[o] = a; D[o + 1] = b; D[o + 2] = c; D[o + 3] = d; };
const setF3 = (n, v, w = 0, i = 0) => setF(n, v[0], v[1], v[2], w, i);
function pushFrame() { gl.bindBuffer(gl.UNIFORM_BUFFER, FRAME.buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, FRAME.d); }

function compileProg(name, vs, fs) {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + FRAME.glsl + '\n' + src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); throw new Error(`著色器 ${name} 編譯失敗\n${log}`); } return s;
  };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`著色器 ${name} 連結失敗\n` + gl.getProgramInfoLog(p));
  const U = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''), l = gl.getUniformLocation(p, a.name); if (!l) continue; U[k] = { l, t: a.type }; if (k in GLX.uni) gl.uniform1i(l, GLX.uni[k]); }
  const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
  return (GLX.progs[name] = { p, U, name });
}
function useP(name, vals) {
  const P = GLX.progs[name]; gl.useProgram(P.p);
  if (vals) for (const k in vals) { const u = P.U[k]; if (!u) continue; const v = vals[k]; switch (u.t) { case gl.FLOAT: gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; default: gl.uniform1i(u.l, v); } }
  return P;
}
function makeTex(w, h, o = {}) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); const ifmt = o.ifmt ?? gl.RGBA8, fmt = o.fmt ?? gl.RGBA, type = o.type ?? gl.UNSIGNED_BYTE;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, o.data ?? null);
  const f = o.linear ? gl.LINEAR : gl.NEAREST, wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
  return { t, w, h, ifmt, fmt, type };
}
const depthTex = (w, h) => makeTex(w, h, { ifmt: gl.DEPTH_COMPONENT24, fmt: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT });
/* 離屏目標：fmts 是每張顏色附件的種類（'8' 或 'h' 半精度浮點），depth 為真時附一張可以取樣的深度貼圖 */
function makeRT(w, h, fmts = '8', depth = false, linear = true) {
  const fb = gl.createFramebuffer(), tex = [...fmts].map((f) => (f === 'h' && GLX.half ? makeTex(w, h, { linear, ifmt: gl.RGBA16F, type: gl.HALF_FLOAT }) : makeTex(w, h, { linear }))); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0)); let z = null;
  if (depth) { z = depthTex(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z.t, 0); }
  gl.drawBuffers(tex.length ? tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); if (!tex.length) gl.readBuffer(gl.NONE);
  return { fb, tex, t: tex[0], z, w, h };
}
function freeRT(r) { if (!r) return; for (const t of r.tex) gl.deleteTexture(t.t); if (r.z) gl.deleteTexture(r.z.t); gl.deleteFramebuffer(r.fb); }
function bindRT(r) { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null); if (r) gl.viewport(0, 0, r.w, r.h); else gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); }
function bindT(unit, tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex ? tex.t ?? tex : null); }
const fullTri = () => { gl.bindVertexArray(GLX.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

/* 頂點陣列：attrs = [[位置, 分量數, 位移(浮點數)], …] */
function vbo(data, usage) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage ?? gl.STATIC_DRAW); return b; }
function attr(buf, stride, list, div = 0) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [i, n, o] of list) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(i, div); } }
function ibo(idx) { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); return b; }

/* ───────── 著色器共用片段 ───────── */
const VS_FULL = `out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const GLSL = `
uniform sampler2D uPal,uNoise,uHgt,uShadow,uRip;
float bayer(vec2 q){ivec2 p=ivec2(q)&3;int i=p.x+p.y*4;const float b[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);return (b[i]+.5)/16.;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec4 nz(vec2 p){return texture(uNoise,p/256.);}
/* 色階：s 是 0..1 的明暗，抖動後取整，落在 8 個顏色之一 */
vec3 rampC(int m,float s,float d){return texelFetch(uPal,ivec2(int(clamp(s*8.+(d-.5)*.62,0.,7.99)),m),0).rgb;}
vec3 rampF(int m,float s){float x=clamp(s*8.-.5,0.,7.);int i=int(x);return mix(texelFetch(uPal,ivec2(i,m),0).rgb,texelFetch(uPal,ivec2(min(i+1,7),m),0).rgb,x-float(i));}
/* 海床高度圖：回傳該處的水深（正值） */
vec2 mapUV(vec2 p){return (p-vec2(${MAP.x}.,${MAP.z}.))/vec2(${MAP.w}.,${MAP.h}.);}
/* 高度圖只到 z = −420；沙灘最遠那一頭（z < −1000）再過去就是外海 */
float depthAt(vec2 p){float d=-texture(uHgt,mapUV(p)).r;return mix(d,max(d,90.),smoothstep(-1000.,-1300.,p.y));}
/* 離岸多遠：岸線外是正的 */
float shoreAt(vec2 p){float d=texture(uHgt,mapUV(p)).g;return mix(d,max(d,200.),smoothstep(-1000.,-1300.,p.y));}
/* 海面高度：六道長短不一的波，近岸變淺就變小；再加上沖上沙灘的那一下 */
float shoal(vec2 p){return clamp(depthAt(p)/46.,.08,1.);}
float swash(vec2 p,float d){return exp(-max(d,0.)/9.)*(1.5*sin(uT.x*.85+p.x*.031+p.y*.017)+.7*sin(uT.x*1.37-p.x*.052));}
float waves(vec2 p){float h=0.;for(int i=0;i<6;i++){vec4 w=uSw[i];float s=sin(dot(p,w.xy)-w.z);h+=w.w*(s+.3*(s*s-.5));}return h;}
vec2 waveG(vec2 p){vec2 g=vec2(0.);for(int i=0;i<6;i++){vec4 w=uSw[i];float a=dot(p,w.xy)-w.z;g+=w.xy*w.w*cos(a)*(1.+.6*sin(a));}return g;}
float seaH(vec2 p){float d=depthAt(p);return waves(p)*clamp(d/46.,.08,1.)+swash(p,d);}
/* 水的顏色：六個深度的顏色之間內插 */
vec3 watC(float y){float d=max(-y,0.);vec3 c=uWat[0].rgb;for(int i=0;i<5;i++)c=mix(c,uWat[i+1].rgb,clamp((d-uWat[i].a)/(uWat[i+1].a-uWat[i].a),0.,1.));return c;}
float sunAt(float y){return y>0.?1.:exp(y*uWatP.z);}
float ambAt(float y){return y>0.?1.:exp(y*uWatP.w);}
vec3 tintAt(float y){return mix(vec3(1.),vec3(.52,.80,1.05),y>0.?0.:1.-exp(y/300.));}
float linZ(float d){return 2.*uPass.w*uPass.z/((uPass.w+uPass.z)-(d*2.-1.)*(uPass.w-uPass.z));}
/* 這個像素往前看的方向（往前一單位深度） */
vec3 rayDir(vec2 fc){vec2 a=(fc-uBas.zw)/uCam.w;return vec3(a.x,a.y*uBas.y-uBas.x,-a.y*uBas.x-uBas.y);}
/* 影子：從光的方向看過去有沒有東西擋住 */
float shadowAt(vec3 P,float d){if(uShP.z<.5)return 1.;vec4 q=uShM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;
  vec2 o=(vec2(d,fract(d*7.3))-.5)*uShP.y*2.2;float z=texture(uShadow,s.xy+o).r;return z<s.z-uShP.w?1.-uShP.x:1.;}
/* 沙地用的柔和影子：看周圍九格有幾格被擋住，邊緣是平順的漸層，不會冒出網點 */
float shadowS(vec3 P){if(uShP.z<.5)return 1.;vec4 q=uShM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;
  vec2 R=vec2(1024.,896.),t=s.xy*R-.5,i=floor(t),f=t-i;float a=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){float wx=x<0?1.-f.x:x>1?f.x:1.,wy=y<0?1.-f.y:y>1?f.y:1.;a+=wx*wy*step(s.z-uShP.w*1.4,texelFetch(uShadow,ivec2(i)+ivec2(x,y),0).r);}return 1.-uShP.x*(1.-a/9.);}
/* 陽光在水裡織成的光網 */
float caustic(vec2 w){float cs=mix(17.,29.,uGl.w);vec2 b1=vec2(nz(w*.30+uT.x*1.1).b,nz(w*.30+vec2(90.,20.)-uT.x*.9).b)-.5,b2=vec2(nz(w*1.05+uT.x*2.3).b,nz(w*1.05+vec2(40.,70.)-uT.x*1.9).b)-.5;vec2 cw=(w+b1*34.+b2*cs*1.15)/cs,ci=floor(cw),cf=cw-ci;float f1=9.,f2=9.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),h=hash2(ci+g);h=.5+.38*sin(uT.x*(.7+h.yx*.8)+h*6.283);float d=length(g+h-cf);if(d<f1){f2=f1;f1=d;}else f2=min(f2,d);}
  return smoothstep(.17,.03,f2-f1)*(.22+.78*smoothstep(.40,.62,nz(w*.62+vec2(uT.x*1.6,9.)).b))*mix(1.,.5,uGl.w);}
`;
/* 物件打光：回傳顏色。nrm 世界法線、P 世界座標、m 材質、k 明暗倍率、e 自發光 */
const GLSL_LIT = `
float gDit=1.,gSm=0.; // 網點的強弱：大片的地形用得少，畫面才乾淨；gSm 是兩階顏色之間再分幾小階，沙地用它才會柔和
vec3 lit(vec3 N,vec3 P,int m,float k,float e,float ao,vec2 dc){
  float d=.5+(bayer(dc)-.5)*gDit,y=P.y,up=N.y*.5+.5;
  // 天氣只影響海面和淺處：越往下，光越接近平常的海；陽光進水後會折射，方向也比較直
  float wd=y>0.?0.:.86*(1.-exp(y/170.)),aI=mix(uAmb.a,.49,wd),sI=mix(uSun.w,.57,wd);vec3 aT=mix(uAmb.rgb,vec3(.86,.97,1.04),wd),sT=mix(uSunC.rgb,vec3(1.10,1.03,.86),wd),sd=y<0.?uSunW.xyz:uSun.xyz;
  float A=aI*ambAt(y)*(mix(.52,y<0.?1.02:1.12,up)+(y<0.?.38*max(N.z,0.):0.))*ao;
  float sh=gSm>0.?shadowS(P+N*2.2):shadowAt(P+N*1.6,d),nl=max(dot(N,sd),0.);
  float S=sI*sunAt(y)*nl*sh*mix(.6,1.,ao)*(y<0.?.70:1.);
  if(y<2.&&y>-330.&&uWatQ.x>.01){vec2 cp=P.xz-uSun.xz/uSun.y*P.y;S+=caustic(cp)*uWatQ.x*exp(y/150.)*max(N.y+.15,0.)*sh*smoothstep(3.,-8.,y);}
  vec3 V=normalize(uCam.xyz-P);float rim=pow(1.-max(dot(N,V),0.),2.6)*max(N.y+.35,0.);
  A+=rim*aI*.34*ambAt(y);
  vec3 pl=vec3(0.);float pt=0.;int np=int(uWatQ.w);for(int i=0;i<np;i++){vec3 q=uPL[i].xyz-P;float r=length(q),a=max(1.-r/uPL[i].w,0.);a*=a*(.35+.65*max(dot(N,q/max(r,.1)),0.));pl+=uPC[i].rgb*a;pt+=a*max(uPC[i].r,max(uPC[i].g,uPC[i].b));}
  float s=(A+S+pt)*k,t=A+S+pt+1e-4;
  vec3 tint=((aT*A+sT*S)*tintAt(y)+pl)/t;
  vec3 c=(gSm>0.?rampF(m,floor(s*8.*gSm+d)/(8.*gSm)):rampC(m,s,d))*tint;c+=uT.z*vec3(.32,.38,.48)*max(N.y,0.)*exp(min(y,0.)/160.);
  return mix(c,rampC(m,.47,d),e);}
/* 水面以上與以下分兩次畫：這一次不該看到的部分丟掉 */
bool cutSea(vec3 P){if(uPass.x>2.5)return false;float h=abs(P.y)<26.?seaH(P.xz):0.;return uPass.x<.5?P.y>h+.4:P.y<h-.4;}
`;

/* 和森林共用同一張畫布 */
function initGL(ctx, half) {
  gl = ctx; GLX.half = half;
  GLX.empty = gl.createVertexArray(); FRAME.buf = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, FRAME.buf); gl.bufferData(gl.UNIFORM_BUFFER, FRAME.d.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, FRAME.buf);
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); return true;
}
function buildSharedTextures() {
  const p = new Uint8Array(RAMP_COUNT * 8 * 4); RAMPS.forEach((r, m) => r.forEach((h, i) => { const c = hex3(h), k = (m * 8 + i) * 4; p[k] = c[0] * 255 + 0.5; p[k + 1] = c[1] * 255 + 0.5; p[k + 2] = c[2] * 255 + 0.5; p[k + 3] = 255; }));
  GLX.pal = makeTex(8, RAMP_COUNT, { data: p });
  // 雜訊：r、g 白雜訊（平滑過），b 多層雲霧，a 細胞
  const N = 256, d = new Uint8Array(N * N * 4), per = (x, y, f, s) => { const q = N / f, xi = Math.floor(x / q), yi = Math.floor(y / q); let fx = x / q - xi, fy = y / q - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const h = (i, j) => hash2(mod(i, f), mod(j, f), s); return lerp(lerp(h(xi, yi), h(xi + 1, yi), fx), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), fx), fy); };
  const C = 16, cs = N / C; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4; d[k] = hash2(x, y, 1) * 255; d[k + 1] = per(x, y, 64, 2) * 255; let v = 0, a = 0.5; for (let o = 0, f = 6; o < 5; o++, f *= 2, a *= 0.5) v += a * per(x, y, f, 10 + o); d[k + 2] = clamp((v / 0.97 - 0.5) * 1.5 + 0.5) * 255;
    let m = 9; const cx = Math.floor(x / cs), cy = Math.floor(y / cs); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = mod(cx + i, C), gy = mod(cy + j, C), q = Math.hypot(cx + i + 0.15 + 0.7 * hash2(gx, gy, 5) - x / cs, cy + j + 0.15 + 0.7 * hash2(gx, gy, 6) - y / cs); if (q < m) m = q; } d[k + 3] = clamp(m) * 255;
  }
  GLX.noise = makeTex(N, N, { data: d, linear: true, repeat: true }); GLX.noiseD = d; GLX.dummyZ = depthTex(1, 1);
  // 給程式端用的同一張雲霧雜訊（和著色器的 nz(p).b 一致），海草才會長在藻床上
  GLX.cloud = (x, y) => { x -= 0.5; y -= 0.5; const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, q = (i, j) => d[(mod(yi + j, N) * N + mod(xi + i, N)) * 4 + 2] / 255; return lerp(lerp(q(0, 0), q(1, 0), fx), lerp(q(0, 1), q(1, 1), fx), fy); };
}
