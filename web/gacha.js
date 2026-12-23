// 脆友美食地圖 v2：3D 台味夜市扭蛋機（純 Three.js 初號機，按需 Lazy Load）
// 之後 v4 / v5 可直接在此模組內替換為 Blender + MCP 匯出的 .glb 精模與 3D 食物小公仔

const THREE_CDN_URL = 'https://unpkg.com/three@0.160.0/build/three.module.js';

const CATEGORY_COLORS = [
  { match: /咖啡|珈琲/, color: 0x92400e, hex: '#92400e', emoji: '☕' },
  { match: /甜點|古早味點心|烘焙|蛋糕|麵包/, color: 0xec4899, hex: '#ec4899', emoji: '🧁' },
  { match: /精釀|啤酒|酒吧|居酒屋|串炸/, color: 0x7c3aed, hex: '#7c3aed', emoji: '🍺' },
  { match: /熱炒|火鍋|牛肉麵|拉麵/, color: 0xdc2626, hex: '#dc2626', emoji: '🍲' },
  { match: /早午餐|吐司|早餐/, color: 0xeab308, hex: '#ca8a04', emoji: '🥪' },
  { match: /飲料|茶葉/, color: 0x0d9488, hex: '#0d9488', emoji: '🧋' },
  { match: /異國美食/, color: 0x2563eb, hex: '#2563eb', emoji: '🌮' },
];

const DEFAULT_BALL_COLOR = { color: 0xea580c, hex: '#ea580c', emoji: '🍜' };

const TIME_THEMES = {
  day: {
    id: 'day',
    label: '☀️ 美食市集',
    stageClass: 'theme-day',
    ambientColor: 0xfff8ee,
    ambientIntensity: 1.15,
    keyColor: 0xfff3dd,
    keyIntensity: 1.5,
    rimColor: 0xffb36b,
    rimIntensity: 0.9,
    topColor: 0xffe4b5,
    topIntensity: 0.85,
    showFlags: true,
    showBulbs: false,
    tableColor: 0xdeb887,
    shadowOpacity: 0.16,
  },
  sunset: {
    id: 'sunset',
    label: '🌅 傍晚開市',
    stageClass: 'theme-sunset',
    ambientColor: 0xffe6cc,
    ambientIntensity: 1.0,
    keyColor: 0xffc88a,
    keyIntensity: 1.55,
    rimColor: 0xfb7185,
    rimIntensity: 1.25,
    topColor: 0xffd166,
    topIntensity: 1.15,
    showFlags: true,
    showBulbs: true,
    tableColor: 0xd4a373,
    shadowOpacity: 0.2,
  },
  night: {
    id: 'night',
    label: '🏮 暖燈夜市',
    stageClass: 'theme-night',
    ambientColor: 0xffddb3,
    ambientIntensity: 0.85,
    keyColor: 0xffd28a,
    keyIntensity: 1.45,
    rimColor: 0xff8c42,
    rimIntensity: 1.55,
    topColor: 0xffd97d,
    topIntensity: 1.45,
    showFlags: false,
    showBulbs: true,
    tableColor: 0x9c6644,
    shadowOpacity: 0.28,
  },
};

const THEME_ORDER = ['day', 'sunset', 'night'];

function detectSystemTimeTheme() {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

function getThemeForStore(store) {
  const text = `${(store && store['類別']) || ''} ${(store && store['店名']) || ''}`;
  for (const item of CATEGORY_COLORS) {
    if (item.match.test(text)) return item;
  }
  return DEFAULT_BALL_COLOR;
}

function calcDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

class GachaScene3D {
  constructor(canvas, onMachineClick) {
    this.canvas = canvas;
    this.onMachineClick = onMachineClick;
    this.THREE = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.rafId = null;
    this.paused = false;
    this.disposed = false;

    this.machineGroup = null;
    this.legacyShellGroup = null;
    this.blenderMachineObj = null;
    this.knobGroup = null;
    this.balls = [];
    this.heroCapsule = null;
    this.heroTop = null;
    this.heroBottom = null;
    this.sparkles = [];
    this.bulbs = [];
    this.bulbsGroup = null;
    this.flagsGroup = null;
    this.tableMat = null;
    this.shadowMat = null;
    this.lights = {};
    this.candleLight = null;
    this.gltfLoader = null;
    this.propsAnchor = null;
    this.propsCache = {};
    this.activePropsObj = null;
    this.propsPopStart = 0;

    this.animMode = 'idle'; // idle | spinning | dropping | opening | opened
    this.animStart = 0;
    this.onAnimDone = null;

    this.targetRotY = 0;
    this.currentRotY = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointerX = 0;
  }

  async init() {
    const THREE = await import(THREE_CDN_URL);
    if (this.disposed) return false;
    this.THREE = THREE;

    const width = Math.max(260, this.canvas.clientWidth || 340);
    const height = Math.max(260, this.canvas.clientHeight || width);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(0, 1.85, 7.45);
    this.camera.lookAt(0, 0.55, 0);

    try {
      const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
      this.gltfLoader = new GLTFLoader();
    } catch (err) {
      console.warn('GLTFLoader 載入失敗，略過 Blender 餐桌小物:', err);
    }

    this.setupLights();
    this.buildMarketDecor();
    this.buildMachine();
    this.buildTableBase();
    this.loadBlenderMachine();
    this.buildHeroCapsule();
    this.buildSparkles();
    this.applyTheme(TIME_THEMES[gachaState.timeTheme] || TIME_THEMES.day);
    this.bindInteractions();

    this.handleResize = () => {
      if (!this.renderer || !this.camera || !this.canvas) return;
      const w = this.canvas.clientWidth;
      const h = this.canvas.clientHeight;
      if (w > 0 && h > 0) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
      }
    };
    window.addEventListener('resize', this.handleResize);

    this.startLoop();
    return true;
  }

  setupLights() {
    const THREE = this.THREE;
    this.lights.ambient = new THREE.AmbientLight(0xfff8ee, 1.15);
    this.scene.add(this.lights.ambient);

    this.lights.key = new THREE.DirectionalLight(0xfff3dd, 1.5);
    this.lights.key.position.set(3.5, 5.5, 4.5);
    this.scene.add(this.lights.key);

    this.lights.rim = new THREE.PointLight(0xffb36b, 0.9, 12);
    this.lights.rim.position.set(-3.0, 2.5, -2.0);
    this.scene.add(this.lights.rim);

    this.lights.top = new THREE.PointLight(0xffe4b5, 0.85, 10);
    this.lights.top.position.set(0, 3.3, 2.2);
    this.scene.add(this.lights.top);
  }

  buildTableBase() {
    const THREE = this.THREE;
    const host = this.machineGroup || this.scene;
    // 溫潤淺木色圓桌檯面（與機台一起旋轉，營造實體微縮餐桌轉盤感）
    this.tableMat = new THREE.MeshStandardMaterial({
      color: 0xdeb887,
      roughness: 0.72,
      metalness: 0.04,
    });
    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, 0.24, 48), this.tableMat);
    tableTop.position.y = -0.89;
    host.add(tableTop);

    const tableRimMat = new THREE.MeshStandardMaterial({
      color: 0xb07d4f,
      roughness: 0.6,
      metalness: 0.08,
    });
    const tableRim = new THREE.Mesh(new THREE.TorusGeometry(2.56, 0.042, 12, 48), tableRimMat);
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = -0.78;
    host.add(tableRim);

    // 柔和落地圓陰影
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x451a03,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const shadowDisk = new THREE.Mesh(new THREE.CircleGeometry(1.36, 36), this.shadowMat);
    shadowDisk.rotation.x = -Math.PI / 2;
    shadowDisk.position.y = -0.765;
    host.add(shadowDisk);

    // Blender 餐桌小物掛載點（y = -0.77 剛好貼齊圓桌桌面）
    this.propsAnchor = new THREE.Group();
    this.propsAnchor.position.y = -0.77;
    host.add(this.propsAnchor);

    // 晚間小燭台暖光點光源（對齊新燭台位置：右前桌緣，遠離食物！）
    this.candleLight = new THREE.PointLight(0xffb347, 0, 3.8);
    this.candleLight.position.set(0.86, -0.54, 1.88);
    host.add(this.candleLight);
  }

  async loadPropsForTheme(themeId) {
    if (!this.gltfLoader || !this.propsAnchor) return;

    const showObj = (obj) => {
      if (gachaState.timeTheme !== themeId) return;
      Object.values(this.propsCache).forEach((cached) => {
        if (cached) cached.visible = false;
      });
      obj.visible = true;
      obj.scale.setScalar(0.68);
      this.activePropsObj = obj;
      this.propsPopStart = performance.now();
    };

    if (this.propsCache[themeId]) {
      showObj(this.propsCache[themeId]);
      return;
    }

    try {
      const url = `./models/props_${themeId}.glb?v=20261201-1`;
      const gltf = await this.gltfLoader.loadAsync(url);
      if (this.disposed) return;
      const root = gltf.scene;
      root.visible = false;
      this.propsAnchor.add(root);
      this.propsCache[themeId] = root;
      showObj(root);
    } catch (err) {
      console.warn(`載入 Blender 餐桌模型 props_${themeId}.glb 失敗:`, err);
    }
  }

  buildMarketDecor() {
    const THREE = this.THREE;
    const count = 7;
    const wirePoints = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -2.6 + t * 5.2;
      const y = 2.68 - Math.sin(t * Math.PI) * 0.28;
      const z = -1.25;
      wirePoints.push(new THREE.Vector3(x, y, z));
    }

    // 1. 暖燈夜市小燈泡串（傍晚／晚間顯示）
    this.bulbsGroup = new THREE.Group();
    const wireGeo = new THREE.BufferGeometry().setFromPoints(wirePoints);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x78350f });
    this.bulbsGroup.add(new THREE.Line(wireGeo, wireMat));

    for (let i = 0; i < count; i++) {
      const p = wirePoints[i];
      const bulbGeo = new THREE.SphereGeometry(0.088, 12, 12);
      const bulbMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffe49a : 0xffb347,
      });
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(p.x, p.y - 0.08, p.z);
      this.bulbsGroup.add(bulb);
      this.bulbs.push({ mesh: bulb, phase: i * 0.85 });
    }
    this.scene.add(this.bulbsGroup);

    // 2. 白天／傍晚市集三角小彩旗
    this.flagsGroup = new THREE.Group();
    const flagWireMat = new THREE.LineBasicMaterial({ color: 0xb45309 });
    this.flagsGroup.add(new THREE.Line(wireGeo.clone(), flagWireMat));

    const flagPalette = [0xea580c, 0xfbbf24, 0xef4444, 0x10b981, 0xf97316, 0xf59e0b];
    const triShape = new THREE.Shape();
    triShape.moveTo(-0.22, 0);
    triShape.lineTo(0.22, 0);
    triShape.lineTo(0, -0.36);
    triShape.closePath();
    const flagGeo = new THREE.ShapeGeometry(triShape);

    for (let i = 0; i < count - 1; i++) {
      const p1 = wirePoints[i];
      const p2 = wirePoints[i + 1];
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const flagMat = new THREE.MeshStandardMaterial({
        color: flagPalette[i % flagPalette.length],
        roughness: 0.55,
        side: THREE.DoubleSide,
      });
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(midX, midY - 0.01, p1.z);
      flag.rotation.z = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      this.flagsGroup.add(flag);
    }
    this.scene.add(this.flagsGroup);
  }

  applyTheme(theme) {
    if (!theme || !this.lights.ambient) return;
    this.lights.ambient.color.setHex(theme.ambientColor);
    this.lights.ambient.intensity = theme.ambientIntensity;
    this.lights.key.color.setHex(theme.keyColor);
    this.lights.key.intensity = theme.keyIntensity;
    this.lights.rim.color.setHex(theme.rimColor);
    this.lights.rim.intensity = theme.rimIntensity;
    this.lights.top.color.setHex(theme.topColor);
    this.lights.top.intensity = theme.topIntensity;

    if (this.flagsGroup) this.flagsGroup.visible = Boolean(theme.showFlags);
    if (this.bulbsGroup) this.bulbsGroup.visible = Boolean(theme.showBulbs);
    if (this.tableMat) this.tableMat.color.setHex(theme.tableColor);
    if (this.shadowMat) this.shadowMat.opacity = theme.shadowOpacity;
    if (this.candleLight) this.candleLight.intensity = theme.id === 'night' ? 1.4 : 0;
    this.loadPropsForTheme(theme.id);
  }

  async loadBlenderMachine() {
    if (!this.gltfLoader || !this.machineGroup) return;
    try {
      const gltf = await this.gltfLoader.loadAsync('./models/gacha_machine.glb?v=20261130-1');
      if (this.disposed) return;
      this.blenderMachineObj = gltf.scene;
      this.machineGroup.add(this.blenderMachineObj);

      // 隱藏原本的純 Three.js 簡易機殼，保留透明玻璃球倉與 24 顆翻滾彩球
      if (this.legacyShellGroup) {
        this.legacyShellGroup.visible = false;
      }

      // 接軌 Blender 精細旋鈕（GachaKnob），轉蛋時直接 360° 旋轉
      const knob = this.blenderMachineObj.getObjectByName('GachaKnob');
      if (knob) {
        this.knobGroup = knob;
      }
    } catch (err) {
      console.warn('載入 Blender 扭蛋機本體 gacha_machine.glb 失敗，維持純 Three.js 備援機身:', err);
    }
  }

  buildMachine() {
    const THREE = this.THREE;
    this.machineGroup = new THREE.Group();
    this.scene.add(this.machineGroup);

    // 簡易純 Three.js 機殼放進 legacyShellGroup（當 Blender 精模載入完成時自動隱藏）
    this.legacyShellGroup = new THREE.Group();
    this.machineGroup.add(this.legacyShellGroup);

    const redBodyMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.12,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfff7ed,
      roughness: 0.38,
      metalness: 0.05,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.24,
      metalness: 0.72,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      roughness: 0.4,
      metalness: 0.55,
    });

    // 底部底座圓盤
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.24, 0.18, 36), darkMetalMat);
    foot.position.y = -0.68;
    this.legacyShellGroup.add(foot);

    // 紅色主機身（下座）
    const lowerBody = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.12, 1.18, 36), redBodyMat);
    lowerBody.position.y = 0;
    this.legacyShellGroup.add(lowerBody);

    // 金色腰帶環
    const waistRing = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.055, 16, 40), goldMat);
    waistRing.rotation.x = Math.PI / 2;
    waistRing.position.y = 0.59;
    this.legacyShellGroup.add(waistRing);

    // 正面奶油白面板
    const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.14), creamMat);
    frontPlate.position.set(0, 0.0, 1.03);
    this.legacyShellGroup.add(frontPlate);

    // 旋鈕底盤＋可旋轉十字旋鈕
    const knobBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 24), goldMat);
    knobBase.rotation.x = Math.PI / 2;
    knobBase.position.set(0, 0.22, 1.11);
    this.legacyShellGroup.add(knobBase);

    this.knobGroup = new THREE.Group();
    this.knobGroup.position.set(0, 0.22, 1.17);
    const knobBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.1), darkMetalMat);
    const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.11, 16), redBodyMat);
    knobCap.rotation.x = Math.PI / 2;
    this.knobGroup.add(knobBar, knobCap);
    this.legacyShellGroup.add(this.knobGroup);

    // 出蛋口凹槽與擋板
    const chuteFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.12), goldMat);
    chuteFrame.position.set(0, -0.24, 1.08);
    this.legacyShellGroup.add(chuteFrame);

    const chuteHole = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.14), darkMetalMat);
    chuteHole.position.set(0, -0.24, 1.09);
    this.legacyShellGroup.add(chuteHole);

    // 透明壓克力球倉（放在 machineGroup 內，與 Blender 黃銅立柱和紅白遮雨棚無縫結合！）
    const globeGeo = new THREE.CylinderGeometry(1.01, 1.01, 1.54, 40, 1, true);
    const globeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const globe = new THREE.Mesh(globeGeo, globeMat);
    globe.position.y = 1.44;
    globe.renderOrder = 3;
    this.machineGroup.add(globe);

    // 球倉內 24 顆彩色扭蛋球
    const palette = [0xea580c, 0x92400e, 0xec4899, 0xdc2626, 0xeab308, 0x0d9488, 0x7c3aed, 0x2563eb];
    const ballGeo = new THREE.SphereGeometry(0.185, 16, 14);
    const whiteHalfGeo = new THREE.SphereGeometry(0.186, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffbf5, roughness: 0.3 });

    for (let i = 0; i < 24; i++) {
      const ballGroup = new THREE.Group();
      const color = palette[i % palette.length];
      const topMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.25,
        metalness: 0.08,
      });
      const mainMesh = new THREE.Mesh(ballGeo, topMat);
      const bottomMesh = new THREE.Mesh(whiteHalfGeo, whiteMat);
      ballGroup.add(mainMesh, bottomMesh);

      // 均勻散佈在球倉下半部
      const layer = Math.floor(i / 8);
      const angle = (i % 8) * ((Math.PI * 2) / 8) + layer * 0.45;
      const radius = 0.26 + (layer === 1 ? 0.46 : layer === 0 ? 0.38 : 0.22);
      const baseY = 0.88 + layer * 0.32 + (Math.random() - 0.5) * 0.08;
      const bx = Math.cos(angle) * radius;
      const bz = Math.sin(angle) * radius;

      ballGroup.position.set(bx, baseY, bz);
      ballGroup.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.machineGroup.add(ballGroup);

      this.balls.push({
        mesh: ballGroup,
        basePos: new THREE.Vector3(bx, baseY, bz),
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 0.7,
      });
    }

    // 頂部台味夜市紅白條紋遮雨棚圓蓋
    const canopyGroup = new THREE.Group();
    canopyGroup.position.y = 2.38;
    const stripeCount = 12;
    const segAngle = (Math.PI * 2) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const sliceGeo = new THREE.ConeGeometry(0.95, 0.42, 3, 1, false, i * segAngle, segAngle);
      const sliceMat = i % 2 === 0 ? redBodyMat : creamMat;
      const slice = new THREE.Mesh(sliceGeo, sliceMat);
      canopyGroup.add(slice);
    }
    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.045, 14, 36), goldMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = -0.2;
    canopyGroup.add(topRim);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), goldMat);
    finial.position.y = 0.24;
    canopyGroup.add(finial);
    this.legacyShellGroup.add(canopyGroup);
  }

  buildHeroCapsule() {
    const THREE = this.THREE;
    this.heroCapsule = new THREE.Group();
    this.heroCapsule.visible = false;
    this.scene.add(this.heroCapsule);

    const topGeo = new THREE.SphereGeometry(0.46, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    this.heroTopMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.2,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.heroTop = new THREE.Mesh(topGeo, this.heroTopMat);

    const bottomGeo = new THREE.SphereGeometry(0.46, 28, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const bottomMat = new THREE.MeshStandardMaterial({
      color: 0xfffbf5,
      roughness: 0.25,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.heroBottom = new THREE.Mesh(bottomGeo, bottomMat);

    // 上下半蛋殼口緣加一圈細金邊，打開時內外兩面都有實體厚度感
    const lipGeo = new THREE.TorusGeometry(0.456, 0.016, 10, 32);
    const lipMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.65 });
    const topLip = new THREE.Mesh(lipGeo, lipMat);
    topLip.rotation.x = Math.PI / 2;
    this.heroTop.add(topLip);
    const botLip = new THREE.Mesh(lipGeo, lipMat);
    botLip.rotation.x = Math.PI / 2;
    this.heroBottom.add(botLip);

    const bandGeo = new THREE.TorusGeometry(0.46, 0.025, 12, 36);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.22,
      metalness: 0.75,
    });
    this.heroBand = new THREE.Mesh(bandGeo, bandMat);
    this.heroBand.rotation.x = Math.PI / 2;

    this.heroCapsule.add(this.heroTop, this.heroBottom, this.heroBand);
  }

  buildSparkles() {
    const THREE = this.THREE;
    const geo = new THREE.OctahedronGeometry(0.075, 0);
    const colors = [0xfef08a, 0xfbbf24, 0xfb923c, 0xf472b6, 0xffffff];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      const angle = (i / 16) * Math.PI * 2;
      const elev = (Math.random() - 0.35) * 1.4;
      this.sparkles.push({
        mesh,
        dir: new THREE.Vector3(Math.cos(angle), elev, Math.sin(angle) * 0.6).normalize(),
        speed: 1.4 + Math.random() * 1.1,
      });
    }
  }

  bindInteractions() {
    const el = this.canvas;
    const onDown = (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.lastPointerX = e.clientX;
    };
    const onMove = (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointerX;
      if (Math.abs(dx) > 4) this.dragMoved = true;
      this.lastPointerX = e.clientX;
      this.targetRotY = Math.max(-0.85, Math.min(0.85, this.targetRotY + dx * 0.01));
    };
    const onUp = () => {
      if (this.isDragging && !this.dragMoved && this.animMode === 'idle' && typeof this.onMachineClick === 'function') {
        this.onMachineClick();
      }
      this.isDragging = false;
    };

    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    this._cleanupPointer = () => {
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }

  playSpin(capsuleColorHex, onComplete) {
    if (this.heroTopMat) {
      this.heroTopMat.color.setHex(capsuleColorHex || 0xea580c);
    }
    this.targetRotY = 0;
    this.animMode = 'spinning';
    this.animStart = performance.now();
    this.onAnimDone = onComplete;
    if (this.heroCapsule) this.heroCapsule.visible = false;
    this.sparkles.forEach((s) => { s.mesh.visible = false; });
  }

  resetToIdle() {
    this.animMode = 'idle';
    if (this.heroCapsule) this.heroCapsule.visible = false;
    this.sparkles.forEach((s) => { s.mesh.visible = false; });
  }

  setVisibleBallCount(poolCount) {
    if (!this.balls || this.balls.length === 0) return;
    const target = Math.max(0, Math.min(this.balls.length, poolCount));
    this.balls.forEach((b, idx) => {
      b.mesh.visible = idx < target;
    });
  }

  pause() {
    this.paused = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    if (this.disposed) return;
    this.paused = false;
    this.handleResize && this.handleResize();
    if (!this.rafId) this.startLoop();
  }

  startLoop() {
    const tick = (now) => {
      if (this.paused || this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      this.update(now);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  update(now) {
    const t = now * 0.001;

    // 夜市小燈泡柔和閃爍
    for (const b of this.bulbs) {
      const s = 0.88 + Math.sin(t * 2.6 + b.phase) * 0.14;
      b.mesh.scale.setScalar(s);
    }

    // 晚間桌上小燭台微微搖曳暖光
    if (this.candleLight && this.candleLight.intensity > 0) {
      this.candleLight.intensity = 1.25 + Math.sin(t * 7.5) * 0.22 + Math.cos(t * 13.0) * 0.1;
    }

    // 時段切換「上菜彈出」微動畫
    if (this.activePropsObj && this.propsPopStart > 0) {
      const popP = Math.min(1, (now - this.propsPopStart) / 360);
      const easeOut = 1 - Math.pow(1 - popP, 3);
      const s = 0.68 + easeOut * 0.32;
      this.activePropsObj.scale.setScalar(s);
      if (popP >= 1) this.propsPopStart = 0;
    }

    // 機台平滑旋轉阻尼
    this.currentRotY += (this.targetRotY - this.currentRotY) * 0.12;
    if (this.machineGroup) {
      this.machineGroup.rotation.y = this.currentRotY + (this.animMode === 'idle' ? Math.sin(t * 0.7) * 0.07 : 0);
      this.machineGroup.position.x = 0;
      this.machineGroup.position.y = 0;
    }

    if (this.animMode === 'idle') {
      if (this.knobGroup) this.knobGroup.rotation.z *= 0.85;
      for (const b of this.balls) {
        b.mesh.position.y = b.basePos.y + Math.sin(t * b.speed + b.phase) * 0.025;
      }
      return;
    }

    const elapsed = now - this.animStart;

    if (this.animMode === 'spinning') {
      const dur = 1100;
      const p = Math.min(1, elapsed / dur);
      if (this.knobGroup) this.knobGroup.rotation.z = -p * Math.PI * 2;
      if (this.machineGroup) {
        this.machineGroup.position.x = Math.sin(elapsed * 0.055) * 0.055 * (1 - p * 0.3);
        this.machineGroup.position.y = Math.abs(Math.sin(elapsed * 0.04)) * 0.04;
      }
      for (const b of this.balls) {
        const spinA = t * 9 * b.speed + b.phase;
        b.mesh.position.x = b.basePos.x * 0.8 + Math.cos(spinA) * 0.28;
        b.mesh.position.z = b.basePos.z * 0.8 + Math.sin(spinA) * 0.28;
        b.mesh.position.y = 1.05 + Math.abs(Math.sin(spinA * 1.2)) * 0.72;
        b.mesh.rotation.x += 0.18;
        b.mesh.rotation.y += 0.15;
      }
      if (p >= 1) {
        this.animMode = 'dropping';
        this.animStart = now;
        this.heroCapsule.visible = true;
        this.heroTop.position.y = 0;
        this.heroBottom.position.y = 0;
        this.heroTop.rotation.z = 0;
        this.heroBottom.rotation.z = 0;
        this.heroBand.visible = true;
      }
      return;
    }

    if (this.animMode === 'dropping') {
      const dur = 620;
      const p = Math.min(1, elapsed / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      // 從出蛋口飛到鏡頭前偏下中央（保留後方機台棚頂與球倉清晰可見）
      this.heroCapsule.position.set(
        0,
        -0.25 + ease * 0.65 + Math.sin(p * Math.PI) * 0.42,
        1.15 + ease * 2.15,
      );
      const scale = 0.36 + ease * 0.56;
      this.heroCapsule.scale.setScalar(scale);
      this.heroCapsule.rotation.y = p * Math.PI * 2.5;
      this.heroCapsule.rotation.x = Math.sin(p * Math.PI) * 0.45;

      // 球倉慢慢靜止
      for (const b of this.balls) {
        b.mesh.position.lerp(b.basePos, 0.12);
      }

      if (p >= 1) {
        this.animMode = 'opening';
        this.animStart = now;
        this.heroBand.visible = false;
        this.sparkles.forEach((s) => {
          s.mesh.visible = true;
          s.mesh.position.copy(this.heroCapsule.position);
          s.mesh.material.opacity = 1;
        });
      }
      return;
    }

    if (this.animMode === 'opening') {
      const dur = 520;
      const p = Math.min(1, elapsed / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      this.heroTop.position.y = ease * 0.52;
      this.heroTop.rotation.z = -ease * 0.42;
      this.heroBottom.position.y = -ease * 0.42;
      this.heroBottom.rotation.z = ease * 0.25;
      this.heroCapsule.rotation.y += 0.03;

      for (const s of this.sparkles) {
        s.mesh.position.copy(this.heroCapsule.position).addScaledVector(s.dir, ease * s.speed);
        s.mesh.rotation.x += 0.15;
        s.mesh.rotation.y += 0.18;
        s.mesh.material.opacity = Math.max(0, 1 - p);
      }

      if (p >= 1) {
        this.animMode = 'opened';
        this.sparkles.forEach((s) => { s.mesh.visible = false; });
        if (typeof this.onAnimDone === 'function') {
          const cb = this.onAnimDone;
          this.onAnimDone = null;
          cb();
        }
      }
      return;
    }

    if (this.animMode === 'opened') {
      this.heroCapsule.rotation.y += 0.012;
      this.heroCapsule.position.y = 0.4 + Math.sin(t * 2.2) * 0.035;
    }
  }
}

const gachaState = {
  mounted: false,
  container: null,
  selectedCity: '全部',
  selectedCategory: '全部',
  excludeSaved: true,
  nearbyCoords: null, // { lat, lng }
  isSpinning: false,
  currentResult: null,
  popupDismissed: false,
  drawnStores: [], // 本輪已抽出的店家（含配色），顯示在左側蛋殼收集盤（5 顆一行）
  drawnIds: new Set(),
  recentHistory: [],
  scene3d: null,
  webglOk: true,
  timeTheme: detectSystemTimeTheme(),
};

function applyStageTheme(themeId) {
  const theme = TIME_THEMES[themeId] || TIME_THEMES.day;
  gachaState.timeTheme = theme.id;
  const stage = document.getElementById('gacha-stage-card');
  if (stage) {
    stage.classList.remove('theme-day', 'theme-sunset', 'theme-night');
    stage.classList.add(theme.stageClass);
  }
  const btn = document.getElementById('btn-gacha-theme');
  if (btn) {
    btn.textContent = `${theme.label} ↻`;
  }
  if (gachaState.scene3d) {
    gachaState.scene3d.applyTheme(theme);
  }
}

function getApp() {
  return window.TFM_APP || {};
}

function getVisitApi() {
  return window.TFM_VISIT_LIST || null;
}

function getPoolStores() {
  const app = getApp();
  const visitApi = getVisitApi();
  const all = typeof app.getAllStores === 'function' ? app.getAllStores() : [];

  return all.filter((s) => {
    if (gachaState.drawnIds.has(s['編號'])) return false;
    if (gachaState.excludeSaved && visitApi && visitApi.get(s['編號'])) return false;

    if (gachaState.selectedCity === '__NEARBY__') {
      if (!gachaState.nearbyCoords) return false;
      const coords = app.getStoreCoords ? app.getStoreCoords(s) : null;
      if (!coords) return false;
      const dist = calcDistanceKm(gachaState.nearbyCoords.lat, gachaState.nearbyCoords.lng, coords.lat, coords.lng);
      if (dist > 5) return false;
    } else if (gachaState.selectedCity !== '全部' && s['縣市'] !== gachaState.selectedCity) {
      return false;
    }

    if (gachaState.selectedCategory !== '全部') {
      const tags = Array.isArray(s._tags) ? s._tags : [];
      if (!tags.includes(gachaState.selectedCategory)) return false;
    }
    return true;
  });
}

function buildCityOptions() {
  const app = getApp();
  const all = typeof app.getAllStores === 'function' ? app.getAllStores() : [];
  const counts = new Map();
  all.forEach((s) => {
    const c = s['縣市'] || '';
    if (c) counts.set(c, (counts.get(c) || 0) + 1);
  });
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));
  const esc = app.escHtml || ((x) => String(x || ''));

  return [
    `<option value="全部" ${gachaState.selectedCity === '全部' ? 'selected' : ''}>全台灣 (${all.length} 家)</option>`,
    `<option value="__NEARBY__" ${gachaState.selectedCity === '__NEARBY__' ? 'selected' : ''}>📍 我附近 5 公里</option>`,
    ...sorted.map(([city, cnt]) => `<option value="${esc(city)}" ${gachaState.selectedCity === city ? 'selected' : ''}>${esc(city)} (${cnt} 家)</option>`),
  ].join('');
}

function buildCategoryOptions() {
  const app = getApp();
  const all = typeof app.getAllStores === 'function' ? app.getAllStores() : [];
  const counts = new Map();
  all.forEach((s) => {
    (Array.isArray(s._tags) ? s._tags : []).forEach((tag) => {
      if (tag) counts.set(tag, (counts.get(tag) || 0) + 1);
    });
  });
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));
  const esc = app.escHtml || ((x) => String(x || ''));

  return [
    `<option value="全部" ${gachaState.selectedCategory === '全部' ? 'selected' : ''}>全部美食類別</option>`,
    ...sorted.map(([tag, cnt]) => `<option value="${esc(tag)}" ${gachaState.selectedCategory === tag ? 'selected' : ''}>${esc(tag)} (${cnt})</option>`),
  ].join('');
}

function renderDrawnShellsTray() {
  const tray = document.getElementById('gacha-shells-tray');
  if (!tray) return;
  const count = gachaState.drawnStores.length;
  const app = getApp();
  const esc = app.escHtml || ((x) => String(x || ''));

  const shellsHtml = count === 0
    ? '<p class="gacha-shells-empty">轉蛋後，抽過的蛋殼會一顆顆排在這裡（每 5 顆一行）</p>'
    : `<div class="gacha-shells-grid">
        ${gachaState.drawnStores
          .map((item, idx) => `
            <button
              class="gacha-shell-chip"
              type="button"
              data-shell-idx="${idx}"
              style="--shell-color:${item.colorHex};"
              title="#${idx + 1} ${esc(item.store['店名'])}（${esc(item.store['縣市'])}${esc(item.store['區'])}）"
              aria-label="查看第 ${idx + 1} 顆抽到的 ${esc(item.store['店名'])}"
            >
              <span class="shell-top"></span>
              <span class="shell-band"></span>
              <span class="shell-bottom"></span>
            </button>
          `)
          .join('')}
      </div>`;

  tray.innerHTML = `
    <div class="gacha-shells-head">
      <span>已抽出 <strong>${count}</strong> 顆</span>
      ${count > 0 ? '<button id="btn-gacha-refill" class="gacha-refill-btn" type="button">重填</button>' : ''}
    </div>
    ${shellsHtml}
  `;

  const refillBtn = document.getElementById('btn-gacha-refill');
  if (refillBtn) {
    refillBtn.addEventListener('click', () => {
      gachaState.drawnIds.clear();
      gachaState.drawnStores = [];
      gachaState.currentResult = null;
      gachaState.popupDismissed = true;
      if (gachaState.scene3d) gachaState.scene3d.resetToIdle();
      renderDrawnShellsTray();
      renderResultCard();
      updatePoolStatusUI();
      app.showToast && app.showToast('🔄 已將所有扭蛋重新裝回機台！');
    });
  }

  tray.querySelectorAll('[data-shell-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-shell-idx'));
      const item = gachaState.drawnStores[idx];
      if (!item) return;
      gachaState.currentResult = item.store;
      gachaState.popupDismissed = false;
      renderResultCard();
    });
  });
}

function updatePoolStatusUI() {
  const pool = getPoolStores();
  const countEl = document.getElementById('gacha-pool-count');
  const spinBtn = document.getElementById('btn-gacha-spin');
  const cityLabel = gachaState.selectedCity === '全部'
    ? '全台灣'
    : gachaState.selectedCity === '__NEARBY__'
      ? '你附近 5 公里'
      : gachaState.selectedCity;

  if (gachaState.scene3d) {
    gachaState.scene3d.setVisibleBallCount(pool.length);
  }

  if (countEl) {
    if (gachaState.selectedCity === '__NEARBY__' && !gachaState.nearbyCoords) {
      countEl.textContent = '請允許定位，幫你裝填附近 5 公里內的獨立小店';
    } else if (pool.length === 0) {
      countEl.textContent = gachaState.drawnIds.size > 0
        ? `「${cityLabel}」扭蛋已全部抽完！點左側「重填」就能再玩一輪`
        : `「${cityLabel}」目前沒有符合條件的扭蛋（可取消排除已收藏或換個條件）`;
    } else {
      countEl.innerHTML = `機台剩餘 <strong>${pool.length}</strong> 顆「${getApp().escHtml(cityLabel)}」獨立小店扭蛋`;
    }
  }

  if (spinBtn) {
    spinBtn.disabled = gachaState.isSpinning || pool.length === 0;
    spinBtn.textContent = gachaState.isSpinning
      ? '轉動中...'
      : pool.length === 0
        ? '沒有可轉的扭蛋'
        : '🎰 轉一顆扭蛋！';
  }
}

function renderRevealPopup() {
  const popup = document.getElementById('gacha-reveal-popup');
  if (!popup) return;
  const store = gachaState.currentResult;
  if (!store || gachaState.popupDismissed) {
    popup.classList.add('hidden');
    popup.innerHTML = '';
    return;
  }

  const app = getApp();
  const esc = app.escHtml || ((x) => String(x || ''));
  const visitApi = getVisitApi();
  const isSaved = Boolean(visitApi && visitApi.get(store['編號']));
  const theme = getThemeForStore(store);

  const areaText = `${store['縣市'] || ''}${store['區'] || ''}` || '未標示地區';
  const typeText = (Array.isArray(store._tags) && store._tags.length > 0 ? store._tags.join(' · ') : store['類別']) || '獨立美食';
  const rawThreads = (store['Threads 帳號'] || '').trim().replace(/^@+/, '');
  const threadsHandle = app.isValidSocialHandle && app.isValidSocialHandle(rawThreads) ? rawThreads : '';
  const threadsUrl = threadsHandle ? `https://www.threads.net/@${encodeURIComponent(threadsHandle)}` : '';
  const recDish = app.getRecommendedDish ? app.getRecommendedDish(store) : (String(store['推薦餐點'] || '').trim() || '等待老闆來推薦');
  const hasRecDish = app.hasRecommendedDish ? app.hasRecommendedDish(store) : Boolean(String(store['推薦餐點'] || '').trim());

  popup.classList.remove('hidden');
  popup.innerHTML = `
    <div class="gacha-reveal-card" style="--capsule-accent:${theme.hex};">
      <button id="btn-reveal-close" class="gacha-reveal-close" type="button" aria-label="關閉開蛋提示">✕</button>
      <div class="gacha-reveal-badge">${theme.emoji} 轉中這間！</div>
      <dl class="gacha-reveal-fields">
        <div class="gacha-reveal-row">
          <dt>地區</dt>
          <dd>${esc(areaText)}</dd>
        </div>
        <div class="gacha-reveal-row is-name">
          <dt>店名</dt>
          <dd>${esc(store['店名'] || '')}</dd>
        </div>
        <div class="gacha-reveal-row">
          <dt>類型</dt>
          <dd>${esc(typeText)}</dd>
        </div>
        <div class="gacha-reveal-row">
          <dt>推薦餐點</dt>
          <dd>${hasRecDish ? esc(recDish) : `<span class="gacha-reveal-empty">${esc(recDish)}</span>`}</dd>
        </div>
        <div class="gacha-reveal-row">
          <dt>Threads</dt>
          <dd>
            ${threadsHandle
              ? `<a class="gacha-reveal-handle" href="${threadsUrl}" target="_blank" rel="noopener noreferrer">@${esc(threadsHandle)}</a>`
              : '<span class="gacha-reveal-empty">尚無提供</span>'}
          </dd>
        </div>
      </dl>
      <div class="gacha-reveal-actions">
        <button id="btn-reveal-save" class="gacha-reveal-save ${isSaved ? 'saved' : ''}" type="button">
          ${isSaved ? '❤️ 已在清單' : '❤️ 收進清單'}
        </button>
        <button id="btn-reveal-again" class="gacha-reveal-again" type="button">🔄 再扭一顆</button>
      </div>
    </div>
  `;

  const closeBtn = document.getElementById('btn-reveal-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      gachaState.popupDismissed = true;
      if (gachaState.scene3d) gachaState.scene3d.resetToIdle();
      renderRevealPopup();
    });
  }

  const saveBtn = document.getElementById('btn-reveal-save');
  if (saveBtn) {
    saveBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!visitApi) return;
      if (visitApi.get(store['編號'])) {
        visitApi.remove(store['編號']);
        app.showToast && app.showToast('已從拜訪清單移除');
      } else {
        visitApi.add(store['編號'], 'gacha');
        app.showToast && app.showToast('❤️ 已收進「我的拜訪清單」');
      }
      renderRevealPopup();
      renderResultCard();
      renderRecentHistory();
      updatePoolStatusUI();
    });
  }

  const againBtn = document.getElementById('btn-reveal-again');
  if (againBtn) {
    againBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerSpin();
    });
  }
}

function renderResultCard() {
  renderRevealPopup();
  const wrap = document.getElementById('gacha-result-wrap');
  if (!wrap) return;
  const store = gachaState.currentResult;
  if (!store) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  const app = getApp();
  const esc = app.escHtml || ((x) => String(x || ''));
  const visitApi = getVisitApi();
  const visit = visitApi ? visitApi.get(store['編號']) : null;
  const isSaved = Boolean(visit);
  const theme = getThemeForStore(store);

  const areaText = `${store['縣市'] || ''}${store['區'] || ''}` || '未標示地區';
  const typeText = (Array.isArray(store._tags) && store._tags.length > 0 ? store._tags.join(' · ') : store['類別']) || '獨立美食';
  const rawThreads = (store['Threads 帳號'] || '').trim().replace(/^@+/, '');
  const threadsHandle = app.isValidSocialHandle && app.isValidSocialHandle(rawThreads) ? rawThreads : '';
  const threadsUrl = threadsHandle ? `https://www.threads.net/@${encodeURIComponent(threadsHandle)}` : '';

  wrap.classList.remove('hidden');
  wrap.innerHTML = `
    <article class="gacha-result-card" style="--capsule-accent:${theme.hex};">
      <div class="gacha-result-kicker">${theme.emoji} 恭喜轉到這家獨立小店！</div>
      <h3 class="gacha-result-title">${esc(store['店名'])}</h3>
      <div class="gacha-result-meta-grid">
        <div><span>地區</span><strong>${esc(areaText)}</strong></div>
        <div><span>類型</span><strong>${esc(typeText)}</strong></div>
        <div><span>Threads</span><strong>${threadsHandle ? `<a href="${threadsUrl}" target="_blank" rel="noopener noreferrer">@${esc(threadsHandle)}</a>` : '尚無提供'}</strong></div>
      </div>
      ${store['一句話介紹'] ? `<p class="card-intro">${esc(store['一句話介紹'])}</p>` : ''}
      ${app.renderRecommendedHtml ? app.renderRecommendedHtml(store) : `<p class="card-recommended"><span class="rec-label">🍽️ 推薦餐點：</span><span class="rec-val">${esc(String(store['推薦餐點'] || '').trim() || '等待老闆來推薦')}</span></p>`}
      ${store['營業時間'] ? `<p class="card-meta">🕒 ${esc(store['營業時間'])}</p>` : ''}

      <div class="gacha-result-actions">
        <button id="btn-gacha-save" class="gacha-save-btn ${isSaved ? 'saved' : ''}" type="button">
          ${isSaved ? '❤️ 已在我的拜訪清單' : '❤️ 收進我的拜訪清單'}
        </button>
        <button id="btn-gacha-again" class="gacha-again-btn" type="button">🔄 再扭一顆</button>
      </div>

      <div class="gacha-result-links">
        <button id="btn-gacha-map" class="visit-mini-btn" type="button">📍 地圖看位置</button>
        ${threadsUrl ? `<a class="visit-mini-btn" href="${threadsUrl}" target="_blank" rel="noopener noreferrer">去 Threads</a>` : ''}
        ${isSaved ? '<button id="btn-gacha-goto-me" class="visit-mini-btn primary" type="button">👤 看我的清單</button>' : ''}
      </div>
    </article>
  `;

  const saveBtn = document.getElementById('btn-gacha-save');
  if (saveBtn) {
    saveBtn.addEventListener('click', () => {
      if (!visitApi) return;
      if (visitApi.get(store['編號'])) {
        visitApi.remove(store['編號']);
        app.showToast && app.showToast('已從拜訪清單移除');
      } else {
        visitApi.add(store['編號'], 'gacha');
        app.showToast && app.showToast('❤️ 已收進「我的拜訪清單」');
      }
      renderResultCard();
      renderRecentHistory();
      updatePoolStatusUI();
    });
  }

  const againBtn = document.getElementById('btn-gacha-again');
  if (againBtn) {
    againBtn.addEventListener('click', () => triggerSpin());
  }

  const mapBtn = document.getElementById('btn-gacha-map');
  if (mapBtn) {
    mapBtn.addEventListener('click', () => {
      app.openStoreOnMap && app.openStoreOnMap(store['編號']);
    });
  }

  const meBtn = document.getElementById('btn-gacha-goto-me');
  if (meBtn) {
    meBtn.addEventListener('click', () => {
      app.switchTab && app.switchTab('me');
    });
  }
}

function renderRecentHistory() {
  const box = document.getElementById('gacha-history-box');
  if (!box) return;
  if (gachaState.recentHistory.length === 0) {
    box.classList.add('hidden');
    return;
  }

  const app = getApp();
  const esc = app.escHtml || ((x) => String(x || ''));
  const visitApi = getVisitApi();

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="gacha-history-head">剛剛轉過的扭蛋（最近 ${gachaState.recentHistory.length} 顆）</div>
    <div class="gacha-history-list">
      ${gachaState.recentHistory
        .map((s) => {
          const saved = Boolean(visitApi && visitApi.get(s['編號']));
          return `
            <div class="gacha-history-row">
              <div class="gacha-history-info" data-gh-map="${esc(s['編號'])}">
                <strong>${esc(s['店名'])}</strong>
                <span>${esc(s['縣市'])}${esc(s['區'])} · ${esc((s._tags && s._tags[0]) || s['類別'] || '')}</span>
              </div>
              <button class="card-fav-btn ${saved ? 'is-saved' : ''}" type="button" data-gh-fav="${esc(s['編號'])}">
                ${saved ? '❤️ 已存' : '🤍 收藏'}
              </button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  box.querySelectorAll('[data-gh-fav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-gh-fav');
      if (visitApi) visitApi.toggle(id, 'gacha');
    });
  });

  box.querySelectorAll('[data-gh-map]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-gh-map');
      app.openStoreOnMap && app.openStoreOnMap(id);
    });
  });
}

function triggerSpin() {
  if (gachaState.isSpinning) return;
  const pool = getPoolStores();
  const app = getApp();
  if (pool.length === 0) {
    app.showToast && app.showToast('目前條件下沒有可抽的店家，試著調整縣市或類別！');
    return;
  }

  // 避免連續兩次抽到同一家
  let candidates = pool;
  if (gachaState.currentResult && pool.length > 1) {
    candidates = pool.filter((s) => s['編號'] !== gachaState.currentResult['編號']);
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const theme = getThemeForStore(picked);

  gachaState.isSpinning = true;
  gachaState.currentResult = null;
  gachaState.popupDismissed = false;
  renderResultCard();
  updatePoolStatusUI();

  if (navigator.vibrate) {
    try { navigator.vibrate([25, 35, 25]); } catch (_) { }
  }

  app.trackEvent && app.trackEvent('gacha_spin', {
    city: gachaState.selectedCity,
    category: gachaState.selectedCategory,
    store_id: picked['編號'],
    store_name: picked['店名'],
  });

  const finishSpin = () => {
    gachaState.isSpinning = false;
    gachaState.currentResult = picked;
    if (!gachaState.drawnIds.has(picked['編號'])) {
      gachaState.drawnIds.add(picked['編號']);
      gachaState.drawnStores.push({
        store: picked,
        colorHex: theme.hex,
      });
    }
    gachaState.recentHistory = [picked, ...gachaState.recentHistory.filter((x) => x['編號'] !== picked['編號'])].slice(0, 5);
    renderDrawnShellsTray();
    renderResultCard();
    renderRecentHistory();
    updatePoolStatusUI();
  };

  if (gachaState.webglOk && gachaState.scene3d) {
    gachaState.scene3d.playSpin(theme.color, finishSpin);
  } else {
    const fb = document.getElementById('gacha-fallback-ball');
    if (fb) {
      fb.classList.remove('pop');
      fb.classList.add('shaking');
    }
    setTimeout(() => {
      if (fb) {
        fb.classList.remove('shaking');
        fb.classList.add('pop');
      }
      finishSpin();
    }, 900);
  }
}

function requestNearbyForGacha() {
  const app = getApp();
  if (!navigator.geolocation) {
    app.showToast && app.showToast('你的瀏覽器不支援定位功能');
    gachaState.selectedCity = '全部';
    const sel = document.getElementById('gacha-city-select');
    if (sel) sel.value = '全部';
    updatePoolStatusUI();
    return;
  }
  app.showToast && app.showToast('定位中，正在裝填你附近的獨立小店...');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      gachaState.nearbyCoords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      updatePoolStatusUI();
      const pool = getPoolStores();
      app.showToast && app.showToast(`附近 5 公里內找到 ${pool.length} 家獨立小店！`);
    },
    () => {
      app.showToast && app.showToast('無法取得定位，已切回全台灣扭蛋池');
      gachaState.selectedCity = '全部';
      const sel = document.getElementById('gacha-city-select');
      if (sel) sel.value = '全部';
      updatePoolStatusUI();
    },
    { enableHighAccuracy: false, timeout: 8000 },
  );
}

async function mount(container, options = {}) {
  gachaState.container = container;
  if (options.initialCity) {
    const allCities = new Set((getApp().getAllStores ? getApp().getAllStores() : []).map((s) => s['縣市']));
    if (allCities.has(options.initialCity)) {
      gachaState.selectedCity = options.initialCity;
    }
  }

  if (gachaState.mounted && document.getElementById('gacha-stage-canvas')) {
    const citySel = document.getElementById('gacha-city-select');
    const catSel = document.getElementById('gacha-cat-select');
    if (citySel) citySel.innerHTML = buildCityOptions();
    if (catSel) catSel.innerHTML = buildCategoryOptions();
    updatePoolStatusUI();
    renderResultCard();
    renderRecentHistory();
    if (gachaState.scene3d) gachaState.scene3d.resume();
    return;
  }

  gachaState.mounted = true;
  container.innerHTML = `
    <section class="gacha-shell">
      <div class="gacha-header-card">
        <div class="gacha-title-row">
          <h2>🎰 3D 夜市美食扭蛋機</h2>
          <span class="gacha-badge-beta">初號機</span>
        </div>
        <p class="gacha-sub">選你住的縣市，轉一顆直接把抽到的獨立小店收進你的拜訪清單。</p>

        <div class="gacha-controls">
          <select id="gacha-city-select" class="gacha-select" aria-label="選擇扭蛋縣市">
            ${buildCityOptions()}
          </select>
          <select id="gacha-cat-select" class="gacha-select" aria-label="選擇扭蛋美食類別">
            ${buildCategoryOptions()}
          </select>
        </div>

        <label class="gacha-toggle-row">
          <input id="gacha-exclude-saved" type="checkbox" ${gachaState.excludeSaved ? 'checked' : ''} />
          <span>不重複抽到已在「我的拜訪清單」裡的店</span>
        </label>
      </div>

      <div id="gacha-stage-card" class="gacha-stage-card ${TIME_THEMES[gachaState.timeTheme].stageClass}">
        <div class="gacha-stage-topbar">
          <div class="gacha-stage-hint">可左右拖曳轉動機台，或直接點機台轉蛋</div>
          <button id="btn-gacha-theme" class="gacha-theme-btn" type="button" title="依系統時間自動切換，點擊可預覽其他時段">
            ${TIME_THEMES[gachaState.timeTheme].label} ↻
          </button>
        </div>
        <div class="gacha-stage-main">
          <aside id="gacha-shells-tray" class="gacha-shells-tray" aria-label="已抽出的扭蛋殼"></aside>
          <div class="gacha-stage-viewport">
            <canvas id="gacha-stage-canvas" class="gacha-canvas" aria-label="3D 夜市扭蛋機畫面"></canvas>
            <div id="gacha-reveal-popup" class="gacha-reveal-popup hidden" role="status" aria-live="polite"></div>
          </div>
          <div class="gacha-stage-spacer" aria-hidden="true"></div>
        </div>
        <div id="gacha-fallback-ui" class="gacha-fallback hidden">
          <div id="gacha-fallback-ball" class="gacha-fallback-ball">🎰</div>
          <p>2D 輕量模式已啟動</p>
        </div>
        <div class="gacha-stage-footer">
          <p id="gacha-pool-count" class="gacha-pool-count">載入扭蛋池中...</p>
          <button id="btn-gacha-spin" class="gacha-spin-btn" type="button">🎰 轉一顆扭蛋！</button>
        </div>
      </div>

      <div id="gacha-result-wrap" class="hidden"></div>
      <div id="gacha-history-box" class="gacha-history-card hidden"></div>

      <section class="me-roadmap-card">
        <div class="me-roadmap-item">
          <strong>✨ 下一版進化預告</strong><br />
          之後會繼續幫這台扭蛋機加上「三連抽一日行程」與「Blender 3D 台味精模換裝」，把夜市攤位跟食物小公仔做得更精緻。
        </div>
      </section>
    </section>
  `;

  document.getElementById('gacha-city-select').addEventListener('change', (e) => {
    gachaState.selectedCity = e.target.value;
    if (gachaState.selectedCity === '__NEARBY__' && !gachaState.nearbyCoords) {
      requestNearbyForGacha();
    } else {
      updatePoolStatusUI();
    }
  });

  document.getElementById('gacha-cat-select').addEventListener('change', (e) => {
    gachaState.selectedCategory = e.target.value;
    updatePoolStatusUI();
  });

  document.getElementById('gacha-exclude-saved').addEventListener('change', (e) => {
    gachaState.excludeSaved = e.target.checked;
    updatePoolStatusUI();
  });

  document.getElementById('btn-gacha-spin').addEventListener('click', () => triggerSpin());

  const themeBtn = document.getElementById('btn-gacha-theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const idx = THEME_ORDER.indexOf(gachaState.timeTheme);
      const nextId = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyStageTheme(nextId);
    });
  }

  updatePoolStatusUI();
  renderDrawnShellsTray();
  renderResultCard();
  renderRecentHistory();

  const canvas = document.getElementById('gacha-stage-canvas');
  try {
    gachaState.scene3d = new GachaScene3D(canvas, () => triggerSpin());
    await gachaState.scene3d.init();
    gachaState.webglOk = true;
  } catch (err) {
    console.warn('WebGL / Three.js 無法初始化，改用 2D 扭蛋降級模式:', err);
    gachaState.webglOk = false;
    canvas.classList.add('hidden');
    const fb = document.getElementById('gacha-fallback-ui');
    if (fb) fb.classList.remove('hidden');
  }
}

function pause() {
  if (gachaState.scene3d) gachaState.scene3d.pause();
}

function syncVisitList() {
  if (!gachaState.mounted) return;
  updatePoolStatusUI();
  renderDrawnShellsTray();
  renderResultCard();
  renderRecentHistory();
}

const api = { mount, pause, syncVisitList };
window.TFM_GACHA = api;
export default api;
