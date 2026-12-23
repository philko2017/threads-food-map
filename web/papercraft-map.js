// 台灣 319+ 鄉鎮立體紙雕總覽地圖模組（按需載入）
// 使用本地 vendor/towns-10t.json + vendor/topojson-client.min.js 繪製手作剪紙風格全島地圖，
// 標示已解鎖 3D 紙雕地圖的鄉鎮（如：新北市新店區），並支援手機觸控縮放、拖曳與點選。

const UNLOCKED_TOWNSHIPS = {
  '新北市|新店區': {
    url: './xindian/index.html',
    title: '新店區 3D 立體紙雕美食地圖',
    badge: '已解鎖 3D 紙雕',
  },
};

let topoClientPromise = null;
let topoDataPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('無法載入 ' + src));
    document.head.appendChild(s);
  });
}

async function ensureTopoDeps() {
  if (!window.topojson) {
    if (!topoClientPromise) {
      topoClientPromise = loadScript('./vendor/topojson-client.min.js');
    }
    await topoClientPromise;
  }
  if (!topoDataPromise) {
    topoDataPromise = fetch('./vendor/towns-10t.json').then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  return topoDataPromise;
}

// 台灣本島與離島簡易等距圓柱投影（對齊 120.0E ~ 122.05E, 21.85N ~ 25.35N）
const COS_LAT = Math.cos((23.7 * Math.PI) / 180);
function project([lng, lat]) {
  const x = (lng - 119.3) * COS_LAT * 210 + 40;
  const y = (25.45 - lat) * 210 + 30;
  return [x, y];
}

function ringToPath(ring) {
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = project(ring[i]);
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
  }
  return d + 'Z';
}

function geomToPath(geom) {
  if (!geom) return '';
  if (geom.type === 'Polygon') {
    return geom.coordinates.map(ringToPath).join(' ');
  }
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.map((poly) => poly.map(ringToPath).join(' ')).join(' ');
  }
  return '';
}

function normCity(name = '') {
  return name.replace(/臺/g, '台').trim();
}

export async function mountPapercraftOverview(container, getStores) {
  if (!container) return;
  if (container.dataset.mounted === '1') {
    // 每次切回分頁或資料載入完成時更新店家統計，不重繪整張 SVG
    container._pcUpdateCounts?.();
    return;
  }

  container.innerHTML = `
    <div class="pc-wrap">
      <div class="pc-header">
        <div class="pc-title-row">
          <div>
            <h2 class="pc-title">✂️ 台灣 319 鄉鎮紙雕地圖</h2>
            <p class="pc-sub">點選彩色區域進入 3D 立體紙雕地圖，其餘鄉鎮持續解鎖中</p>
          </div>
          <div class="pc-unlocked-bar" id="pc-unlocked-bar"></div>
        </div>
        <div class="pc-legend">
          <span><i class="pc-dot pc-dot-unlocked"></i>已解鎖 3D 紙雕</span>
          <span><i class="pc-dot pc-dot-has"></i>已有收錄小店</span>
          <span><i class="pc-dot pc-dot-empty"></i>待探索鄉鎮</span>
        </div>
      </div>

      <div class="pc-stage" id="pc-stage">
        <div class="pc-loading" id="pc-loading">正在裁切台灣 368 鄉鎮紙雕圖層…</div>
        <svg id="pc-svg" class="pc-svg" viewBox="0 0 640 820" aria-label="台灣 319 鄉鎮紙雕地圖"></svg>
        <div class="pc-zoom-controls">
          <button type="button" class="pc-zbtn" id="pc-zin" aria-label="放大">＋</button>
          <button type="button" class="pc-zbtn" id="pc-zout" aria-label="縮小">－</button>
          <button type="button" class="pc-zbtn pc-zreset" id="pc-zreset" aria-label="重置全島">全島</button>
        </div>
      </div>

      <div class="pc-drawer hidden" id="pc-drawer">
        <button type="button" class="pc-drawer-close" id="pc-dclose" aria-label="關閉">✕</button>
        <div class="pc-d-badge" id="pc-dbadge">鄉鎮</div>
        <h3 class="pc-d-title" id="pc-dtitle">縣市 鄉鎮</h3>
        <p class="pc-d-desc" id="pc-ddesc"></p>
        <div class="pc-d-actions" id="pc-dactions"></div>
      </div>
    </div>
  `;

  let storeCountMap = new Map();
  function rebuildStoreCountMap() {
    storeCountMap = new Map();
    const list = typeof getStores === 'function' ? getStores() : [];
    for (const s of list) {
      const city = normCity(s['縣市'] || s.city || '');
      const dist = (s['區'] || s['行政區'] || s.district || '').trim();
      if (!city || !dist) continue;
      const key = `${city}|${dist}`;
      storeCountMap.set(key, (storeCountMap.get(key) || 0) + 1);
    }
  }

  function updateStoreCounts() {
    rebuildStoreCountMap();
    const bar = container.querySelector('#pc-unlocked-bar');
    if (bar) {
      bar.innerHTML = Object.entries(UNLOCKED_TOWNSHIPS)
        .map(([key, info]) => {
          const [c, d] = key.split('|');
          const cnt = storeCountMap.get(`${normCity(c)}|${d}`) || 0;
          return `<button type="button" class="pc-unlock-pill" data-key="${key}">✨ ${c}${d}（${cnt} 家）</button>`;
        })
        .join('');
      bar.querySelectorAll('.pc-unlock-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.key;
          const info = UNLOCKED_TOWNSHIPS[k];
          if (info) window.location.href = info.url;
        });
      });
    }
    const paths = container.querySelectorAll('.pc-town');
    paths.forEach((p) => {
      const key = p.dataset.key;
      const isUnlocked = Boolean(UNLOCKED_TOWNSHIPS[key]);
      const count = storeCountMap.get(key) || 0;
      p.classList.toggle('is-unlocked', isUnlocked);
      p.classList.toggle('is-has-stores', !isUnlocked && count > 0);
    });
  }

  try {
    const topo = await ensureTopoDeps();
    const townsGeo = window.topojson.feature(topo, topo.objects.towns);
    const countiesMesh = window.topojson.mesh(topo, topo.objects.counties);

    const svg = container.querySelector('#pc-svg');
    const loading = container.querySelector('#pc-loading');
    if (loading) loading.remove();

    const NS = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = `
      <filter id="pc-pop-shadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="1.2" dy="2.2" stdDeviation="1.4" flood-color="#4a2e18" flood-opacity="0.38" />
      </filter>
    `;
    svg.appendChild(defs);

    const vp = document.createElementNS(NS, 'g');
    vp.setAttribute('id', 'pc-viewport');
    svg.appendChild(vp);

    const townsLayer = document.createElementNS(NS, 'g');
    const unlockedLayer = document.createElementNS(NS, 'g');

    for (const f of townsGeo.features) {
      const pr = f.properties || {};
      const city = normCity(pr.COUNTYNAME || '');
      const town = (pr.TOWNNAME || '').trim();
      const key = `${city}|${town}`;
      const d = geomToPath(f.geometry);
      if (!d) continue;

      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'pc-town');
      path.dataset.key = key;
      path.dataset.city = pr.COUNTYNAME || city;
      path.dataset.town = town;

      if (UNLOCKED_TOWNSHIPS[key]) {
        path.setAttribute('filter', 'url(#pc-pop-shadow)');
        unlockedLayer.appendChild(path);
      } else {
        townsLayer.appendChild(path);
      }
    }

    const countyPath = document.createElementNS(NS, 'path');
    countyPath.setAttribute('d', geomToPath(countiesMesh));
    countyPath.setAttribute('class', 'pc-county-border');

    vp.appendChild(townsLayer);
    vp.appendChild(countyPath);
    vp.appendChild(unlockedLayer);

    // 在已解鎖鄉鎮旁加上小紙卡標籤
    for (const [key] of Object.entries(UNLOCKED_TOWNSHIPS)) {
      const target = unlockedLayer.querySelector(`[data-key="${key}"]`);
      if (target) {
        const bb = target.getBBox();
        const label = document.createElementNS(NS, 'g');
        label.setAttribute('class', 'pc-pin-label');
        label.setAttribute('transform', `translate(${bb.x + bb.width + 6}, ${bb.y + bb.height * 0.45})`);
        label.innerHTML = `
          <rect x="0" y="-11" width="66" height="20" rx="5" fill="#fff7e6" stroke="#2f2118" stroke-width="1.3"></rect>
          <text x="33" y="2.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#b84739">新店 3D ↗</text>
        `;
        label.style.cursor = 'pointer';
        label.addEventListener('click', (e) => {
          e.stopPropagation();
          selectTownship(key, '新北市', '新店區');
        });
        vp.appendChild(label);
      }
    }

    container.dataset.mounted = '1';
    container._pcUpdateCounts = updateStoreCounts;
    updateStoreCounts();

    // 平移與縮放狀態
    let scale = 0.96;
    let tx = -12;
    let ty = 6;
    function applyTransform() {
      vp.setAttribute('transform', `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})`);
    }
    applyTransform();

    function zoomAt(factor, cx = 320, cy = 410) {
      const next = Math.min(8, Math.max(0.85, scale * factor));
      const ratio = next / scale;
      tx = cx - (cx - tx) * ratio;
      ty = cy - (cy - ty) * ratio;
      scale = next;
      applyTransform();
    }

    container.querySelector('#pc-zin').addEventListener('click', () => zoomAt(1.35));
    container.querySelector('#pc-zout').addEventListener('click', () => zoomAt(0.74));
    container.querySelector('#pc-zreset').addEventListener('click', () => {
      scale = 0.96;
      tx = -12;
      ty = 6;
      applyTransform();
    });

    // 滑鼠／單指拖曳＋雙指縮放
    const pointers = new Map();
    let dragMoved = 0;
    let lastPinchDist = 0;

    svg.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) dragMoved = 0;
      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    });

    svg.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const rect = svg.getBoundingClientRect();
      const svgScaleX = 640 / (rect.width || 640);
      const svgScaleY = 820 / (rect.height || 820);

      if (pointers.size === 1) {
        const dx = (e.clientX - prev.x) * svgScaleX;
        const dy = (e.clientY - prev.y) * svgScaleY;
        dragMoved += Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
        tx += dx;
        ty += dy;
        applyTransform();
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (lastPinchDist > 0 && dist > 0) {
          const midX = ((pts[0].x + pts[1].x) / 2 - rect.left) * svgScaleX;
          const midY = ((pts[0].y + pts[1].y) / 2 - rect.top) * svgScaleY;
          zoomAt(dist / lastPinchDist, midX, midY);
        }
        lastPinchDist = dist;
        dragMoved = 99;
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });

    const endPointer = (e) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinchDist = 0;
      if (wasSingle && dragMoved < 7) {
        const path = e.target.closest?.('.pc-town');
        if (path) {
          selectTownship(path.dataset.key, path.dataset.city, path.dataset.town);
        }
      }
    };
    svg.addEventListener('pointerup', endPointer);
    svg.addEventListener('pointercancel', endPointer);

    svg.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const rect = svg.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / (rect.width || 640)) * 640;
        const cy = ((e.clientY - rect.top) / (rect.height || 820)) * 820;
        zoomAt(e.deltaY < 0 ? 1.15 : 0.87, cx, cy);
      },
      { passive: false }
    );

    // 底部鄉鎮資訊抽屜
    const drawer = container.querySelector('#pc-drawer');
    const dBadge = container.querySelector('#pc-dbadge');
    const dTitle = container.querySelector('#pc-dtitle');
    const dDesc = container.querySelector('#pc-ddesc');
    const dActions = container.querySelector('#pc-dactions');
    container.querySelector('#pc-dclose').addEventListener('click', () => {
      drawer.classList.add('hidden');
      container.querySelectorAll('.pc-town.is-selected').forEach((p) => p.classList.remove('is-selected'));
    });

    function selectTownship(key, cityRaw, town) {
      container.querySelectorAll('.pc-town.is-selected').forEach((p) => p.classList.remove('is-selected'));
      const activePath = container.querySelector(`.pc-town[data-key="${key}"]`);
      if (activePath) activePath.classList.add('is-selected');

      const unlocked = UNLOCKED_TOWNSHIPS[key];
      const count = storeCountMap.get(key) || 0;
      dTitle.textContent = `${cityRaw} ${town}`;

      if (unlocked) {
        dBadge.textContent = '✨ 已解鎖 3D 立體紙雕地圖';
        dBadge.className = 'pc-d-badge is-unlocked';
        dDesc.textContent = `目前已收錄 ${count} 家在地獨立小店，包含碧潭吊橋、陽光橋與捷運綠線立體紙雕地標。`;
        dActions.innerHTML = `<a class="pc-go-btn" href="${unlocked.url}">🎨 打開「${town}」3D 立體紙雕地圖 →</a>`;
      } else {
        dBadge.textContent = count > 0 ? `📍 已收錄 ${count} 家小店` : '🗺️ 待探索鄉鎮';
        dBadge.className = 'pc-d-badge';
        dDesc.textContent =
          count > 0
            ? `這個鄉鎮目前已有 ${count} 家脆友小店收錄在地圖中，3D 立體紙雕版正在排隊製作中！`
            : '這個鄉鎮還在等待發掘在地獨立小店，歡迎推薦你的口袋名單給我們！';
        dActions.innerHTML = `<button type="button" class="pc-sec-btn" id="pc-back-map">切回平面地圖查看</button>`;
        dActions.querySelector('#pc-back-map')?.addEventListener('click', () => {
          document.querySelector('.nav-btn[data-tab="map"]')?.click();
        });
      }
      drawer.classList.remove('hidden');
    }
  } catch (err) {
    console.error('載入台灣 319 鄉鎮紙雕地圖失敗:', err);
    container.innerHTML = `
      <div class="empty-state">
        <p><strong>台灣 319 鄉鎮紙雕地圖暫時無法載入</strong></p>
        <p>請重新整理頁面再試一次。</p>
      </div>
    `;
  }
}
