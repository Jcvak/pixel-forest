/* ───────── 給海用的窗口 ─────────
   海的程式（src/sea/）整份包在自己的範圍裡，名字和森林的互不相干；需要森林的東西時，一律從這裡拿 */
const Land = {
  view: VIEW, fine: GLSL_FINE + GLSL_ROUND, round: Round, cam: CAM, prefs: Prefs, ui: null, sign: Sign, fade: () => (FX.fade ?? 1) * Room.dim,
  windDir: () => Weather.windDir, cover: () => Weather.acc.cover, sun: () => Shore.sunSea(), clear: () => Shore.mode === 'sea', lead: () => Shore.sea && !Room.on, share: () => (Shore.mode === 'mix' ? 1 - Shore.wood : 1), vox: DogVox, mat: (k) => M[k], pet: null,
};
Land.ui = {
  get hidden() { return UI.hidden; }, get quiet() { return $('panel').hidden; }, get hinting() { return $('hint').classList.contains('on'); },
  hint: (s, sec) => UI.hint(s, sec), unhint() { $('hint').classList.remove('on'); UI.hintT = 0; }, toast: (s, sec) => UI.toast(s, sec),
};
