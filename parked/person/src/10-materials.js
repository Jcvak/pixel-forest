/* ───────── 材質色階：每種材質 8 階，暗部偏冷、亮部偏暖 ───────── */
const RAMPS = [];
const M = {};
function ramp(name, colors) { M[name] = RAMPS.length; RAMPS.push(colors.split(' ')); }

ramp('none', '#000000 #000000 #000000 #000000 #000000 #000000 #000000 #000000');
// 樹皮與木頭
ramp('bark', '#15111d #251b26 #3b2b2d #573f35 #765a42 #977853 #ba9b6e #dcc394');
ramp('barkDark', '#10121d #1a1d29 #2a2a33 #403c3e #585048 #746756 #94856b #b8a98a');
ramp('birch', '#2a2b3d #45475a #6a6b7b #918f99 #b5b2b3 #d3cfc8 #ebe7da #fbf8ea');
ramp('birchMark', '#12111b #1a1924 #262430 #37333e #4a444b #60585a #796f6b #968a80');
ramp('wood', '#2f1e22 #4f3329 #755036 #9c7148 #c0955f #dbb67d #eed3a2 #faecc9');
// 葉
ramp('leafA', '#0a1e28 #103232 #19493a #29653d #44823a #6ea13c #a5c34b #dde272');
ramp('leafB', '#102c2b #1b4631 #306235 #508237 #7aa33c #a9c148 #d2da62 #f2ee92');
ramp('leafC', '#081a28 #0d2b35 #143f40 #1d5748 #2d724d #478e53 #72ac5d #abcb75');
ramp('leafOrange', '#251421 #452029 #6e302b #9b462b #c5662f #e48e3b #f6bb57 #fde28c');
ramp('leafGold', '#261e1a #46341e #6d5023 #97712a #c19735 #deb949 #f2d66b #fdf0a4');
ramp('pine', '#081823 #0b2530 #11373a #1a4c41 #286346 #3f7d49 #649950 #9ab961');
ramp('farTree', '#142c3c #1b3a48 #244a53 #2f5c5d #407266 #578a6e #78a37a #a0bd8a');
ramp('moss', '#0e231f #173727 #274f2c #3f6d30 #5f8d35 #88ab41 #b4c957 #dbe283');
ramp('ivy', '#0a1f22 #11352c #1c4e33 #306b38 #4c873d #75a548 #a6c35d #d6df88');
// 草與蕨
ramp('grassA', '#0d2328 #143a30 #205433 #347135 #538f37 #7dae3f #afca52 #dfe47c');
ramp('grassB', '#182a26 #27442b #40632e #618432 #8aa43a #b3c14a #d8da68 #f3ee9a');
ramp('grassDry', '#272321 #423a2a #635533 #89763e #ae974d #ceb863 #e6d586 #f8edb4');
ramp('fern', '#0b2126 #113a30 #1b5835 #2f7a3a #519c43 #80bb52 #b3d56d #e2ed9c');
ramp('lily', '#0c2529 #133d38 #1d5943 #307849 #4f9a4e #7bb959 #aed471 #dcea9c');
// 土石
ramp('stone', '#161928 #252a3b #3b4353 #56606b #768186 #99a29f #bdc2b7 #dfe0cf');
ramp('dirt', '#1a141e #2e2228 #483531 #664e3d #85694e #a48663 #c3a57e #dfc7a0');
ramp('mount', '#24344f #304462 #405a78 #54728c #6e8ca1 #8ea7b5 #b1c3c9 #d6dfdd');
// 花
ramp('white', '#45456a #6e6f98 #9aa0c2 #c2c9df #dfe6f0 #f1f5f8 #fbfcfb #ffffff');
ramp('yellow', '#5e331b #8a511c #b6781f #dca025 #f5c638 #fde059 #fff08a #fffbc8');
ramp('pink', '#451c42 #722b5b #a24277 #ce6694 #ec94b3 #f9b9cb #fed8dd #fff0ee');
ramp('violet', '#1f1749 #352772 #513b9c #7255bf #977ada #bba2ec #dccbf7 #f3eafe');
ramp('blue', '#11204a #1b3776 #2b56a3 #437ac8 #6ba0e1 #99c3f0 #c6dff8 #ebf6fe');
ramp('red', '#330d20 #5b1429 #8b1c2c #bb2e2f #e0523a #f27f55 #f9ad80 #fdd7b4');
// 菇
ramp('mushRed', '#300e1e #561525 #841e28 #b32d2b #da4c36 #ee7551 #f7a27c #fcd0b2');
ramp('mushStem', '#362c36 #594a4d #826e65 #a79281 #c9b59d #e3d4bb #f3e9d2 #fdf8e8');
ramp('mushTan', '#2a1a1b #492d25 #6f472f #97653c #bc894f #d9ad6c #edce93 #f9e8c0');
ramp('glow', '#0e3f55 #126a7c #1b9aa0 #30c8ba #62ecd0 #9cf9e0 #ccfff1 #f2fffb');
// 雪、冰、水
ramp('snow', '#56648f #7686b1 #97aacd #b7c8e1 #d4e0ef #e9f0f7 #f7fafc #ffffff');
ramp('ice', '#35547a #507a9f #729fbe #97c0d6 #badae8 #d7ecf3 #ecf7fa #ffffff');
ramp('water', '#0c2338 #12364b #1a4d60 #276a76 #3f8d8f #6bb3ad #a6d8cd #e4f8ee');
ramp('fall', '#2c5a78 #447d98 #66a2b4 #8ec4cd #b4dde0 #d4eff0 #eefafa #ffffff');
// 動物
ramp('rabbit', '#251719 #3f2b28 #604538 #85634b #a98464 #c8a482 #e2c6a6 #f5e3cc');
ramp('rabbitGrey', '#1f212c #343743 #505460 #717680 #959a9d #b6bab8 #d4d6cf #eeeee3');
ramp('cream', '#53454f #7f6b71 #a7938f #cbb8ae #e6d8ca #f4ebde #fcf7ee #ffffff');
ramp('deer', '#29141d #492526 #74412d #9e6039 #c0814c #daa269 #edc592 #f9e3c0');
ramp('dark', '#0b0911 #15111a #221c25 #342b31 #494041 #625654 #7f6f6a #a19188');
ramp('fox', '#2f121d #592021 #8b3721 #ba5423 #de7730 #f19a48 #fabf72 #fee3ac');
ramp('squirrel', '#281018 #491c1d #733121 #9e4c29 #c36b37 #de8f50 #f0b378 #fad8ac');
ramp('spine', '#171115 #2a1f22 #45342f #654d3f #886b53 #aa8d6e #ccb292 #e7d4ba');
ramp('frog', '#0d261d #174524 #286a2b #429032 #69b33d #98cf51 #c8e575 #eef6b0');
ramp('drake', '#081f2d #0c363f #10524e #187258 #2c9461 #55b56f #8fd189 #cbe9b3');
ramp('duckGrey', '#2f303b #4d4e5b #70727f #96989f #babcbe #d8d9d6 #edede6 #fbfaf3');
ramp('chestnut', '#200e16 #3b191c #5c2923 #813e2d #a6593c #c67a55 #dd9f7a #f0c8a8');
ramp('owl', '#1c161e #34282c #53423d #776050 #9a8168 #bba485 #d6c4a5 #eee2c9');
ramp('eye', '#05050a #06060c #08080f #0a0a12 #0c0c15 #0e0e18 #11111c #151520');
ramp('eyeShine', '#dfe9f5 #e8f0f8 #eff5fa #f5f9fc #f9fbfd #fcfdfe #ffffff #ffffff');
ramp('eyeGold', '#8a5a10 #b07a18 #d29a22 #eeb82e #fdd04a #ffe070 #fff0a0 #fffad0');
ramp('beak', '#4e2a14 #7a4516 #a96519 #d58a20 #f3ad34 #fdca5c #ffe191 #fff3c9');
ramp('nose', '#3d1a26 #5f2a37 #84414c #a85d64 #c77e80 #dda09d #eec2bb #f9e2da');
ramp('leather', '#1b1216 #33201f #51332a #734c38 #95694a #b48a65 #d0ad88 #e8d0b1');
// 人與小屋
ramp('skin', '#3b1d24 #6d3b38 #a2644f #d0916d #ecb78f #f8d1ab #fde5c8 #fff3e2');
ramp('hair', '#07070b #0b0b11 #0f1118 #151821 #1d212d #282e3d #394255 #56637a');
ramp('gloss', '#0c0d14 #12151e #1b202c #293142 #3d485d #5a687f #8492a8 #b7c2d1');
ramp('coat', '#2a0c1a #531524 #872229 #b8342c #d95136 #ed774c #f8a677 #fdd4ae');
ramp('scarf', '#3a2013 #693d18 #9b601f #c9892b #e7b045 #f6cd6b #fde49e #fff5d0');
ramp('denim', '#10172b #1c2845 #2d3e64 #435787 #6077a7 #879bc3 #b3c2dc #dbe4ef');
ramp('shingle', '#1b1422 #33212c #533239 #764643 #995f50 #ba7f65 #d6a487 #ecccb0');
ramp('plank', '#24161d #43292a #694233 #8f5f41 #b28055 #d0a372 #e6c69a #f6e4c3');
ramp('linen', '#33262b #64503f #917a5f #c0a883 #ddcaa6 #efe3c6 #faf4e3 #ffffff');
ramp('woad', '#0c1328 #16233e #223955 #315273 #447096 #6b96b7 #a0c0d6 #dae8f1');
ramp('madder', '#250b17 #471420 #702329 #9c3932 #bf5943 #da8460 #f0b793 #fce0cb');
ramp('ochre', '#28150f #4f2d18 #80501e #b17629 #d59c3c #ecc163 #f7dd98 #fdf2d2');
ramp('moor', '#0e1a1b #18302b #274b3b #3a6849 #578757 #80a86d #b0c993 #dfe8c6');
ramp('hose', '#130f14 #221a20 #35292d #4b3b3a #64514a #837064 #a89683 #d0c3ae');
ramp('soot', '#08070c #100d13 #1a151b #282023 #393030 #50443f #6d5e55 #918071');
ramp('lamp', '#7c3611 #b4591b #e08728 #f9ad3e #ffcd66 #ffe297 #fff1c8 #fffcec');
ramp('fire', '#8e2010 #c83c12 #ef6618 #fc942a #ffc048 #ffe07c #fff4ba #fffdea');
// 心情符號：自己會亮，夜裡也看得清楚
ramp('love', '#5b1029 #92183a #c92c4c #ee5063 #fb7f84 #ffaca6 #ffd5cc #fff3ee');
ramp('mark', '#2c4a5a #4b7686 #7fa9ae #b9d5cd #e2f0e2 #f4faee #fdfff8 #ffffff');

const RAMP_COUNT = RAMPS.length;
/* 材質旗標 */
const M_EMIT = new Set([M.glow, M.eyeGold, M.lamp, M.fire, M.love, M.mark]);
