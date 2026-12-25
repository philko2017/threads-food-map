import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { boxFold, platform, makeCard } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { createHarness } from './harness.js';
import { loadXindianStores } from './stores.js?v=20261225-1';

// ---- 1. 新店溪畔立體紙雕色票（手作品牌專屬，非複製範例） ----
const C = {
  ground: '#dad2be',
  wash: '#c6ceb6',
  washWarm: '#e1d7be',
  river: '#3f8e92',
  riverDeep: '#29656a',
  foam: '#f4ebd6',
  road: '#efe4ca',
  mrt: '#3b8756',
  mrtPale: '#d8e7da',
  bridge: '#b5563d',
  bridgeDeck: '#eadbc0',
  hillA: '#6d8c68',
  hillB: '#8fa87e',
  hillC: '#b0be96',
  treeA: '#5f8458',
  treeB: '#7a9862',
  treeC: '#c9883b',
  trunk: '#6e452a',
  wall: '#f4e9d4',
  wallWarm: '#ebd9bd',
  ink: '#2f2118',
  window: '#ffd06b',
  // 四大美食分類屋頂與招牌色
  snack: '#d97c3a',
  cafe: '#5c8476',
  izakaya: '#b84739',
  world: '#c99838',
};

const CAT_COLOR = {
  snack: C.snack,
  cafe: C.cafe,
  izakaya: C.izakaya,
  world: C.world,
};

// 新店溪、北新路／捷運綠線的真實方位曲線（北 = -Z，南 = +Z，西 = -X，東 = +X）
// 以 24.970, 121.533 為中心：碧潭在 (x≈-1.5, z≈+16.5)，央北在 (x≈-6, z≈-7)，大坪林在 (x≈+10, z≈-17)
const riverX = (z) => {
  // 南段在碧潭 (z=16.5 -> x=-1.5)，往北經央北 (z=-7 -> x=-12.2) 流向景美溪 (z=-26 -> x=-15.5)
  const base = -8.8 - z * 0.36 + Math.sin(z * 0.08 + 0.3) * 2.4 + Math.sin(z * 0.16) * 1.1;
  return base;
};
const beixinX = (z) => {
  // 北新路一～三段：大坪林(9.8,-17.4) -> 七張(11.4,-7) -> 區公所(9.7,3.4) -> 新店站(5.2,16.5)
  return 9.6 - Math.max(0, z - 2) * 0.28 + Math.sin((z + 10) * 0.09) * 1.3;
};

// ---- 2. 初始化 Harness（關閉 autoOpen，改由點擊店家或專屬按鈕控制） ----
const H = createHarness({
  ground: C.ground,
  view: { pitch: 46, dist: 58, target: [4, 1.2, 1], fov: 28 },
  bounds: { x0: -64, x1: 64, z0: -62, z1: 48 },
  play: false,
  autoOpen: false,
  roam: true,
  crossTurn: 38,
  lens: { focusBand: 0.46, ramp: 0.32, maxBlur: 12 },
  moods: {
    day: {
      key: '#ffe2ba', ki: 3.1, dir: [-0.82, 0.92, 0.52],
      fill: '#f0dec4', fi: 0.95, sky: '#fff2dc', skyG: '#b7a689', si: 0.45,
      leak: '#9e7548', glow: 0.6, lamp: 0,
      post: { exposure: 1.0, tint: [1.0, 1.0, 1.0], saturation: 1.0, haze: '#e8dec8', hazeStart: 42, hazeEnd: 110, hazeAmount: 0.18, shadowTint: '#8a6845' },
    },
    dusk: {
      key: '#ffb082', ki: 3.0, dir: [-0.86, 0.45, 0.5],
      fill: '#756aa8', fi: 1.25, sky: '#aa96cc', skyG: '#5c4b75', si: 0.95,
      leak: '#6a4a8a', glow: 1.35, lamp: 5.5,
      post: { exposure: 0.98, tint: [1.02, 0.97, 1.0], saturation: 0.98, haze: '#c98fa0', hazeStart: 26, hazeEnd: 82, hazeAmount: 0.36, vignette: 0.12, vignetteColor: '#1a1430', shadowTint: '#252659' },
    },
    night: {
      key: '#c4d4ff', ki: 1.65, dir: [-0.7, 0.72, 0.55],
      fill: '#7890d0', fi: 0.78, sky: '#3652a8', skyG: '#20243a', si: 0.85,
      leak: '#243484', glow: 1.85, lamp: 6.0,
      post: { exposure: 0.98, tint: [0.98, 0.98, 1.03], saturation: 1.1, haze: '#101c46', hazeStart: 18, hazeEnd: 62, hazeAmount: 0.78, vignette: 0.14, vignetteColor: '#090b22', shadowTint: '#141c48', shadowLift: 0.04 },
    },
  },
});

const { flags } = H;
const rnd = P2.rng(20261223);
const between = (a, b) => a + rnd() * (b - a);

// ---- 3. 印製新店地面紙張（新店溪、北新路、捷運綠線、中正路與草地筆觸） ----
H.printGround(({ g, ppu, X, Z, rnd: grnd, washes, torn, band, ribbon, drifts }) => {
  washes([C.wash, C.washWarm, C.wash, C.washWarm]);

  // 碧潭與新店溪（南段碧潭水域較寬）
  torn(band(riverX, (z) => 4.2 + (z > 8 ? (z - 8) * 0.14 : 0) + Math.sin(z * 0.3) * 0.35), '#efe4ca');
  torn(band(riverX, (z) => 3.5 + (z > 8 ? (z - 8) * 0.12 : 0) + Math.sin(z * 0.25 + 1) * 0.3), C.river, 'rgba(244,235,214,0.35)');
  ribbon(riverX, 2.8, P2.rgba(C.riverDeep, 0.52), undefined, undefined, 0.4);

  // 河面波紋
  for (let k = 0, n = Math.round(2.4 * (H.bounds.z1 - H.bounds.z0)); k < n; k++) {
    const z = H.bounds.z0 + grnd() * (H.bounds.z1 - H.bounds.z0);
    const x = riverX(z) + (grnd() - 0.5) * 4.8;
    const l = (0.7 + grnd() * 1.2) * ppu;
    const pale = k % 3 !== 0;
    g.strokeStyle = pale ? P2.rgba(C.foam, 0.85) : P2.rgba(C.riverDeep, 0.65);
    g.lineWidth = (pale ? 0.12 : 0.09) * ppu;
    g.beginPath();
    g.moveTo(X(x) - l / 2, Z(z));
    g.quadraticCurveTo(X(x), Z(z) - 0.12 * ppu, X(x) + l / 2, Z(z));
    g.stroke();
  }

  // 北新路主幹道（大坪林 -> 七張 -> 區公所 -> 碧潭／北宜路）
  torn(band(beixinX, (z) => 1.65 + Math.sin(z * 0.4) * 0.12), C.road);
  ribbon(beixinX, 0.8, P2.rgba('#fbf3df', 0.55), undefined, undefined, 0.2);

  // 輔助畫路函式（多點折線＋撕紙邊）
  const drawPolylineRoad = (ptsList, halfW) => {
    const left = [], right = [];
    for (let i = 0; i < ptsList.length; i++) {
      const [x, z] = ptsList[i];
      const [nx, nz] = ptsList[Math.min(ptsList.length - 1, i + 1)];
      const [px, pz] = ptsList[Math.max(0, i - 1)];
      const dx = nx - px, dz = nz - pz;
      const len = Math.hypot(dx, dz) || 1;
      const ux = -dz / len, uz = dx / len;
      left.push([x + ux * halfW, z + uz * halfW]);
      right.unshift([x - ux * halfW, z - uz * halfW]);
    }
    torn([...left, ...right], C.road);
  };

  // 中正路（區公所 -> 三民路 -> 央北 -> 北段中正路421號）
  drawPolylineRoad([[9.7, 3.4], [5.8, -0.5], [1.5, -4.5], [-4.5, -8.5], [-1.5, -16.5], [1.0, -25.5]], 1.05);
  // 寶橋路／寶強路（七張往東）
  drawPolylineRoad([[11.4, -7.0], [15.0, -8.8], [19.5, -10.5]], 0.95);
  // 光明街（區公所往南至碧潭）
  drawPolylineRoad([[9.7, 3.4], [7.8, 9.5], [5.8, 15.5]], 0.85);
  // 安康路（過碧潭橋往西南安坑）
  drawPolylineRoad([[2.0, 16.5], [-6.0, 17.5], [-16.0, 18.0], [-25.0, 17.5]], 0.95);

  // 捷運綠線虛線軌道與 4 個真實位置車站圓標
  g.save();
  g.strokeStyle = P2.rgba(C.mrt, 0.78);
  g.lineWidth = 0.28 * ppu;
  g.setLineDash([0.9 * ppu, 0.55 * ppu]);
  g.beginPath();
  for (let z = -34; z <= 22; z += 1.5) {
    const x = beixinX(z) + 1.0;
    if (z === -34) g.moveTo(X(x), Z(z));
    else g.lineTo(X(x), Z(z));
  }
  g.stroke();
  g.setLineDash([]);

  const stations = [
    { name: '大坪林', z: -17.4 },
    { name: '七張', z: -7.0 },
    { name: '新店區公所', z: 3.4 },
    { name: '新店・碧潭', z: 16.5 },
  ];
  g.font = `700 ${1.05 * ppu}px "Noto Sans TC", "PingFang TC", sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  for (const st of stations) {
    const sx = beixinX(st.z) + 1.0;
    g.fillStyle = '#fff9eb';
    g.strokeStyle = C.mrt;
    g.lineWidth = 0.22 * ppu;
    g.beginPath();
    g.arc(X(sx), Z(st.z), 0.75 * ppu, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = C.ink;
    g.fillText(st.name, X(sx + 1.2), Z(st.z));
  }
  g.restore();

  // 河岸與山邊手繪草筆與小花
  drifts((x, y) => {
    if (grnd() < 0.78) {
      g.strokeStyle = P2.rgba(grnd() < 0.5 ? '#697e53' : '#8da06b', 0.72);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (grnd() - 0.5) * 3, y - 5 - grnd() * 4);
      g.stroke();
    } else {
      g.fillStyle = grnd() < 0.5 ? '#f5ead0' : '#d6684f';
      for (let q = 0; q < 5; q++) {
        const t = (q / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(t) * 2.1, y + Math.sin(t) * 2.1, 1.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
});

// ---- 4. 輔助繪圖：手作紙雕卡（山丘、樹木、招牌、店家建築） ----
const D = P2.draw2;
const mound = (w, h, lobes = 7, depth = 0.16) => P2.shape.mound(rnd, { w, h, lobes, depth });
const hill = (w, h) => P2.shape.hill(rnd, { w, h, bumps: 3 });

const paintHill = (color) => (P) => {
  P.gradient(P2.shade(color, 0.12), P2.shade(color, -0.16), 0.5);
  P.marks('hatch', { color: P2.shade(color, -0.35), alpha: 0.28, size: 0.06, angle: 0.35 });
  P.innerShade(P2.shade(color, -0.5), { alpha: 0.25, blurPx: 8 });
};

const paintTree = (leafColor) => (P) => {
  const { box, g } = P;
  P.fill(leafColor);
  P.marks('dot', { color: P2.shade(leafColor, 0.25), alpha: 0.45, size: 0.07, density: 0.7 });
  P.marks('dot', { color: P2.shade(leafColor, -0.25), alpha: 0.4, size: 0.06, density: 0.5 });
  P.draw(() => {
    g.fillStyle = C.trunk;
    g.fillRect(box.x0 + box.w * 0.44, box.y0, box.w * 0.12, box.h * 0.28);
  });
  P.innerShade(C.ink, { alpha: 0.28, blurPx: 6 });
};

const treeOutline = (w, h) =>
  P2.fromDrawing(
    (g) => {
      D.rect(g, -0.14, 0, 0.28, h * 0.32);
      D.ell(g, 0, h * 0.62, w * 0.46, h * 0.36);
      D.ell(g, -w * 0.22, h * 0.54, w * 0.28, h * 0.25);
      D.ell(g, w * 0.22, h * 0.54, w * 0.28, h * 0.25);
    },
    { w, h }
  );

// 繪製店家牆面（含門窗與遮雨棚條紋）
const paintShopFront = (wallColor, awningColor, inkColor) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(wallColor, 0.06), P2.shade(wallColor, -0.08), 0.5);
  P.draw(() => {
    // 門框
    g.fillStyle = inkColor;
    g.fillRect(box.x0 + box.w * 0.16, box.y0, box.w * 0.26, box.h * 0.56);
    g.fillStyle = '#d9b583';
    g.fillRect(box.x0 + box.w * 0.19, box.y0 + 2, box.w * 0.2, box.h * 0.5);
    // 暖色發光窗戶
    g.fillStyle = C.ink;
    g.fillRect(box.x0 + box.w * 0.52, box.y0 + box.h * 0.22, box.w * 0.34, box.h * 0.34);
    g.fillStyle = C.window;
    g.fillRect(box.x0 + box.w * 0.55, box.y0 + box.h * 0.25, box.w * 0.28, box.h * 0.28);
    // 條紋遮雨棚
    const ay = box.y0 + box.h * 0.62;
    const ah = box.h * 0.22;
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? awningColor : '#fff7e8';
      g.fillRect(box.x0 + (box.w / stripes) * i, ay, box.w / stripes + 1, ah);
    }
    g.strokeStyle = inkColor;
    g.lineWidth = 0.06;
    g.strokeRect(box.x0 + 0.03, ay, box.w - 0.06, ah);
  });
  P.innerShade(inkColor, { alpha: 0.22, blurPx: 5 });
};

const paintRoof = (color) => (P) => {
  P.gradient(P2.shade(color, 0.1), P2.shade(color, -0.14), 0.5);
  P.marks('scallop', { color: P2.shade(color, -0.35), alpha: 0.45, size: 0.14 });
  P.innerShade(C.ink, { alpha: 0.25, blurPx: 6 });
};

// 繪製店家直立招牌卡（上面印有清楚的繁體中文店名）
function makeSignCard(shortName, accentColor, x, z) {
  const w = Math.min(4.8, Math.max(2.9, shortName.length * 0.52 + 1.0));
  const h = 1.45;
  const pts = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h],
    [-w / 2, h],
  ];
  const paint = (P) => {
    const { box, g } = P;
    P.fill('#fff8ea');
    P.draw(() => {
      // 上方分類色條
      g.fillStyle = accentColor;
      g.fillRect(box.x0, box.y0 + box.h * 0.76, box.w, box.h * 0.24);
      // 細緻外框（形狀單位）
      g.strokeStyle = C.ink;
      g.lineWidth = 0.06;
      g.strokeRect(box.x0 + 0.03, box.y0 + 0.03, box.w - 0.06, box.h - 0.06);
    });
    P.text(shortName, (box.x0 + box.x1) / 2, box.y0 + box.h * 0.39, {
      size: box.h * 0.38,
      weight: 800,
      color: C.ink,
      maxWidth: box.w * 0.86,
      font: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
    });
  };
  return makeCard(pts, {
    paint,
    paper: H.paper,
    thickness: 0.07,
    ink: C.ink,
    ...H.cardOpts(x, z),
  });
}

// ---- 5. 建造新店地標（碧潭吊橋、陽光橋、捷運站亭、裕隆城、山丘、樹群、小船、路燈） ----
function buildLandmarks() {
  // 1. 碧潭吊橋（新店代表地標：跨越新店溪南段 z = 16.5）
  const bz = 16.5;
  const bx = riverX(bz);
  const span = 11.4;
  const bridgeGroup = new THREE.Group();
  const towerPaint = (P) => {
    P.gradient(P2.shade(C.bridge, 0.14), P2.shade(C.bridge, -0.14), 0.5);
    P.marks('brick', { color: P2.shade(C.bridge, -0.35), alpha: 0.45, size: 0.09 });
    P.innerShade(C.ink, { alpha: 0.28, blurPx: 5 });
  };
  const deckPaint = (P) => {
    P.fill(C.bridgeDeck);
    P.marks('plank', { color: '#bfa682', alpha: 0.5, size: 0.12 });
  };
  const tLeft = boxFold({
    paper: H.paper, w: 1.5, d: 1.5, wallH: 5.2, roofH: 1.2,
    paints: { front: towerPaint, gable: towerPaint, roof: paintRoof('#8f3d28') },
    print: H.cardOpts(bx - span / 2, bz),
  });
  tLeft.position.set(-span / 2, 0, 0);
  const tRight = boxFold({
    paper: H.paper, w: 1.5, d: 1.5, wallH: 5.2, roofH: 1.2,
    paints: { front: towerPaint, gable: towerPaint, roof: paintRoof('#8f3d28') },
    print: H.cardOpts(bx + span / 2, bz),
  });
  tRight.position.set(span / 2, 0, 0);
  const deck = platform({
    paper: H.paper, w: span + 1.4, d: 1.8, h: 1.0,
    paints: { face: deckPaint, deck: deckPaint, support: towerPaint },
    print: H.cardOpts(bx, bz),
  });
  // 弧形懸索紙條（以多段點描繪真實吊橋垂度）
  const cablePts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const cx = -span / 2 + u * span;
    const cy = 1.65 + 3.05 * Math.pow(2 * u - 1, 2);
    cablePts.push([cx, cy]);
  }
  for (let i = 16; i >= 0; i--) {
    const u = i / 16;
    const cx = -span / 2 + u * span;
    const cy = 2.0 + 3.05 * Math.pow(2 * u - 1, 2);
    cablePts.push([cx, cy]);
  }
  const cable = makeCard(cablePts, {
    paint: (P) => P.fill('#f8efdc'),
    paper: H.paper,
    thickness: 0.06,
    ink: C.ink,
    ...H.cardOpts(bx, bz),
  });
  cable.position.set(0, 0, 0.82);
  const cableBack = cable.clone();
  cableBack.position.set(0, 0, -0.82);

  // 吊橋直立垂索
  for (const hx of [-3.6, -1.8, 0, 1.8, 3.6]) {
    const u = (hx + span / 2) / span;
    const topY = 1.8 + 3.05 * Math.pow(2 * u - 1, 2);
    const rod = makeCard([[-0.07, 1.0], [0.07, 1.0], [0.07, topY], [-0.07, topY]], {
      paint: (P) => P.fill('#f4e8ce'),
      paper: H.paper,
      thickness: 0.04,
      ink: C.ink,
      ...H.cardOpts(bx, bz),
    });
    rod.position.set(hx, 0, 0.82);
    bridgeGroup.add(rod);
  }

  // 碧潭吊橋地標名牌
  const bitanSign = makeSignCard('碧潭吊橋', C.bridge, bx, bz);
  bitanSign.position.set(span / 2 + 0.2, 5.8, 0);

  bridgeGroup.add(deck, tLeft, tRight, cable, cableBack, bitanSign);
  H.popup(null, null, { node: bridgeGroup, x: bx, z: bz, height: 6.8, order: 1.1 });

  // 2. 陽光橋（跨越新店溪北段央北旁 z = -8.5）
  const yz = -8.5;
  const yx = riverX(yz);
  const ySpan = 9.4;
  const yangGroup = new THREE.Group();
  const yangDeck = platform({
    paper: H.paper, w: ySpan, d: 1.4, h: 0.8,
    paints: { face: deckPaint, deck: deckPaint, support: paintHill('#d5ccb8') },
    print: H.cardOpts(yx, yz),
  });
  const archPts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    archPts.push([-ySpan * 0.45 + u * ySpan * 0.9, 0.8 + Math.sin(u * Math.PI) * 2.9]);
  }
  for (let i = 14; i >= 0; i--) {
    const u = i / 14;
    archPts.push([-ySpan * 0.45 + u * ySpan * 0.9, 1.2 + Math.sin(u * Math.PI) * 2.9]);
  }
  const yangArch = makeCard(archPts, {
    paint: (P) => P.fill('#fff9ed'),
    paper: H.paper,
    thickness: 0.06,
    ink: C.ink,
    ...H.cardOpts(yx, yz),
  });
  const yangSign = makeSignCard('陽光橋', C.river, yx, yz);
  yangSign.position.set(0, 4.1, 0);
  yangGroup.add(yangDeck, yangArch, yangSign);
  H.popup(null, null, { node: yangGroup, x: yx, z: yz, height: 5.2, order: 1.3 });

  // 3. 碧潭河面小船與天鵝船
  const boatPts = P2.fromDrawing((g) => {
    D.poly(g, [[-0.9, 0.3], [0.9, 0.3], [0.58, 0], [-0.58, 0]]);
    D.rect(g, -0.05, 0.28, 0.1, 1.05);
    D.poly(g, [[0, 0.4], [0, 1.25], [0.62, 0.45]]);
  }, { w: 1.9, h: 1.4 });
  const boatPaint = (P) => {
    P.fill('#fff6e3');
    P.marks('stripe', { color: C.bridge, alpha: 0.55, size: 0.1 });
  };
  H.popup(boatPts, boatPaint, { x: bx + 1.2, z: bz - 4.2, yaw: 0.25, order: 2.0 });
  H.popup(boatPts, boatPaint, { x: bx - 1.0, z: bz + 4.5, yaw: -0.2, order: 2.1 });

  // 4. 捷運綠線 4 座車站亭＋站名立牌
  for (const [sz, label] of [[-17.4, '捷運大坪林'], [-7.0, '捷運七張'], [3.4, '新店區公所'], [16.5, '捷運新店站']]) {
    const sx = beixinX(sz) + 1.6;
    const stGroup = new THREE.Group();
    const stBox = boxFold({
      paper: H.paper, w: 2.6, d: 1.8, wallH: 1.6, roofH: 0.85,
      paints: { front: paintShopFront('#f2ead8', C.mrt, C.ink), gable: paintHill('#e5dcc8'), roof: paintRoof(C.mrt) },
      print: H.cardOpts(sx, sz),
    });
    const stSign = makeSignCard(label, C.mrt, sx, sz);
    stSign.position.set(0, 2.55, 0);
    stGroup.add(stBox, stSign);
    H.popup(null, null, { node: stGroup, x: sx, z: sz, height: 3.8, order: 1.5 });
  }

  // 5. 裕隆城地標（七張東南側、寶橋路南邊）
  const yulongGroup = new THREE.Group();
  const yulongBox = boxFold({
    paper: H.paper, w: 4.4, d: 3.2, wallH: 3.2, roofH: 1.0,
    paints: { front: paintShopFront('#f5ebd6', '#7b634b', C.ink), gable: paintHill('#e3d7c0'), roof: paintRoof('#8e7358') },
    print: H.cardOpts(17.5, -1.5),
  });
  const yulongSign = makeSignCard('裕隆城', '#8e7358', 17.5, -1.5);
  yulongSign.position.set(0, 4.1, 0);
  yulongGroup.add(yulongBox, yulongSign);
  H.popup(null, null, { node: yulongGroup, x: 17.5, z: -1.5, height: 5.4, order: 1.7 });

  // 6. 新店西側與南側山丘（獅頭山／安坑／新烏山景）
  H.stack(-22, -14, [
    { pts: hill(18, 6.2), paint: paintHill(C.hillA), d: -2.0 },
    { pts: hill(15, 4.4), paint: paintHill(C.hillB), d: 0 },
    { pts: hill(12, 2.8), paint: paintHill(C.hillC), d: 2.0 },
  ]);
  H.stack(2, 26, [
    { pts: hill(18, 5.4), paint: paintHill(C.hillA), d: -1.8 },
    { pts: hill(14, 3.6), paint: paintHill(C.hillB), d: 0.4 },
  ]);
  H.stack(24, -26, [
    { pts: hill(14, 4.8), paint: paintHill(C.hillB), d: -1.2 },
    { pts: hill(11, 3.1), paint: paintHill(C.hillC), d: 1.0 },
  ]);

  // 沿河與道路點綴紙雕樹群與暖色街燈
  const treeCoords = [
    [-19, -24], [-18, -3], [-12, 6], [-8, 13], [1, 21],
    [19, -22], [23, -12], [23, 4], [20, 14], [12, 22],
    [-6, -22], [4, -28], [15, 21], [-18, 25], [8, 25],
  ];
  for (const [tx, tz] of treeCoords) {
    const h = between(4.0, 5.6);
    const w = h * between(0.75, 0.9);
    const col = [C.treeA, C.treeB, C.treeC][Math.floor(rnd() * 3)];
    H.popup(treeOutline(w, h), paintTree(col), { x: tx, z: tz, cross: true, order: 2.4 });
  }

  // 暖色路燈（黃昏與深夜模式會亮起暖黃光暈）
  const lampPts = P2.fromDrawing((g) => {
    D.rect(g, -0.07, 0, 0.14, 2.2);
    D.rect(g, -0.22, 2.1, 0.44, 0.45, 0.06);
    D.poly(g, [[-0.28, 2.52], [0, 2.78], [0.28, 2.52]]);
  }, { w: 0.7, h: 2.9 });
  const lampPaint = (P) => {
    const { box, g } = P;
    P.fill('#453224');
    P.draw(() => {
      g.fillStyle = '#ffd573';
      g.fillRect(box.x0 + box.w * 0.25, box.y0 + box.h * 0.75, box.w * 0.5, box.h * 0.13);
    });
  };
  for (const [lx, lz] of [[bx - 6.2, bz + 1.5], [bx + 6.2, bz + 1.5], [beixinX(-7) - 1.8, -7], [beixinX(3.4) - 1.8, 3.4]]) {
    H.popup(lampPts, lampPaint, { x: lx, z: lz, order: 2.6 });
    H.lamp(lx, 2.4, lz, 0.85);
  }
}

// ---- 6. 座標轉換與店家群聚防重疊演算法 ----
function layoutStores(stores) {
  const nodes = stores.map((s) => {
    // 以真實經緯度映射至新店紙雕世界座標（北 = -Z，東 = +X）
    let x = (s.lng - 121.533) * 1150;
    let z = (24.970 - s.lat) * 1350;
    x = THREE.MathUtils.clamp(x, -26, 23);
    z = THREE.MathUtils.clamp(z, -27, 25);
    // 避開河道中心（保留西岸店家在西岸、東岸店家在東岸）
    const rx = riverX(z);
    if (Math.abs(x - rx) < 4.5) {
      x = x >= rx ? rx + 4.8 : rx - 4.8;
    }
    return { store: s, x, z };
  });

  // 輕量確定性分離：維持原本商圈方位，僅微調避免 3D 屋頂重疊
  const minDist = 4.6;
  for (let iter = 0; iter < 16; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[j].x - nodes[i].x;
        const dz = nodes[j].z - nodes[i].z;
        const d = Math.hypot(dx, dz);
        if (d < minDist) {
          const ang = d > 0.01 ? Math.atan2(dz, dx) : (i * 2.1 + j * 1.3);
          const push = (minDist - d) * 0.45;
          nodes[i].x -= Math.cos(ang) * push;
          nodes[i].z -= Math.sin(ang) * push;
          nodes[j].x += Math.cos(ang) * push;
          nodes[j].z += Math.sin(ang) * push;
        }
      }
      const rx = riverX(nodes[i].z);
      if (Math.abs(nodes[i].x - rx) < 4.4) {
        nodes[i].x = nodes[i].x >= rx ? rx + 4.6 : rx - 4.6;
      }
    }
  }
  return nodes;
}

// ---- 7. 主程式：載入店家並啟動 3D 立體紙雕地圖 ----
async function main() {
  const stores = await loadXindianStores();
  const countEl = document.getElementById('storeCount');
  countEl.textContent = `收錄 ${stores.length} 家獨立小店 · 點擊屋頂看招牌菜`;

  buildLandmarks();

  const placed = layoutStores(stores);
  const storeHandles = [];
  const pickTargets = [];

  placed.forEach((item, idx) => {
    const s = item.store;
    const accent = CAT_COLOR[s.group] || C.snack;
    const shortName = s.name.replace(/（.*?）|\(.*?\)/g, '').slice(0, 10);

    const group = new THREE.Group();
    const shopW = 2.9 + (idx % 3) * 0.25;
    const shopD = 2.3 + (idx % 2) * 0.25;
    const wallH = 2.0 + (idx % 3) * 0.25;
    const roofH = 1.15;

    const shop = boxFold({
      paper: H.paper,
      w: shopW,
      d: shopD,
      wallH,
      roofH,
      paints: {
        front: paintShopFront(C.wall, accent, C.ink),
        gable: paintHill(C.wallWarm),
        roof: paintRoof(accent),
      },
      print: H.cardOpts(item.x, item.z),
    });

    const sign = makeSignCard(shortName, accent, item.x, item.z);
    sign.position.set(0, wallH + roofH * 0.65, 0);

    group.add(shop, sign);
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.storeIndex = idx;
        pickTargets.push(obj);
      }
    });

    const yaw = ((idx % 5) - 2) * 0.08;
    const handle = H.popup(null, null, {
      node: group,
      x: item.x,
      z: item.z,
      yaw,
      height: wallH + roofH + 1.5,
      order: 2.8 + (idx % 6) * 0.25,
    });
    storeHandles.push({ handle, item, group });
  });

  // 選中店家的紙雕光環指示器
  const ringGeo = new THREE.RingGeometry(2.3, 2.75, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#b84739', transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const selectRing = new THREE.Mesh(ringGeo, ringMat);
  selectRing.position.y = 0.08;
  selectRing.visible = false;
  H.scene.add(selectRing);

  // 新店溪白鷺鷥、飄落葉片與夜晚螢火蟲生命力
  const life = createLife({ scene: H.scene, camera: H.camera, seed: 88, box: { w: 48, d: 44, h: 9 } });
  life.flock({ size: 5, every: 22, cross: 14, height: 2.6, wing: 0.34, colors: ['#fff9ed', '#f3ead8'] });
  life.fallers({ count: 14, colors: ['#c87b40', '#8fa87e', '#e8d7b4'] });
  life.flyers({ count: 12, colors: ['#ffd86b'], size: 0.14, glow: 1.6, day: 0, night: 1, anchors: [[-15, 10], [-14, 4], [-17, -6]] });
  H.onRestart(() => life.reset(H.target));
  H.onStep((t, dt) => {
    life.update(dt, H.target);
    if (selectRing.visible) {
      const s = 1 + 0.08 * Math.sin(t * 4.2);
      selectRing.scale.set(s, 1, s);
    }
  });

  // ---- 8. 自訂相機控制器（支援拖曳平移、滾輪縮放、點擊店家平滑飛過去） ----
  const camGoal = { x: 2, z: 0, dist: 58, yaw: 0, pitch: 46 };
  const camCur = { x: 2, z: 0, dist: 58, yaw: 0, pitch: 46 };
  let isPanning = false;
  let pointerDownPos = { x: 0, y: 0, moved: 0, button: 0 };

  H.setCameraController((t, dt, { camera, target, lights, fitShadow }) => {
    const k = 1 - Math.exp(-dt * 8.5);
    camCur.x += (camGoal.x - camCur.x) * k;
    camCur.z += (camGoal.z - camCur.z) * k;
    camCur.dist += (camGoal.dist - camCur.dist) * k;
    camCur.yaw += (camGoal.yaw - camCur.yaw) * k;
    camCur.pitch += (camGoal.pitch - camCur.pitch) * k;

    target.set(camCur.x, 1.2, camCur.z);
    const yawR = THREE.MathUtils.degToRad(camCur.yaw);
    const pitR = THREE.MathUtils.degToRad(camCur.pitch);
    camera.position.set(
      target.x + Math.sin(yawR) * Math.cos(pitR) * camCur.dist,
      target.y + Math.sin(pitR) * camCur.dist,
      target.z + Math.cos(yawR) * Math.cos(pitR) * camCur.dist
    );
    camera.lookAt(target);
    fitShadow(lights, target);
  });

  const canvas = H.renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  canvas.addEventListener('pointerdown', (e) => {
    isPanning = true;
    pointerDownPos = { x: e.clientX, y: e.clientY, moved: 0, button: e.button };
  });

  addEventListener('pointermove', (e) => {
    if (!isPanning) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    pointerDownPos.moved += Math.hypot(dx, dy);
    pointerDownPos.x = e.clientX;
    pointerDownPos.y = e.clientY;

    if (e.buttons === 2 || e.shiftKey) {
      camGoal.yaw = THREE.MathUtils.clamp(camGoal.yaw - dx * 0.16, -24, 24);
      camGoal.pitch = THREE.MathUtils.clamp(camGoal.pitch + dy * 0.14, 38, 56);
    } else {
      const panScale = camCur.dist * 0.00145;
      const yr = THREE.MathUtils.degToRad(camCur.yaw);
      const rx = Math.cos(yr), rz = -Math.sin(yr);
      const fx = Math.sin(yr), fz = Math.cos(yr);
      camGoal.x = THREE.MathUtils.clamp(camGoal.x - dx * panScale * rx - dy * panScale * fx, -28, 26);
      camGoal.z = THREE.MathUtils.clamp(camGoal.z - dx * panScale * rz - dy * panScale * fz, -28, 24);
    }
  });

  addEventListener('pointerup', (e) => {
    if (!isPanning) return;
    isPanning = false;
    if (pointerDownPos.moved < 7 && e.target === canvas) {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, H.camera);
      const hits = raycaster.intersectObjects(pickTargets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.storeIndex;
        if (typeof idx === 'number') openStoreModal(idx);
      }
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camGoal.dist = THREE.MathUtils.clamp(camGoal.dist + e.deltaY * 0.035, 26, 76);
    },
    { passive: false }
  );
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- 9. 店家詳情紙卡與分類／抽籤／日夜切換互動 ----
  let currentIdx = -1;
  let activeGroup = 'all';
  let bookOpen = true;

  const modal = document.getElementById('storeModal');
  const mCat = document.getElementById('mCat');
  const mName = document.getElementById('mName');
  const mAddr = document.getElementById('mAddr');
  const mIntro = document.getElementById('mIntro');
  const mRec = document.getElementById('mRec');
  const mThreads = document.getElementById('mThreads');
  const mMap = document.getElementById('mMap');
  const mIndex = document.getElementById('mIndex');

  function getVisibleIndices() {
    return storeHandles
      .map((sh, i) => (activeGroup === 'all' || sh.item.store.group === activeGroup ? i : -1))
      .filter((i) => i >= 0);
  }

  function openStoreModal(idx) {
    const sh = storeHandles[idx];
    if (!sh) return;
    currentIdx = idx;
    const s = sh.item.store;

    mCat.textContent = s.category || '獨立小店';
    mName.textContent = s.name;
    mAddr.textContent = `📍 ${s.address || '新北市新店區'}`;
    mIntro.textContent = s.intro || '新店在地獨立小店。';
    mRec.textContent = s.recommend ? s.recommend : '等待老闆來推薦';

    if (s.threads) {
      mThreads.style.display = '';
      mThreads.textContent = `Threads @${s.threads}`;
      mThreads.href = `https://www.threads.net/@${s.threads}`;
    } else if (s.ig) {
      mThreads.style.display = '';
      mThreads.textContent = `IG @${s.ig}`;
      mThreads.href = `https://www.instagram.com/${s.ig}/`;
    } else {
      mThreads.style.display = 'none';
    }
    const q = encodeURIComponent(`${s.name} ${s.address || '新北市新店區'}`);
    mMap.href = `https://www.google.com/maps/search/?api=1&query=${q}`;

    const vis = getVisibleIndices();
    const pos = Math.max(0, vis.indexOf(idx));
    mIndex.textContent = `${pos + 1} / ${vis.length}`;

    modal.classList.add('open');
    selectRing.position.set(sh.item.x, 0.08, sh.item.z);
    selectRing.visible = true;

    // 鏡頭平滑飛向該店家並拉近焦距
    camGoal.x = sh.item.x;
    camGoal.z = sh.item.z + 2.5;
    camGoal.dist = Math.min(camGoal.dist, 36);
  }

  document.getElementById('mClose').addEventListener('click', () => {
    modal.classList.remove('open');
    selectRing.visible = false;
  });

  const stepStore = (dir) => {
    const vis = getVisibleIndices();
    if (!vis.length) return;
    const curPos = vis.indexOf(currentIdx);
    const nextPos = curPos < 0 ? 0 : (curPos + dir + vis.length) % vis.length;
    openStoreModal(vis[nextPos]);
  };
  document.getElementById('mPrev').addEventListener('click', () => stepStore(-1));
  document.getElementById('mNext').addEventListener('click', () => stepStore(1));

  // 🎲 隨機抽一家
  document.getElementById('btnGacha').addEventListener('click', () => {
    const vis = getVisibleIndices();
    if (!vis.length) return;
    let pick = vis[Math.floor(Math.random() * vis.length)];
    if (vis.length > 1 && pick === currentIdx) {
      pick = vis[(vis.indexOf(pick) + 1) % vis.length];
    }
    openStoreModal(pick);
  });

  // 📖 摺疊／展開紙書
  const btnFold = document.getElementById('btnFold');
  btnFold.addEventListener('click', () => {
    bookOpen = !bookOpen;
    H.setOpen(bookOpen);
    btnFold.textContent = bookOpen ? '📖 摺疊紙書' : '📖 展開紙書';
    if (!bookOpen) {
      modal.classList.remove('open');
      selectRing.visible = false;
    }
  });

  // 分類篩選（不符分類的店家會優雅摺疊收起！）
  document.getElementById('filterBar').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    activeGroup = btn.dataset.group;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === btn));
    if (!bookOpen) {
      bookOpen = true;
      H.setOpen(true);
      btnFold.textContent = '📖 摺疊紙書';
    }
    storeHandles.forEach((sh, i) => {
      const show = activeGroup === 'all' || sh.item.store.group === activeGroup;
      H.fold(sh.handle, show, (i % 6) * 0.04);
    });
    const vis = getVisibleIndices();
    countEl.textContent =
      activeGroup === 'all'
        ? `收錄 ${stores.length} 家獨立小店 · 點擊屋頂看招牌菜`
        : `篩選顯示 ${vis.length} / ${stores.length} 家小店`;
    if (currentIdx >= 0 && !vis.includes(currentIdx)) {
      modal.classList.remove('open');
      selectRing.visible = false;
    }
  });

  // 日間 / 黃昏 / 深夜 光影切換
  document.querySelectorAll('.mood-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mood-btn').forEach((b) => b.classList.toggle('active', b === btn));
      H.mixMood(btn.dataset.mood);
    });
  });

  // 啟動並展開立體紙雕書
  H.start();
  H.setOpen(true);
}

main();
