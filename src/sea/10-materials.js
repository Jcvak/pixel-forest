/* ───────── 材質色階：每種材質 8 階，暗部偏冷、亮部偏暖 ───────── */
const RAMPS = [];
const M = {};
function ramp(name, colors) { M[name] = RAMPS.length; RAMPS.push(colors.split(' ')); }

ramp('none', '#000000 #000000 #000000 #000000 #000000 #000000 #000000 #000000');
// 沙灘與海床
ramp('sand', '#3b2b33 #604743 #8a6952 #b28e69 #d2b184 #e8cd9e #f6e4bb #fef6da');
ramp('seabed', '#28344f #42536c #647b8b #93a2a0 #c9c8ad #ecdfb8 #fbeec9 #fffae6'); // 水下的沙：暗部偏藍，不會變成泥巴色
ramp('dune', '#33202a #5b3630 #8a5538 #b57a48 #d49b60 #e9bb80 #f6d8a5 #fdefcf');
ramp('rock', '#11131e #1c2030 #2c3241 #424957 #5d656f #7d8688 #a1a9a3 #c9cdc0');
ramp('rockWarm', '#1a131d #2e212b #483338 #684b49 #8a6a5c #ab8b74 #cbb193 #e6d5b8');
ramp('crust', '#26112d #461d47 #6f2f5e #9d4873 #c56d89 #e19aa1 #f3c4bd #fde6d8');
ramp('turf', '#10292d #1c4140 #2f5c4c #497a5b #6a976b #90b382 #b9cfa0 #e2e8c4');
ramp('algae', '#0e2321 #1a3a2b #2d5632 #4a753b #6f9447 #98b35c #c0cf7e #e3e7ac');
// 植物
ramp('leafA', '#0a1e28 #103232 #19493a #29653d #44823a #6ea13c #a5c34b #dde272');
ramp('palm', '#0c2027 #143530 #205033 #356e36 #588e39 #87ae43 #bccb58 #e8e589');
ramp('grassA', '#0d2328 #143a30 #205433 #347135 #538f37 #7dae3f #afca52 #dfe47c');
ramp('bark', '#17111b #2a1c25 #45302f #66493a #8b684a #ae8a62 #cdae84 #e8d3ac');
ramp('kelp', '#141a14 #272d17 #434518 #67621f #8f862c #b7a942 #d8c96a #f0e7a0');
ramp('seagrass', '#07201f #0d3a30 #17573a #2a7541 #4a944a #79b258 #aece73 #dde9a0');
// 鮮豔的小東西：海星、貝殼、水母、小魚
ramp('cRed', '#2b0a1f #561030 #8c1c38 #c03540 #e45c4c #f58a68 #fcb895 #ffe2c8');
ramp('cOrange', '#351319 #67231f #a03d22 #d4612c #f08b3c #fab35c #fed78c #fff2c4');
ramp('cYellow', '#37230f #664316 #99691e #cb9427 #ebbc3e #f9dc69 #fef09d #fffbd6');
ramp('cPink', '#3a1235 #6b1f55 #a13473 #d2548c #ee7fa4 #f9adbd #fed5d6 #fff1ea');
ramp('cPurple', '#1b1140 #33206b #523697 #7553bd #9b78d8 #bfa1ea #ddc8f6 #f4e9fd');
ramp('cBlue', '#0b1a45 #143271 #21539d #357cc3 #58a5dc #88c9ec #badff6 #e6f6fd');
ramp('cGreen', '#08262c #0f463f #1b6b4d #35915a #61b469 #97d17f #c8e8a2 #f0f9d0');
ramp('cCream', '#3c2f3a #66505a #93766f #bb9d88 #dabfa0 #eedabb #faefd6 #fffbee');
// 魚與海獸
ramp('white', '#38486a #5d7192 #899eb7 #b2c5d3 #d3e1e6 #e9f1f1 #f8fbf8 #ffffff');
ramp('black', '#04050b #090b14 #10131e #191d2a #262b38 #393f4d #555c68 #80878f');
ramp('shark', '#101820 #1b2830 #2b3c43 #42585d #5f7979 #859c97 #b0c0b6 #dbe3d8');
ramp('hammer', '#17161c #28262d #3e3a3e #575252 #756e69 #958d83 #b8b0a2 #dcd6c8');
ramp('whaleShark', '#0a1424 #11233b #1b3856 #2a5173 #406e90 #608eab #8cb1c4 #bdd4dd');
ramp('thresher', '#110e22 #1d1a39 #302c54 #494573 #676592 #8b8baf #b1b4c9 #d8dbe4');
ramp('silver', '#182335 #2d4159 #4a647d #708da3 #9bb6c5 #c4d9de #e5f0ee #fcfffb');
ramp('sardine', '#081a2b #0f3148 #194f65 #297386 #489ba2 #7bc0bb #b1ddd2 #e2f5ea');
ramp('tuna', '#070e23 #0d1b3f #152f60 #224985 #3a6ba8 #6093c5 #93bbdc #c9e0f0');
ramp('tang', '#070c38 #0b1960 #132c92 #1f47c3 #396de6 #6a99f5 #a5c5fb #dcebff');
ramp('yellow', '#482808 #7b490a #b2750e #e0a419 #f9cd32 #ffe564 #fff4a0 #fffcd6');
ramp('puffer', '#291b14 #493220 #71512c #9d793d #c4a154 #e0c579 #f3e1a9 #fdf6da');
ramp('teal', '#04252f #074349 #0b6867 #169189 #3bbaaa #78dac5 #b4eede #e8fcf3');
ramp('lion', '#26090f #491318 #752322 #a13a2f #c85f47 #e28e6f #f3bea0 #fde6d2');
ramp('shell', '#17140f #2b2917 #474320 #68602c #8c813d #b0a356 #d2c57d #eee6b2');
ramp('turtle', '#14231f #243f39 #3a5e53 #587e6f #7ea08d #a7bfab #cddccb #eef5e8');
ramp('dolphin', '#131b2a #203043 #344961 #4e6882 #6f89a2 #97adc1 #c0d0dc #e6eef2');
ramp('sperm', '#0c0e15 #171a24 #252a36 #383e4b #525863 #737a82 #9da3a6 #cacdca');
// 馬爾地夫沿海的幾種
ramp('blacktip', '#1c1a22 #2f2c33 #4c4744 #6f655a #938775 #b7aa92 #d8ceb8 #f1ebdc');
ramp('nurse', '#21160f #3d2a1c #60442d #866440 #aa855a #c9a67c #e2c8a4 #f6ead3');
ramp('eagle', '#090e1e #111a33 #1a294b #283c64 #3e5580 #6079a0 #92a8c3 #cbd8e4');
ramp('wrasse', '#08202c #0e3b48 #18595f #28796f #459a7e #76b992 #b0d7ae #e4f1d3');
ramp('powder', '#0b1f4e #143a82 #2262b6 #3a8cdf #60b3f3 #93d2fb #c6e8fe #f0faff');
ramp('gt', '#141a28 #232d40 #36455c #4f627b #6e839a #95a8b8 #c1ced6 #ecf1f1');
ramp('batfish', '#29242c #4a4249 #706665 #978b82 #bcb09f #d8cdb9 #ebe3d2 #faf6ea');
ramp('clownfish', '#3f1408 #75290b #ad4714 #dd6d22 #f7943c #ffb768 #ffd8a2 #fff1da');
ramp('ray', '#1a1712 #30291c #4d422a #6f613c #938356 #b6a677 #d6c9a0 #efe7cb');
ramp('manta', '#070a14 #0d1322 #161f33 #233048 #374761 #54667f #7e90a4 #b2bfcb');
ramp('squid', '#3a1420 #6a2630 #9c4440 #c86f58 #e49c7c #f3c4a6 #fbe2cd #fff6ea');
ramp('octo', '#2c0d14 #551a1c #862e22 #b54c2c #d8743f #eb9f62 #f7c992 #feedc8');
ramp('crab', '#33101c #64191f #a22c24 #d8492e #f26e3e #ff9a5e #ffc58e #ffe8c8');
ramp('jelly', '#1c2c5a #35498a #5a73ae #89a0cf #b4c4e5 #d6e2f2 #eef4fb #ffffff');
ramp('jellyPink', '#3a1c4c #64317a #9550a3 #c279c2 #e2a6d8 #f3cde8 #fce9f4 #ffffff');
ramp('deepRed', '#12040c #260814 #42101c #641c24 #8a2f2e #b0503f #d07c5c #eab089');
ramp('deepBlack', '#030409 #06080f #0b0f18 #131824 #1e2532 #2e3745 #47525e #6e7b83');
ramp('bone', '#1d1c28 #37353f #595552 #827b6e #aba28d #cdc5ac #e6e0c9 #f8f5e6');
// 鳥
ramp('gull', '#28304a #424c67 #626e88 #8793a8 #abb6c3 #cad3d9 #e3e9ea #f7faf8');
ramp('booby', '#1a1419 #31252a #4c3a3a #6b5450 #8e766b #b09b8b #d0c0ae #ebe1d2');
ramp('beak', '#4e2a14 #7a4516 #a96519 #d58a20 #f3ad34 #fdca5c #ffe191 #fff3c9');
ramp('sandpiper', '#20181c #3a2b2b #58443d #7b6352 #a0866c #c2aa8c #dfccb1 #f5ead7');
// 木、布、金屬
ramp('wreck', '#0f1016 #1b1b20 #2c2a2a #423d37 #5d5447 #7d725d #a19577 #c8bd9b');
ramp('wood', '#2f1e22 #4f3329 #755036 #9c7148 #c0955f #dbb67d #eed3a2 #faecc9');
ramp('deck', '#29242a #453c3f #665a58 #887a73 #aa9a8d #c6b8a7 #ded2c0 #f4ecde'); // 曬到發白的甲板木
ramp('teak', '#26120d #462416 #6b3c20 #91552b #b5743e #d2965a #e8bb84 #f8e2bb');
ramp('thatch', '#2a2019 #48372a #6a5440 #8b7156 #ab9071 #c6ad8b #decaa8 #f3e8cc');
ramp('pool', '#0a4358 #0e6676 #158d99 #28b2b8 #54cfce #8ee4de #c6f4ee #effffc');
ramp('gold', '#3d2409 #6e430d #a36c14 #d79a22 #f7c63f #ffe372 #fff4ae #fffde0');
ramp('buoyRed', '#330d20 #5b1429 #8b1c2c #bb2e2f #e0523a #f27f55 #f9ad80 #fdd7b4');
ramp('rust', '#1f1016 #3c1e1d #633423 #8c5029 #b27236 #cf9950 #e6c07a #f7e3b1');
// 水沫、血、墨
ramp('foam', '#6d93ab #92b4c4 #b5d0d8 #d3e6e8 #e8f4f3 #f6fcfb #ffffff #ffffff');
ramp('blood', '#2a0410 #4d0716 #76101c #a11a22 #c42a2a #dc4a3c #ec7257 #f79f80');
ramp('ink', '#04040a #080812 #0e0e1b #161627 #212135 #323248 #4b4b61 #6e6e82');
// 眼睛
ramp('fur', '#4a4a62 #6f7089 #9696ab #bcbbc8 #dbd8dc #f0ece8 #fcf9f4 #ffffff'); // 狗狗的毛：和森林那邊同一組顏色
ramp('furTan', '#584a50 #80695f #a68c79 #c9b095 #e3cdb0 #f2e2c9 #fbf3e2 #fffdf7');
ramp('furWet', '#3c4055 #5a6078 #7d8395 #a0a4b0 #bfc0c6 #d9d8d9 #ece9e6 #fbf9f5');
ramp('earPink', '#5c2f3a #8a4a54 #b86c74 #dc918f #f1b3ab #fad0c6 #fee6de #fff6f2');
ramp('tongue', '#5e1a2c #8e2f40 #c14c58 #e56f75 #f79290 #fcb4ac #fed3ca #fff0ec');
ramp('petDark', '#0b0911 #15111a #221c25 #342b31 #494041 #625654 #7f6f6a #a19188');
ramp('eye', '#030307 #040409 #06060c #08080f #0a0a12 #0c0c15 #0e0e18 #11111c');
ramp('eyeShine', '#e6eef8 #edf3fa #f3f7fc #f8fafd #fbfcfe #fdfeff #ffffff #ffffff');
ramp('eyeGold', '#5c3c0c #8a5e12 #b8841c #e0ab2c #f8cb48 #ffe272 #fff0a6 #fffad6');
ramp('eyeGreen', '#0d3a34 #156050 #22886a #3cb084 #68d2a0 #9ceac0 #c8f8de #eefff8');
// 會自己發光的東西
ramp('glowBlue', '#0a2a6e #0f4fb0 #1884e6 #36b6ff #74daff #b0f0ff #dcfbff #ffffff');
ramp('glowGreen', '#06443c #0a7a5a #16b374 #3fe08c #86f7ac #c0ffcf #e4ffe8 #ffffff');
ramp('glowPink', '#4a0f5e #842096 #c33cc0 #ef6ad2 #ff9fe0 #ffcaee #ffe8f8 #ffffff');
ramp('glowRed', '#4a0716 #8c1020 #cf2230 #f94a44 #ff8066 #ffb294 #ffdcc6 #fff6ee');
ramp('glowWarm', '#5e3310 #9c5c18 #d89030 #ffc050 #ffdc7c #ffeeac #fff8d6 #ffffff');

const RAMP_COUNT = RAMPS.length;
const M_EMIT = new Set([M.glowBlue, M.glowGreen, M.glowPink, M.glowRed, M.glowWarm]);
