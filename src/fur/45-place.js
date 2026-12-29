/* ───────── 毛茸茸的阿土站在森林裡 ─────────
   模型、骨架和毛都用 atu/src/ 的（試驗頁和森林共用同一隻狗）；這個檔案換掉那邊的 45-place.js，
   把棚拍的場地換成森林：樹葉間的光點、雲影和樹影、霧、水線、被草擋住的地方 */
const PLACE = { ubo: 3, glsl: `uniform float uFloor,uGlint;uniform mat4 uW,uShM;
uniform vec4 uGob,uRoot,uShW;uniform sampler2D uGobo,uNoi,uTree,uSeaZ;
/* uW：狗狗身上的座標 → 世界（x、高度、z）。uRoot：腳下的 x、z，以及腳下在樹影圖上的位置。
   uGob：光點和雲的位移、光點多明顯、雲影多深。uShW：樹影多深；海邊改查海那一側的影子圖（往太陽走多遠再查，才不會被自己擋住） */
vec3 tone(vec3 c){c*=uExpo;c=c*(1.+c*.12)/(1.+c*.62);c=clamp(c,0.,1.);return pow(c,vec3(1./2.2));}
float nzF(vec2 p){p=p*256.+.5;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uNoi,(i+f-.5)/256.,0.).b;}
float sunAt(vec3 P){vec3 W=(uW*vec4(P,1.)).xyz;float s=1.;
  if(uGob.w>.01){vec2 q=W.xz*vec2(.55,.42)+uGob.xy*9.;float n=nzF(mat2(.80,.60,-.60,.80)*q/1024.)*.68+nzF(mat2(.45,-.89,.89,.45)*q*2.3/1024.+.37)*.32;s*=mix(1.,smoothstep(.39,.59,n),uGob.w);}
  if(uGob.z>.01)s*=mix(1.,textureLod(uGobo,(uRoot.xy*vec2(.60,.50)+vec2(W.x-uRoot.x,(W.z-uRoot.y)*.4-W.y)+uGob.xy)/256.,0.).r,uGob.z);
  if(uShW.x>.01)s*=1.-textureLod(uTree,uRoot.zw,0.).r*uShW.x;
  if(uShW.y>.01){vec4 q=uShM*vec4(W,1.);vec3 v=q.xyz*.5+.5;v.z-=uShW.y;if(all(lessThan(abs(v-.5),vec3(.49))))s*=mix(.12,1.,step(v.z,textureLod(uSeaZ,v.xy,0.).r));}
  return s;}
#define DONE(c,P,a) land(c,P,a)
/* 眼裡的亮光：戶外是一塊圓圓的天空 */
float glint(vec2 q){return smoothstep(.27,.19,length(q*vec2(1.,.9)))+.35*smoothstep(.13,.08,length(q-vec2(.52,-.42)));}
`, frag: `uniform vec4 uWl,uOcc,uDz,uFogC,uGain;uniform sampler2D uLz,uLit;uniform vec2 uLitS;
#ifdef TOON
layout(location=1) out vec4 oD;
#else
layout(location=1) out vec2 oD;
#endif

/* uWl：水面高度、斜率、怎麼處理水面：0 沒有水，1 只留水面上，2 池塘（水面下淡淡的），3 海（兩邊都留，距離是負的表示在水面上，水色由海那一側套）。uOcc：這塊小畫面在螢幕上的位置，用來查前面的草有多近。uGain：整體亮度、閃電 */
vec4 land(vec3 c,vec3 P,float a){vec3 W=(uW*vec4(P,1.)).xyz;float up=W.y-uWl.x-dot(W.xz-uRoot.xy,uWl.yz);float th=1.;if(up*uWl.w<0.){if(uWl.w<1.5)discard;if(uWl.w<2.5)th=.5*exp(up*.075);} // uWl.w 是 2：池塘裡，水面下的身體淡淡看得見
#ifndef TOON
  if(uOcc.z>0.){float d=1.-clamp(uDz.x+uDz.y*(W.z-uDz.z),.06,.965);if(texelFetch(uLz,ivec2((gl_FragCoord.xy+uOcc.xy)*uOcc.z+uOcc.w),0).r<d)discard;}
#endif
  if(uWl.w>.5)c*=th<1.?vec3(.34,.62,.62):up<0.?mix(vec3(.62,.86,.95),vec3(.40,.72,.86),smoothstep(0.,-14.,up)):mix(vec3(.58,.64,.70),vec3(1.),smoothstep(0.,2.6,up)); // 剛好在水面上的那一圈濕濕的
  vec3 q=tone(c);q=mix(vec3(dot(q,vec3(.3,.59,.11))),q,.74)*uGain.rgb; /* 森林最後會把顏色調豔，先收一點，耳朵和舌頭才不會太紅 */ if(uOcc.z>0.)q+=q*texture(uLit,((gl_FragCoord.xy+uOcc.xy)*uOcc.z+uOcc.w)/uLitS).rgb*.9;q+=q*uGain.a*vec3(.75,.85,1.)*.6;
  float dz=(uWl.w>2.5&&up>=0.?-1.:1.)/gl_FragCoord.w;
#ifdef TOON
  oD=vec4(dz,th,W.z,1.); // 三渲二：擋住牠的草放到最後才比，邊緣才跟著草的格子
#else
  oD=vec2(dz,1.)*th;
#endif
  return vec4(mix(q,uFogC.rgb,uFogC.a)*th,a);}
` };
