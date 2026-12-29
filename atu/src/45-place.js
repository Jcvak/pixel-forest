/* ───────── 牠站在哪裡 ─────────
   著色器裡和場地有關的部分。這一頁是室內棚拍；放進森林時換成 src/fur/45-place.js（地面、樹影、霧、水線、被草擋住）。
   glsl 給每個著色器用，frag 只給上色的那一段 */
const PLACE = { ubo: 0, frag: '', glsl: `const float uFloor=0.,uGlint=1.;
vec3 tone(vec3 c){c*=uExpo;c=c*(1.+c*.12)/(1.+c*.62);c=clamp(c,0.,1.);return pow(c,vec3(1./2.2));}
float sunAt(vec3 P){return 1.;}
#define DONE(c,P,a) vec4(tone(c),a)
/* 眼裡的亮光：方格窗戶 */
float glint(vec2 q){return smoothstep(.235,.20,abs(q.x))*smoothstep(.255,.22,abs(q.y))*smoothstep(.0,.03,abs(q.x))*smoothstep(.0,.03,abs(q.y+.03));}` };
