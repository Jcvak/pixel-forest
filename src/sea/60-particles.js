/* ───────── 粒子 ─────────
   氣泡、血、鱗片、墨汁、揚沙、水花都是一顆顆的點，和其他東西一起畫進像素畫面，所以會被岩石擋住、也會被海水染色 */
const SHAPE = { DOT: 0, BUBBLE: 1, PUFF: 2, GLINT: 3, GLOW: 4 };
const Fx = {
  N: 3000, n: 0, P: null, d: null, buf: null, vao: null, quiet: 0,
  init() { this.P = Array.from({ length: this.N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 1, s0: 1, s1: 1, m: 0, k: 0, sh: 0, a: 1, g: 0, dr: 1, e: 0, w: 0 })); this.d = new Float32Array(this.N * 9); this.buf = vbo(this.d, gl.DYNAMIC_DRAW); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); attr(this.buf, 9, [[0, 3, 0], [1, 4, 3], [2, 2, 7]]); gl.bindVertexArray(null); compileProg('part', VS_PART, GLSL_M + FS_PART); compileProg('puff', '#define PUFFS\n' + VS_PART, GLSL_M + FS_PUFF); compileProg('snow', VS_SNOW, GLSL_M + FS_PART); compileProg('glow', VS_GLOW, FS_GLOW); compileProg('rain', VS_RAIN, FS_RAIN); compileProg('flake', VS_FLAKE, FS_FLAKE); },
  add(x, y, z, vx, vy, vz, T, m, sh, s0, s1 = s0, o) { if (this.n >= this.N) return null; const p = this.P[this.n++]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.T = T; p.m = m; p.sh = sh; p.s0 = s0; p.s1 = s1; p.k = 0; p.a = 1; p.g = 0; p.dr = 0.6; p.e = 0; p.w = 0; if (o) Object.assign(p, o); return p; },
  step(dt) {
    const P = this.P, cur = Weather.now * 1.6; for (let i = 0; i < this.n; i++) {
      const p = P[i]; p.t += dt; if (p.t >= p.T) { this.kill(i--); continue; } const dr = Math.exp(-p.dr * dt); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.g * dt;
      if (p.sh === 1) { p.x += (Math.sin(p.t * 5 + p.w) * 5 + cur * Math.exp(p.y / 160)) * dt; p.z += Math.cos(p.t * 4 + p.w) * 3 * dt; if (p.y > -1.5) { if (R() < 0.3) Ripple.add(p.x, p.z, 5, 0.25); this.kill(i--); continue; } } else if (p.y < 0) p.x += cur * Math.exp(p.y / 200) * dt * 1.5;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.w === 99 && p.y < 0 && p.vy < 0) { if (R() < 0.35) Ripple.add(p.x, p.z, 5, 0.5); this.kill(i--); }
    }
  },
  kill(i) { const a = this.P[i], l = --this.n; this.P[i] = this.P[l]; this.P[l] = a; },
  upload() { const d = this.d, P = this.P; let o = 0, n = 0; this.puff = false; for (let i = 0; i < this.n; i++) { const p = P[i]; if (p.y > CAM.y + 420 || p.y < CAM.y - 900) continue; const u = p.t / p.T, f = p.sh === 2 || p.sh === 4 ? Math.min(1, u * 9) * (1 - u) : u > 0.75 ? (1 - u) * 4 : 1; if (p.sh === 2) this.puff = true; d[o++] = p.x; d[o++] = p.y; d[o++] = p.z; d[o++] = p.m; d[o++] = p.k; d[o++] = lerp(p.s0, p.s1, Math.pow(u, 0.55)); d[o++] = p.sh; d[o++] = f * p.a; d[o++] = p.e; n++; } for (const c of Food.L) { if (n >= this.N || c.y > CAM.y + 420 || c.y < CAM.y - 500) continue; const mt = c.k === 'meat'; d[o++] = c.x; d[o++] = c.y; d[o++] = c.z; d[o++] = mt ? M.blood : M.cOrange; d[o++] = mt ? 0.35 : 0.3; d[o++] = c.s * (mt ? 1 : 0.9); d[o++] = 0; d[o++] = 1; d[o++] = 0; n++; } this.live = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, o)); } },
  puffs(air) { if (!this.puff) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); useP('puff', { uAir: air ? 1 : 0 }); bindT(8, RT.sea.z); bindT(9, RT.air.z); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS, 0, this.live); gl.disable(gl.BLEND); },
  draw() { if (!this.live) return; useP('part'); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS, 0, this.live); },
  /* ── 常用的效果 ── */
  blood(x, y, z, k = 1) { const n = Math.round(7 + k * 13); for (let i = 0; i < n; i++) this.add(x + R.range(-3, 3) * k, y + R.range(-3, 3) * k, z + R.range(-2, 3), R.range(-13, 13) * k, R.range(-8, 11) * k, R.range(-7, 7), R.range(3.4, 8) * (0.7 + k * 0.3), M.blood, 2, 2.4, R.range(8, 17) * (0.6 + 0.4 * k), { a: 0.95, k: R.range(-0.1, 0.25), dr: 1.1 }); if (typeof Life !== 'undefined') Life.smell(x, y, z, k); },
  scales(x, y, z, n, m = M.silver) { for (let i = 0; i < n; i++) this.add(x + R.range(-4, 4), y + R.range(-4, 4), z + R.range(-3, 3), R.range(-16, 16), R.range(-10, 12), R.range(-10, 10), R.range(2.5, 6), m, 3, 1, 1, { g: 3, dr: 1.6, k: 0.5, w: R() * 9 }); },
  bubbles(x, y, z, n, sp = 4, sz = 1) { for (let i = 0; i < n; i++) { const s = R.range(0.8, 2.4) * sz; this.add(x + R.range(-sp, sp), y + R.range(-sp, sp), z + R.range(-sp, sp) * 0.6, R.range(-4, 4), 0, R.range(-3, 3), R.range(4, 9), M.foam, 1, s, s * 1.25, { g: -(14 + s * 8), dr: 1.1, w: R() * 50, k: 0.05 }); } },
  sand(x, y, z, n, sp = 5, m = M.sand) { for (let i = 0; i < n; i++) this.add(x + R.range(-sp, sp), y + R.range(0, 2), z + R.range(-sp, sp), R.range(-9, 9), R.range(1, 9), R.range(-7, 7), R.range(1.4, 3.6), m, 2, 2, R.range(6, 12), { a: 0.7, dr: 1.6, k: R.range(-0.15, 0.1) }); },
  ink(x, y, z, k = 1) { for (let i = 0; i < 26 * k; i++) this.add(x + R.range(-3, 3), y + R.range(-3, 3), z + R.range(-3, 3), R.range(-12, 12), R.range(-6, 10), R.range(-8, 8), R.range(4, 9), M.ink, 2, 3, R.range(14, 26) * (0.6 + 0.4 * k), { a: 1, dr: 1.1 }); },
  splash(x, z, k = 1) { if (Math.abs(x - CAM.px) > 800) return; Ripple.add(x, z, 7 + k * 9, -1.6 * k); const y = Waves.h(x, z), n = Math.round(8 + 26 * k); for (let i = 0; i < n; i++) { const a = R() * TAU, s = R.range(4, 20) * Math.sqrt(k); this.add(x + Math.cos(a) * 2 * k, y + 0.5, z + Math.sin(a) * 2 * k, Math.cos(a) * s, R.range(16, 62) * Math.sqrt(k), Math.sin(a) * s, 3, M.foam, 0, R.range(0.7, 1.7), 1, { g: 92, dr: 0.25, w: 99, k: R.range(-0.2, 0.1) }); } Sound.at('splash', x, y, z, 0.25 + k * 0.5); },
  spark(x, y, z, n, m, sp = 10) { for (let i = 0; i < n; i++) this.add(x, y, z, R.range(-sp, sp), R.range(-sp, sp), R.range(-sp, sp), R.range(0.5, 1.6), m, 3, 1, 1, { e: 1, k: 0.4, dr: 2 }); },
};
const GLSL_PT = `float pz(vec3 P,float s){return s*uCam.w/max(dot(vec3(0.,-uBas.x,-uBas.y),P-vec3(uCam.x,uCam.y*uPass.y,uCam.z)),1.);}`;
const VS_PART = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aK;layout(location=2) in vec2 aA;out vec3 vP;flat out vec4 vK;flat out vec4 vA;
void main(){vP=aP;gl_Position=uVP*vec4(aP,1.);float px=floor(aK.z*uCam.w/max(gl_Position.w,1.)+.5);if(aK.w<1.5||aK.w>2.5)px=max(px,1.);px=clamp(px,1.,72.);
#ifdef PUFFS
  if(gl_Position.w<60.||aK.w<1.5||aK.w>2.5)gl_Position=vec4(2.,2.,2.,1.);
#else
  if(gl_Position.w<60.||aK.w>1.5&&aK.w<2.5||aK.w>3.5||uPass.x>2.5)gl_Position=vec4(2.,2.,2.,1.);
#endif

  vec2 q=(gl_Position.xy/gl_Position.w*.5+.5)*uRes.xy;float odd=mod(px,2.);q=floor(q+(1.-odd)*.5)+odd*.5;gl_Position.xy=(q*uRes.zw*2.-1.)*gl_Position.w;gl_PointSize=px;vK=vec4(aK.xy,px,aK.w);vA=vec4(aA,hash(floor(aP.xz*3.)+aK.y*77.),0.);}`.replace('void main', 'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nvoid main');
const FS_PART = `in vec3 vP;flat in vec4 vK;flat in vec4 vA;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;${GLSL}${GLSL_LIT}
void main(){if(cutSea(vP))discard;vec2 fc=gl_FragCoord.xy,c=gl_PointCoord*vK.z,h=c-vK.z*.5;float b=bayer(fc),e=vA.y,k=1.+vK.y,al=vA.x;int s=int(vK.w+.5);
  if(s==1){if(vK.z<2.5){k+=.2;}else{float r=length(h);if(r>vK.z*.5)discard;bool rim=r>vK.z*.5-1.15,hi=c.x<vK.z*.5&&c.y<vK.z*.5&&r>vK.z*.18&&r<vK.z*.36;if(!rim&&!hi)discard;k=hi?1.5:.72;}}
  else if(s==3){float f=step(.35,sin(uT.x*13.+vA.z*60.+vP.y*.8));k=mix(.62,1.75,f);e*=.4+.6*f;if(al<.5&&al<b)discard;}
  else if(al<b)discard;
  vec3 N=vec3(0.,.72,.69);vec3 col=lit(N,vP,int(vK.x+.5),max(k,.05),e,1.,fc);o0=vec4(col,1.);o1=vec4(0.,0.,e,.5);}`;
/* 雲霧：血、墨汁、揚起的沙、鯨魚噴的水霧。濃淡分成幾階，一層層疊起來，中間濃、邊緣淡 */
const FS_PUFF = `in vec3 vP;flat in vec4 vK;flat in vec4 vA;out vec4 o;uniform sampler2D uA,uB;uniform float uAir;${GLSL}${GLSL_LIT}
void main(){vec2 fc=gl_FragCoord.xy,c=gl_PointCoord*vK.z,h=c-vK.z*.5;bool wet=vP.y<0.,cam=uCam.y<0.;if(cam&&!wet)discard;
  float w=dot(vec3(0.,-uBas.x,-uBas.y),vP-uCam.xyz);if(linZ(texelFetch(uA,ivec2(fc),0).r)<w-3.)discard;if(uAir>.5&&!cam&&linZ(texelFetch(uB,ivec2(fc),0).r)<w-3.)discard;
  float r=length(h)/(vK.z*.5);vec2 q=floor(c)+floor(vA.z*200.);float n=nz(q*2.1+uT.x*1.3).b,a=vA.x*smoothstep(1.,.2,r+(n-.5)*.8);a=floor(a*4.+.5+(bayer(fc)-.5)*.3)/4.*.62;if(a<.02)discard;
  float k=1.+vK.y+(n-.5)*.5-r*.10;vec3 col=lit(vec3(0.,.72,.69),vP,int(vK.x+.5),max(k,.05),0.,1.,fc);
  if(wet){float L=max(length(vP-uCam.xyz)*(cam?1.-uGl.y/max(w,1.):vP.y/(vP.y-uCam.y))-(cam?uWatP.y:40.),0.);vec3 T=exp(-L*uWatP.x*vec3(1.75,1.,.80));col=col*T+watC(vP.y)*(1.-T);if(!cam)a*=mix(.22,.85,smoothstep(0.,.5,uGl.w));}
  o=vec4(col,a);}`;
/* 海中懸浮物：陽光裡的微塵，稀稀落落幾顆，水才清澈。位置由編號直接算出來，繞著鏡頭循環 */
const VS_SNOW = `out vec3 vP;flat out vec4 vK;flat out vec4 vA;uniform vec4 uSn;float h1(float n){return fract(sin(n*127.1+11.7)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 box=vec3(760.,460.,460.),r=vec3(h1(i),h1(i+.37),h1(i+.71));vec3 q=r*box+vec3(sin(uT.x*.21+i)*7.+uT.x*uSn.x*(.6+r.z*.6),-uT.x*uSn.y*(.5+r.x),cos(uT.x*.17+i*2.)*6.);
  vec3 c=vec3(uCam.x,uCam.y,uCam.z-uGl.y-box.z*.5+20.);if(uGl.w>.02)c=vec3(uCam.x,-box.y*.5,-34.);vP=c+mod(q-c,box)-box*.5;if(vP.y>-2.)vP.y=-9999.;gl_Position=uVP*vec4(vP,1.);float px=r.y>.93?2.:1.;gl_PointSize=px;vec2 p=(gl_Position.xy/gl_Position.w*.5+.5)*uRes.xy;gl_Position.xy=((floor(p)+(px>1.?0.:.5))*uRes.zw*2.-1.)*gl_Position.w;vK=vec4(uSn.w,-.42+r.x*.5,px,0.);vA=vec4(uSn.z*(.35+.65*r.z),0.,0.,0.);}`;
/* 光暈：會發光的東西周圍那一圈，直接加到合成好的畫面上 */
const Glow = { L: [], pl: [], add(x, y, z, r, c, a = 1) { this.L.push([x, y, z, r, c[0] * a, c[1] * a, c[2] * a]); }, light(x, y, z, r, c, a = 1) { this.add(x, y, z, r * 0.42, c, a * 0.5); this.pl.push([x, y, z, r, c[0] * a, c[1] * a, c[2] * a, (x - CAM.px) ** 2 + (y - CAM.y) ** 2]); }, begin() { this.L.length = 0; this.pl.length = 0; },
  fill() { const P = this.pl; if (P.length > 8) P.sort((a, b) => a[7] - b[7]); const n = CAM.dep > 260 || Weather.env.stars > 0.3 ? Math.min(8, P.length) : 0; for (let i = 0; i < n; i++) { setF('uPL', P[i][0], P[i][1], P[i][2], P[i][3], i); setF('uPC', P[i][4], P[i][5], P[i][6], 0, i); } return n; },
  draw() { const n = Math.min(this.L.length, 200); if (!n) return; const d = new Float32Array(n * 7); for (let i = 0; i < n; i++) d.set(this.L[i], i * 7); if (!this.buf) { this.buf = vbo(new Float32Array(1400), gl.DYNAMIC_DRAW); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao); attr(this.buf, 7, [[0, 4, 0], [1, 3, 4]]); } gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); useP('glow'); bindT(8, RT.sea.z); bindT(9, RT.air.z); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND); } };
const VS_GLOW = `layout(location=0) in vec4 aP;layout(location=1) in vec3 aC;flat out vec4 vC;flat out vec2 vO;out vec3 vP;void main(){vec4 p=uVP*vec4(aP.xyz,1.);float s=clamp(aP.w*2.*uCam.w/max(p.w,1.),2.,160.);gl_PointSize=s;gl_Position=p;vP=aP.xyz;float y=min(aP.y,0.),D=max(length(aP.xyz-uCam.xyz)-uWatP.y,0.);vC=vec4(aC*(aP.y<0.?exp(-D*uWatP.x*.7):1.),p.w);vO=vec2(s,aP.y);if(p.w<30.)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_GLOW = `flat in vec4 vC;flat in vec2 vO;in vec3 vP;out vec4 o;uniform sampler2D uA,uB;${GLSL}
void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float z=linZ(texelFetch(uA,ivec2(gl_FragCoord.xy),0).r);float vis=smoothstep(vC.w-14.,vC.w-4.,z);if(vO.y>0.)vis=smoothstep(vC.w-14.,vC.w-4.,linZ(texelFetch(uB,ivec2(gl_FragCoord.xy),0).r));float a=pow(1.-r,2.2);a=floor(a*7.+bayer(gl_FragCoord.xy)*.9)/7.;o=vec4(vC.rgb*a*vis*.62,0.);}`;
/* 雨：真的在整個空間裡落下。每一滴有自己的位置與落點，離鏡頭太近的不畫，俯視時就不會像一面簾子 */
const VS_RAIN = `uniform vec4 uRn;flat out float vA;out vec3 vP;float h1(float n){return fract(sin(n*91.7+3.1)*47453.5453);}
void main(){int i=gl_VertexID/2;float n=float(i),e=float(gl_VertexID&1);vec3 box=vec3(1500.,340.,1500.);float sp=1.+h1(n+.3)*.35;vec3 r=vec3(h1(n),h1(n+.57),h1(n+.83));float fall=uT.x*uRn.x*sp/box.y+r.y,cy=floor(fall),f=1.-fract(fall);vec2 cc=vec2(h1(n+cy*3.7),h1(n+cy*5.3+.5));
  float zN=uCam.z-120.,wz=r.z*r.z*.62+r.z*.38;vec3 P=vec3(uCam.x+(cc.x-.5)*mix(620.,2600.,wz),f*box.y,zN-wz*1500.);if(uGl.w>.02){P.z=mix(P.z,-34.+(cc.y-.5)*1000.,smoothstep(0.,.35,uGl.w));P.x=uCam.x+(cc.x-.5)*mix(2000.,1300.,uGl.w);}
  vec3 v=vec3(uRn.y,-1.,0.);P-=v*P.y*0.;P.x+=uRn.y*(box.y-P.y)*.0;P+=vec3(uRn.y,0.,0.)*(box.y-P.y);float len=mix(9.,15.,r.x);vec3 Q=P-v*len*e;vP=Q;gl_Position=uVP*vec4(Q,1.);float D=gl_Position.w;vA=(D<150.?0.:smoothstep(150.,330.,D))*exp(-D/1500.)*uRn.z*step(h1(n+7.7),uRn.w);if(vA<.02)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_RAIN = `flat in float vA;in vec3 vP;out vec4 o;uniform sampler2D uD;${GLSL}
void main(){vec2 fc=gl_FragCoord.xy;if(vP.y<seaH(vP.xz))discard;float z=linZ(texelFetch(uD,ivec2(fc),0).r);vec3 q=vP-uCam.xyz;float w=dot(vec3(0.,-uBas.x,-uBas.y),q);if(w>z)discard;vec3 G=uCam.xyz+rayDir(fc)*uGl.y;if(G.y<waves(G.xz)*.9)discard;o=vec4(mix(uHaz.rgb,vec3(.86,.93,1.),.55)*(uAmb.a*1.25+uT.z*.6),vA);}`;
/* 雪：和雨同一套辦法，但每一片都固定在世界裡，左右移動鏡頭時才不會跟著走 */
const VS_FLAKE = `uniform vec4 uRn;flat out vec2 vA;out vec3 vP;float h1(float n){return fract(sin(n*91.7+3.1)*47453.5453);}
void main(){float n=float(gl_VertexID),H=330.,sp=.7+h1(n+.3)*.6,fall=uT.x*uRn.x*sp/H+h1(n+.57),cy=floor(fall),f=1.-fract(fall),wz=h1(n+.83);wz=wz*wz*.62+wz*.38;float W=mix(mix(620.,2600.,wz),1700.,uGl.w);
  vec3 P=vec3(h1(n+cy*3.7)*W+uRn.y*(1.-f)*H+sin(uT.x*.9*sp+n)*10.,f*H,uCam.z-120.-wz*1500.);if(uGl.w>.02)P.z=mix(P.z,-34.+(h1(n+cy*5.3+.5)-.5)*1000.,smoothstep(0.,.35,uGl.w));P.z+=cos(uT.x*.8*sp+n*1.7)*8.;P.x=uCam.x+mod(P.x-uCam.x,W)-W*.5;
  vP=P;gl_Position=uVP*vec4(P,1.);float D=gl_Position.w;vA=vec2((D<150.?0.:smoothstep(150.,260.,D))*mix(1.,.55,smoothstep(500.,1400.,D)),n);float px=D<520.&&h1(n+7.7)>.35?2.:1.;gl_PointSize=px;vec2 q=floor((gl_Position.xy/D*.5+.5)*uRes.xy)+(px>1.?0.:.5);gl_Position.xy=(q*uRes.zw*2.-1.)*D;if(vA.x<.02)gl_Position=vec4(2.,2.,2.,1.);}`;
const FS_FLAKE = `flat in vec2 vA;in vec3 vP;out vec4 o;uniform sampler2D uD;${GLSL}
void main(){vec2 fc=gl_FragCoord.xy;if(vP.y<seaH(vP.xz)+1.)discard;vec3 q=vP-uCam.xyz;if(dot(vec3(0.,-uBas.x,-uBas.y),q)>linZ(texelFetch(uD,ivec2(fc),0).r))discard;vec3 G=uCam.xyz+rayDir(fc)*uGl.y;if(G.y<waves(G.xz)*.9)discard;o=vec4(vec3(1.)*(uAmb.a*1.3+uSun.w*.7+uT.z*.5)*mix(uAmb.rgb,vec3(1.),.6),vA.x*.92);}`;
function drawFlakes() { const E = Weather.env, n = Math.round(2300 * E.snow * Land.share() * Math.min(1.3, FX.dust)); if (n < 4 || !(CAM.dep < 80)) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); useP('flake', { uRn: [30, Weather.now * 2.2, 0, 0] }); bindT(11, RT.air.z); gl.bindVertexArray(GLX.empty); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND); }
function drawSnow() { useP('snow', { uSn: [2 + Weather.now * 4, 1.5, 0.4 * FX.dust, M.jelly] }); gl.bindVertexArray(GLX.empty); gl.drawArrays(gl.POINTS, 0, CAM.e > 0.02 ? 90 : 220); }
function drawRain() { const E = Weather.env; if (E.rain < 0.02 || !(CAM.dep < 80)) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); useP('rain', { uRn: [640, Weather.now * 0.34, 0.84, clamp(E.rain * 1.1)] }); bindT(11, RT.air.z); gl.bindVertexArray(GLX.empty); gl.drawArrays(gl.LINES, 0, Math.round(5200 * E.rain * Land.share()) * 2); gl.disable(gl.BLEND); }
