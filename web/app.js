(() => {
  'use strict';

  const cfg = window.FOOD_MAP_CONFIG || {};
  const VISIBLE_STATUSES = new Set(['確認中', '已確認', '待修改']);
  const GENERIC_CATEGORIES = new Set(['小吃', '餐廳', '甜點', '伴手禮', '酒吧居酒屋', '']);

  const PINNED_CATEGORIES = ['愛心公益', '寵物中途'];

  function normalizeSingleTag(tag) {
    const t = String(tag || '').trim();
    if (!t) return '';
    if (t === '公益小店' || t === '愛心公益') return '愛心公益';
    if (t === '麵線' || t === '素麵線' || t === '麵線糊' || t.includes('麵線')) return '麵線';
    if (t === '古早味美食') return '古早味點心';
    if (t === '港式創意私房料理') return '異國美食';
    return t;
  }

  function parseStoreTags(store) {
    const raw = String(store['類別'] || '').trim();
    const parts = raw.split(/[,、，/]+/).map((p) => p.trim()).filter(Boolean);
    const tags = [];
    const addTag = (t) => {
      const norm = normalizeSingleTag(t);
      if (norm && !tags.includes(norm)) tags.push(norm);
    };

    const text = `${store['店名'] || ''} ${store['一句話介紹'] || ''}`;
    const specialtyRules = [
      [/臭豆腐/, '臭豆腐'],
      [/麵線/, '麵線'],
      [/鹹酥雞|鹽酥雞/, '鹹酥雞'],
      [/蔥抓餅|蔥油抓餅/, '蔥抓餅'],
      [/蔥油餅/, '蔥油餅'],
      [/白糖粿|狀元糕|紅豆餅|車輪餅|地瓜球|粉粿|雞蛋糕|麻糬|豆花|蘿蔔糕|糯米炸|古早味點心/, '古早味點心'],
      [/早午餐/, '早午餐'],
      [/臭臭鍋|鴨血煲|火鍋/, '火鍋'],
      [/河粉|越式|墨西哥|捲餅|塔可|港式|韓式|印度|泰式|拿坡里|希臘|和食|日本神戶/, '異國美食'],
      [/串炸|串揚/, '串炸居酒屋'],
      [/創意料理/, '創意料理'],
      [/芒果乾|梅肉|伴手禮|肉脯|肉鬆|囍餅|喜餅|餅行|餅店/, '伴手禮'],
      [/手路菜|辦桌/, '手路菜'],
      [/茶葉|製茶|茶行/, '茶葉'],
      [/咖啡|珈琲/, '咖啡'],
    ];

    parts.forEach((p) => {
      if (!GENERIC_CATEGORIES.has(p)) {
        addTag(p);
      } else {
        let matched = false;
        specialtyRules.forEach(([re, tag]) => {
          if (re.test(text)) {
            addTag(tag);
            matched = true;
          }
        });
        if (!matched) addTag(p);
      }
    });

    // 跨品項／老店複選補充（即使原本已有主分類，仍補齊兼具的特色標籤）
    if (/臭豆腐/.test(text)) addTag('臭豆腐');
    if (/麵線/.test(text)) addTag('麵線');
    if (/臭臭鍋|鴨血煲|火鍋/.test(text)) addTag('火鍋');
    if (/早午餐/.test(text)) addTag('早午餐');
    if (/咖啡|珈琲/.test(text)) addTag('咖啡');
    if (/越式|墨西哥|港式|韓式|印度|泰式|拿坡里|希臘|日本神戶/.test(text)) addTag('異國美食');
    if (/(1895|1916|1921|1923|1957|1976|50年|60年|62年|66年|百年)/.test(text)) addTag('50年以上老店');
    if (/餅店|餅行|囍餅|喜餅|白糖粿|麻糬|豆花|粉粿|紅豆餅|車輪餅|地瓜球|雞蛋糕|狀元糕|蘿蔔糕|糯米炸/.test(text) && !tags.includes('古早味點心')) {
      addTag('古早味點心');
    }

    if (tags.length === 0) addTag('小吃');
    return tags;
  }

  function enrichStore(store) {
    const _tags = parseStoreTags(store);
    return {
      ...store,
      _tags,
      '類別': _tags.join(', '),
    };
  }

  // 台灣各縣市代表座標（供純宅配或尚無經緯度的店家在地圖上顯示大概位置）
  const CITY_CENTERS = {
    '台北市': [25.0330, 121.5654],
    '新北市': [25.0120, 121.4657],
    '基隆市': [25.1276, 121.7392],
    '桃園市': [24.9936, 121.3010],
    '新竹市': [24.8138, 120.9675],
    '新竹縣': [24.8387, 121.0177],
    '苗栗縣': [24.5602, 120.8214],
    '台中市': [24.1477, 120.6736],
    '彰化縣': [24.0518, 120.5161],
    '南投縣': [23.9609, 120.9719],
    '雲林縣': [23.7092, 120.4313],
    '嘉義市': [23.4801, 120.4491],
    '嘉義縣': [23.4518, 120.2555],
    '台南市': [22.9997, 120.2270],
    '高雄市': [22.6273, 120.3014],
    '屏東縣': [22.5519, 120.5487],
    '宜蘭縣': [24.7021, 121.7377],
    '花蓮縣': [23.9872, 121.6016],
    '台東縣': [22.7972, 121.0714],
    '澎湖縣': [23.5712, 119.5793],
    '金門縣': [24.4493, 118.3767],
    '連江縣': [26.1505, 119.9297],
  };

  // 示範資料（尚未設定 SHEET_CSV_URL 時顯示）
  const DEMO_STORES = [
    {
      '編號': 'FM-DEMO01',
      '送出時間': '2026-11-18T10:00:00+08:00',
      '店名': '巷口手沖咖啡',
      '類別': '咖啡',
      '有沒有實體店面': '是',
      '縣市': '台北市',
      '區': '大安區',
      '地址': '忠孝東路四段100號',
      'Threads 帳號': 'its.all.good.73',
      'IG 帳號': 'its.all.good.73',
      '一句話介紹': '自家烘焙淺焙豆與肉桂捲',
      '推薦餐點': '淺焙手沖單品、肉桂捲',
      '電話': '02-2700-0001',
      '營業時間': '10:00-19:00',
      '緯度': '25.0418',
      '經度': '121.5462',
      '狀態': '已確認',
    },
    {
      '編號': 'FM-DEMO02',
      '送出時間': '2026-11-18T11:30:00+08:00',
      '店名': '阿嬤古早味布朗尼',
      '類別': '甜點',
      '有沒有實體店面': '否',
      '縣市': '新北市',
      '區': '板橋區',
      '地址': '',
      'Threads 帳號': 'its.all.good.73',
      'IG 帳號': '',
      '一句話介紹': '純宅配低糖生巧克力布朗尼',
      '電話': '',
      '營業時間': '週一至週五出貨',
      '緯度': '',
      '經度': '',
      '狀態': '確認中',
    },
    {
      '編號': 'FM-DEMO03',
      '送出時間': '2026-11-18T12:15:00+08:00',
      '店名': '深夜乾麵攤',
      '類別': '小吃',
      '有沒有實體店面': '是',
      '縣市': '台中市',
      '區': '西區',
      '地址': '公益路155號',
      'Threads 帳號': '',
      'IG 帳號': 'its.all.good.73',
      '一句話介紹': '手打麵條配秘製辣油',
      '電話': '',
      '營業時間': '18:00-01:00',
      '緯度': '24.1508',
      '經度': '120.6626',
      '狀態': '確認中',
    },
  ];

  const PUBLIC_RULES_HTML = `
    <div class="rules-section">
      <h4>收錄條件（四項都符合）</h4>
      <ol>
        <li><strong>查得到</strong>：Threads、IG 或 Google 地圖至少一個管道，看得到店家正在營業、有近期貼文。</li>
        <li><strong>是吃的</strong>：餐廳、小吃、咖啡、甜點、飲料、烘焙，以及可以直接吃的伴手禮。</li>
        <li><strong>公開或經同意</strong>：整理自店家公開社群／地圖資訊，或由店家本人與熱心網友登錄。</li>
        <li><strong>資料齊全</strong>：店名、類別、地區，加上至少一個聯絡管道。</li>
      </ol>
      <h4>不收錄，會直接下架</h4>
      <ul>
        <li>借地圖推銷非美食內容：投資理財、加盟招募、課程、直銷、借貸、代購</li>
        <li>高風險商品：電子菸、標榜療效的保健食品、成人或賭博相關</li>
        <li>假店家：帳號不存在、剛開的空帳號、冒用他人店名</li>
        <li>聯絡方式導向不明網址或要求私下匯款</li>
        <li>內容有歧視或攻擊其他店家</li>
      </ul>
      <h4>會請你修改，店家仍留在地圖上</h4>
      <ul>
        <li>地址查不到或定位錯誤、類別選錯、介紹全是廣告詞、同一家店登錄兩次（會合併成一筆）</li>
      </ul>
      <h4>狀態標籤的意思</h4>
      <ul>
        <li><strong>確認中</strong>：已上架，三天內完成審核</li>
        <li><strong>已確認</strong>：通過審核，標籤拿掉</li>
        <li><strong>待修改</strong>：資料需要更正，會私訊通知你</li>
      </ul>
    </div>
  `;

  const state = {
    allStores: [],
    filteredStores: [],
    selectedCategories: [],
    selectedCity: '全部',
    selectedDistrict: '全部',
    searchQuery: '',
    sortBy: 'newest',
    activeStore: null,
    lastSubmittedStore: null,
    shareTargetStore: null,
    map: null,
    clusterGroup: null,
    markersById: new Map(),
    user: {
      loggedIn: false,
      isDemo: false,
      userId: '',
      displayName: '',
      pictureUrl: '',
      role: '食客',
      points: 0,
      level: '🌱 新芽',
      visitedToday: [],
      sharesToday: 0,
    },
    popularityMap: {},
    activeTab: 'map',
    visitList: {},
    onlyVisitListOnMap: false,
    meFilter: 'all',
    meCityFilter: '全部',
  };

  const VISIT_LIST_STORAGE_KEY = 'tfm_visit_list_v1';

  function loadVisitList() {
    try {
      const raw = window.localStorage.getItem(VISIT_LIST_STORAGE_KEY);
      if (!raw) {
        state.visitList = {};
        return;
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const clean = {};
        Object.keys(parsed).forEach((id) => {
          const item = parsed[id];
          if (item && typeof item === 'object' && (item.status === 'want' || item.status === 'visited')) {
            clean[id] = {
              status: item.status,
              addedAt: item.addedAt || new Date().toISOString(),
              visitedAt: item.visitedAt || '',
              source: item.source || 'map',
            };
          }
        });
        state.visitList = clean;
      }
    } catch (_) {
      state.visitList = {};
    }
    updateNavMeBadge();
  }

  function saveVisitList() {
    try {
      window.localStorage.setItem(VISIT_LIST_STORAGE_KEY, JSON.stringify(state.visitList));
    } catch (_) {
      showToast('瀏覽器儲存空間不足，無法儲存拜訪清單');
    }
    updateNavMeBadge();
  }

  function getVisitEntry(storeId) {
    if (!storeId) return null;
    return state.visitList[storeId] || null;
  }

  function getValidVisitEntries() {
    const storeMap = new Map(state.allStores.map((s) => [s['編號'], s]));
    return Object.keys(state.visitList)
      .filter((id) => storeMap.has(id))
      .map((id) => ({
        store: storeMap.get(id),
        entry: state.visitList[id],
      }))
      .sort((a, b) => String(b.entry.addedAt || '').localeCompare(String(a.entry.addedAt || '')));
  }

  function updateNavMeBadge() {
    const badge = document.getElementById('nav-me-badge');
    if (!badge) return;
    const count = state.allStores.length > 0
      ? getValidVisitEntries().length
      : Object.keys(state.visitList).length;
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count === 0);
  }

  function addToVisitList(storeId, source = 'map') {
    if (!storeId) return false;
    if (!state.visitList[storeId]) {
      state.visitList[storeId] = {
        status: 'want',
        addedAt: new Date().toISOString(),
        visitedAt: '',
        source,
      };
      saveVisitList();
      refreshAfterVisitListChange(storeId);
      trackEvent('visit_list_add', { store_id: storeId, source });
      return true;
    }
    return false;
  }

  function removeFromVisitList(storeId) {
    if (!storeId || !state.visitList[storeId]) return false;
    delete state.visitList[storeId];
    saveVisitList();
    if (state.onlyVisitListOnMap && getValidVisitEntries().length === 0) {
      state.onlyVisitListOnMap = false;
    }
    refreshAfterVisitListChange(storeId);
    trackEvent('visit_list_remove', { store_id: storeId });
    return true;
  }

  function toggleVisitStore(storeId, source = 'map') {
    if (getVisitEntry(storeId)) {
      removeFromVisitList(storeId);
      showToast('已從拜訪清單移除');
      return false;
    }
    addToVisitList(storeId, source);
    showToast('❤️ 已加入「我的拜訪清單」');
    return true;
  }

  function setVisitStatus(storeId, nextStatus, source = 'map') {
    if (!storeId) return;
    const existing = state.visitList[storeId];
    const now = new Date().toISOString();
    state.visitList[storeId] = {
      status: nextStatus === 'visited' ? 'visited' : 'want',
      addedAt: existing ? existing.addedAt : now,
      visitedAt: nextStatus === 'visited' ? now : '',
      source: existing ? existing.source : source,
    };
    saveVisitList();
    refreshAfterVisitListChange(storeId);
    trackEvent('visit_list_status', { store_id: storeId, status: nextStatus });
    showToast(nextStatus === 'visited' ? '✅ 已標記為「已踩點」' : '❤️ 已改回「想去」清單');
  }

  function refreshAfterVisitListChange(storeId) {
    applyFilters();
    if (state.activeTab === 'me') {
      renderMeView();
    } else if (state.activeTab === 'tasks' && window.TFM_GACHA && typeof window.TFM_GACHA.syncVisitList === 'function') {
      window.TFM_GACHA.syncVisitList();
    }
    if (state.activeStore && state.activeStore['編號'] === storeId) {
      const entry = state.markersById.get(storeId);
      openStoreDrawer(state.activeStore, entry ? entry.coords : getStoreCoords(state.activeStore), { skipPan: true, skipTrack: true });
    }
  }

  // 預留公開介面，方便「3D 夜市扭蛋機」等擴充模組直接連動拜訪清單
  window.TFM_VISIT_LIST = {
    add: addToVisitList,
    remove: removeFromVisitList,
    toggle: toggleVisitStore,
    setStatus: setVisitStatus,
    get: getVisitEntry,
    getAll: getValidVisitEntries,
  };

  function openStoreOnMapById(storeId) {
    const store = state.allStores.find((x) => x['編號'] === storeId);
    if (!store) return;
    const entry = state.markersById.get(storeId);
    switchTab('map');
    openStoreDrawer(store, entry ? entry.coords : getStoreCoords(store));
  }

  window.TFM_APP = {
    getAllStores: () => state.allStores,
    getStoreCoords,
    openStoreOnMap: openStoreOnMapById,
    showToast,
    trackEvent,
    escHtml,
    isValidSocialHandle,
    switchTab,
    getRecommendedDish,
    hasRecommendedDish,
    renderRecommendedHtml,
    CITY_CENTERS,
  };

  function getLevelByPoints(pts) {
    if (pts >= 100) return '🏆 互推達人';
    if (pts >= 20) return '🔥 熱心店家';
    return '🌱 新芽';
  }

  function getStorePopularity(store) {
    const id = store['編號'];
    if (state.popularityMap[id] != null) return state.popularityMap[id];
    const fromSheet = parseInt(store['人氣值'] || '0', 10);
    return Number.isNaN(fromSheet) ? 0 : fromSheet;
  }

  // 工具函式
  function initAnalytics() {
    const gaId = String(cfg.GA_MEASUREMENT_ID || '').trim();
    if (!/^G-[A-Z0-9]{4,20}$/i.test(gaId)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { anonymize_ip: true });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(script);
  }

  function trackEvent(eventName, params = {}) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  }

  function renderLaunchDateBanner() {
    const todayEl = document.getElementById('stat-today');
    const dayEl = document.getElementById('stat-launch-day');
    if (!todayEl || !dayEl) return;

    const launchStr = String(cfg.LAUNCH_DATE || '2026-11-18').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(launchStr);
    const launchUtc = match
      ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      : Date.UTC(2026, 10, 18);

    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = Number(parts.find((p) => p.type === 'year').value);
    const m = Number(parts.find((p) => p.type === 'month').value);
    const d = Number(parts.find((p) => p.type === 'day').value);

    const pad = (n) => String(n).padStart(2, '0');
    todayEl.textContent = `${y}/${pad(m)}/${pad(d)}`;

    const todayUtc = Date.UTC(y, m - 1, d);
    const dayNum = Math.max(1, Math.floor((todayUtc - launchUtc) / 86400000) + 1);
    dayEl.textContent = dayNum.toLocaleString('zh-TW');
  }

  async function initVisitCounter() {
    const apiUrl = String(cfg.COUNTER_API_URL || '').trim();
    if (!apiUrl || apiUrl === '__COUNTER_API_URL__' || !isAllowedEndpointUrl(apiUrl)) return;

    const bar = document.getElementById('visit-stats-counts');
    const visitorsEl = document.getElementById('stat-visitors');
    const viewsEl = document.getElementById('stat-views');
    if (!bar || !visitorsEl || !viewsEl) return;

    const host = window.location.hostname || '';
    const isLocal = !host || host === 'localhost' || host === '127.0.0.1';
    const visitorKey = 'tfm_visitor_counted_v2';
    const cacheKey = 'tfm_visit_stats_cache_v2';

    let alreadyVisited = false;
    let cachedStats = null;
    try {
      alreadyVisited = window.localStorage.getItem(visitorKey) === '1';
      const rawCache = window.localStorage.getItem(cacheKey);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (parsed && typeof parsed.views === 'number' && typeof parsed.visitors === 'number') {
          cachedStats = parsed;
        }
      }
    } catch (_) {
      alreadyVisited = false;
    }

    function renderStats(visitors, views) {
      const safeViews = Math.max(views, visitors);
      const safeVisitors = Math.min(visitors, safeViews);
      visitorsEl.textContent = safeVisitors.toLocaleString('zh-TW');
      viewsEl.textContent = safeViews.toLocaleString('zh-TW');
      bar.classList.remove('hidden');
      try {
        window.localStorage.setItem(cacheKey, JSON.stringify({ visitors: safeVisitors, views: safeViews }));
      } catch (_) { }
    }

    if (cachedStats) {
      renderStats(cachedStats.visitors, cachedStats.views);
    }

    const mode = isLocal ? 'get' : (alreadyVisited ? 'view' : 'hit');
    const sep = apiUrl.includes('?') ? '&' : '?';

    async function requestCounter(timeoutMs = 8000) {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const res = await fetch(`${apiUrl}${sep}mode=${mode}&_t=${Date.now()}`, {
          method: 'GET',
          signal: ctrl ? ctrl.signal : undefined,
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (!data || !data.ok || typeof data.visitors !== 'number' || typeof data.views !== 'number') {
          return null;
        }
        return data;
      } catch (_) {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    try {
      let data = await requestCounter();
      if (!data) {
        await new Promise((r) => setTimeout(r, 800));
        data = await requestCounter();
      }
      if (!data) return;

      if (mode === 'hit') {
        try { window.localStorage.setItem(visitorKey, '1'); } catch (_) { }
      }
      renderStats(data.visitors, data.views);
    } catch (err) {
      console.warn('載入瀏覽計數器失敗:', err);
    }
  }

  const DEFAULT_RECOMMENDED_TEXT = '等待老闆來推薦';

  function getRecommendedDish(store) {
    const val = String((store && store['推薦餐點']) || '').trim();
    return val || DEFAULT_RECOMMENDED_TEXT;
  }

  function hasRecommendedDish(store) {
    const val = String((store && store['推薦餐點']) || '').trim();
    return Boolean(val && val !== DEFAULT_RECOMMENDED_TEXT);
  }

  function renderRecommendedHtml(store) {
    const hasRec = hasRecommendedDish(store);
    const text = hasRec ? String(store['推薦餐點']).trim() : DEFAULT_RECOMMENDED_TEXT;
    const cls = hasRec ? 'card-recommended' : 'card-recommended is-empty';
    return `<p class="${cls}"><span class="rec-label">🍽️ 推薦餐點：</span><span class="rec-val">${escHtml(text)}</span></p>`;
  }

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isValidSocialHandle(handle) {
    return /^[a-zA-Z0-9._]{1,60}$/.test(String(handle || ''));
  }

  function sanitizePhoneHref(phone) {
    const cleaned = String(phone || '').replace(/[^\d+\-()#\s]/g, '').trim();
    return /\d{5,}/.test(cleaned) ? cleaned : '';
  }

  function isValidPhone(phone) {
    return /^[0-9+\-()#\s]{5,30}$/.test(String(phone || '').trim());
  }

  function isAllowedEndpointUrl(rawUrl, { allowRelative = false } = {}) {
    const val = String(rawUrl || '').trim();
    if (!val) return false;
    if (allowRelative && (val.startsWith('./') || val.startsWith('/'))) return true;
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'https:') return true;
      if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());
    const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    return rows.slice(1).filter((r) => r.some((c) => c.trim() !== '')).map((r) => {
      const obj = Object.create(null);
      headers.forEach((h, idx) => {
        if (h && !FORBIDDEN_KEYS.has(h)) {
          obj[h] = (r[idx] || '').trim();
        }
      });
      return obj;
    });
  }

  function getStoreCoords(store) {
    const lat = parseFloat(store['緯度']);
    const lng = parseFloat(store['經度']);
    if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng, exact: true };
    }
    const center = CITY_CENTERS[store['縣市']];
    if (center) {
      // 同一縣市的無座標店家做微小偏移，避免完全重疊
      const seed = (store['編號'] || store['店名'] || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      const offsetLat = ((seed % 11) - 5) * 0.0025;
      const offsetLng = (((seed >> 3) % 11) - 5) * 0.0025;
      return { lat: center[0] + offsetLat, lng: center[1] + offsetLng, exact: false };
    }
    return null;
  }

  function getStoreShareUrl(storeId) {
    const base = window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : window.location.href.split('?')[0].split('#')[0];
    const url = new URL(base);
    url.searchParams.set('v', '2');
    url.hash = `store=${encodeURIComponent(storeId)}`;
    return url.toString();
  }

  function getThreadsShareUrl(store) {
    const shareUrl = getStoreShareUrl(store['編號']);
    const text = `推薦一家在脆上發現的美食小店「${store['店名']}」（${store['縣市']}${store['區']}｜${store['類別']}）\n${store['一句話介紹'] || ''}\n來脆友美食地圖逛逛：${shareUrl}`.trim();
    return `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`;
  }

  // 初始化地圖（Leaflet + OpenStreetMap）
  function initMap() {
    state.map = L.map('map', {
      center: [23.9739, 120.982],
      zoom: 8,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(state.map);

    state.clusterGroup = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
    });
    state.map.addLayer(state.clusterGroup);
  }

  function populateCitySelects() {
    const cityFilter = document.getElementById('city-filter');
    const formCity = document.getElementById('f-city');
    Object.keys(CITY_CENTERS).forEach((city) => {
      const opt1 = document.createElement('option');
      opt1.value = city;
      opt1.textContent = city;
      cityFilter.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = city;
      opt2.textContent = city;
      formCity.appendChild(opt2);
    });
  }

  function renderDistrictSelect() {
    const districtFilter = document.getElementById('district-filter');
    if (!districtFilter) return;

    if (state.selectedCity === '全部') {
      state.selectedDistrict = '全部';
      districtFilter.innerHTML = '<option value="全部">全部區域</option>';
      districtFilter.value = '全部';
      districtFilter.disabled = true;
      return;
    }

    const counts = new Map();
    state.allStores.forEach((s) => {
      if (s['縣市'] !== state.selectedCity) return;
      const dist = String(s['區'] || '').trim();
      if (dist) counts.set(dist, (counts.get(dist) || 0) + 1);
    });

    const districts = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'));

    if (state.selectedDistrict !== '全部' && !counts.has(state.selectedDistrict)) {
      state.selectedDistrict = '全部';
    }

    districtFilter.innerHTML = [
      '<option value="全部">全部區域</option>',
      ...districts.map(([dist, count]) => `<option value="${escHtml(dist)}">${escHtml(dist)} (${count})</option>`),
    ].join('');
    districtFilter.value = state.selectedDistrict;
    districtFilter.disabled = districts.length === 0;
  }

  async function loadStores() {
    const csvUrl = (cfg.SHEET_CSV_URL || '').trim();
    const isDemo = !csvUrl || csvUrl === '__SHEET_CSV_URL__';
    const banner = document.getElementById('demo-banner');
    banner.classList.toggle('hidden', !isDemo);
    const seedList = Array.isArray(window.SEED_STORES) && window.SEED_STORES.length > 0 ? window.SEED_STORES : DEMO_STORES;

    if (isDemo) {
      banner.innerHTML = `目前顯示首批 ${seedList.length} 家脆友種子店家（設定 <code>config.js</code> 後將改讀即時試算表）。`;
      state.allStores = seedList
        .filter((s) => VISIBLE_STATUSES.has(s['狀態']))
        .map(enrichStore);
      renderCategoryChips();
      updateNavMeBadge();
      renderDistrictSelect();
      applyFilters();
      checkDeepLink();
      return;
    }

    if (!isAllowedEndpointUrl(csvUrl, { allowRelative: true })) {
      console.warn('SHEET_CSV_URL 格式不安全，已改用種子店家資料');
      banner.classList.remove('hidden');
      state.allStores = seedList.map(enrichStore);
      renderCategoryChips();
      updateNavMeBadge();
      renderDistrictSelect();
      applyFilters();
      checkDeepLink();
      return;
    }

    try {
      const res = await fetch(csvUrl, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      const parsed = parseCSV(text);
      state.allStores = parsed
        .filter((s) => s['店名'] && VISIBLE_STATUSES.has(s['狀態']))
        .map(enrichStore);
    } catch (err) {
      console.error('載入試算表失敗:', err);
      showToast('無法讀取試算表資料，暫時顯示種子店家資料');
      banner.classList.remove('hidden');
      state.allStores = seedList.map(enrichStore);
    }
    renderCategoryChips();
    updateNavMeBadge();
    renderDistrictSelect();
    applyFilters();
    checkDeepLink();
    if (state.activeTab === 'papercraft') {
      import('./papercraft-map.js?v=20261223-2')
        .then((mod) => mod.mountPapercraftOverview(document.getElementById('papercraft-content'), () => state.allStores))
        .catch(() => {});
    }
  }

  function renderCategoryChips() {
    const container = document.getElementById('category-chips');
    if (!container) return;
    const counts = new Map();
    state.allStores.forEach((s) => {
      const tags = Array.isArray(s._tags) ? s._tags : parseStoreTags(s);
      tags.forEach((cat) => {
        if (cat) counts.set(cat, (counts.get(cat) || 0) + 1);
      });
    });
    const categories = [...counts.entries()]
      .sort((a, b) => {
        const pa = PINNED_CATEGORIES.indexOf(a[0]);
        const pb = PINNED_CATEGORIES.indexOf(b[0]);
        if (pa !== -1 || pb !== -1) {
          if (pa !== -1 && pb !== -1) return pa - pb;
          return pa !== -1 ? -1 : 1;
        }
        return b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant');
      })
      .map(([cat]) => cat);

    state.selectedCategories = state.selectedCategories.filter((cat) => counts.has(cat));

    const chips = ['全部', ...categories];
    container.innerHTML = chips
      .map((cat) => {
        const isActive = cat === '全部'
          ? state.selectedCategories.length === 0
          : state.selectedCategories.includes(cat);
        return `<button class="chip${isActive ? ' active' : ''}" data-category="${escHtml(cat)}" type="button" aria-pressed="${isActive ? 'true' : 'false'}">${escHtml(cat)}</button>`;
      })
      .join('');
  }

  function updateVisitMapBanner(filteredCount) {
    const banner = document.getElementById('visit-map-banner');
    const textEl = document.getElementById('visit-map-banner-text');
    if (!banner || !textEl) return;
    if (state.onlyVisitListOnMap) {
      textEl.textContent = `❤️ 只顯示我的拜訪清單（${filteredCount} 家）`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function applyFilters() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.allStores.filter((s) => {
      if (state.onlyVisitListOnMap && !getVisitEntry(s['編號'])) return false;
      const tags = Array.isArray(s._tags) ? s._tags : [];
      if (state.selectedCategories.length > 0 && !state.selectedCategories.some((cat) => tags.includes(cat))) return false;
      if (state.selectedCity !== '全部' && s['縣市'] !== state.selectedCity) return false;
      if (state.selectedCity !== '全部' && state.selectedDistrict !== '全部' && s['區'] !== state.selectedDistrict) return false;
      if (q) {
        const hay = `${s['店名']} ${s['一句話介紹']} ${s['推薦餐點'] || ''} ${s['縣市']} ${s['區']} ${tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sortBy === 'newest') {
      filtered.sort((a, b) => String(b['送出時間'] || '').localeCompare(String(a['送出時間'] || '')));
    } else if (state.sortBy === 'popular') {
      filtered.sort((a, b) => getStorePopularity(b) - getStorePopularity(a));
    } else if (state.sortBy === 'city') {
      filtered.sort((a, b) => `${a['縣市']}${a['區']}`.localeCompare(`${b['縣市']}${b['區']}`, 'zh-Hant'));
    } else if (state.sortBy === 'category') {
      filtered.sort((a, b) => String((a._tags && a._tags[0]) || a['類別'] || '').localeCompare(String((b._tags && b._tags[0]) || b['類別'] || ''), 'zh-Hant'));
    }

    state.filteredStores = filtered;
    document.getElementById('store-count-label').textContent = state.onlyVisitListOnMap
      ? `我的拜訪清單 ${filtered.length} 家`
      : `已收錄 ${filtered.length} 家脆友小店`;
    document.getElementById('list-summary').textContent = `共 ${filtered.length} 家`;
    updateVisitMapBanner(filtered.length);

    renderMarkers();
    renderList();
  }

  function createWarmMarkerIcon(store) {
    const label = escHtml(store['店名'] || '');
    const visit = getVisitEntry(store['編號']);
    const pinClass = visit
      ? (visit.status === 'visited' ? 'warm-marker-pin visited' : 'warm-marker-pin saved')
      : 'warm-marker-pin';
    const prefix = visit ? (visit.status === 'visited' ? '✅ ' : '❤️ ') : '';
    return L.divIcon({
      className: 'warm-marker-wrap',
      html: `<div class="${pinClass}"></div><div class="warm-marker-label">${prefix}${label}</div>`,
      iconSize: [120, 56],
      iconAnchor: [60, 32],
    });
  }

  function renderMarkers() {
    state.clusterGroup.clearLayers();
    state.markersById.clear();

    const bounds = [];
    state.filteredStores.forEach((store) => {
      const coords = getStoreCoords(store);
      if (!coords) return;

      const marker = L.marker([coords.lat, coords.lng], {
        title: store['店名'],
        icon: createWarmMarkerIcon(store),
      });
      marker.on('click', () => openStoreDrawer(store, coords));
      state.clusterGroup.addLayer(marker);
      state.markersById.set(store['編號'], { marker, coords, store });
      // 優先以台灣範圍內的店家做 fitBounds，避免海外店家將地圖縮得太遠
      if (coords.lat >= 21 && coords.lat <= 26.5 && coords.lng >= 118 && coords.lng <= 123) {
        bounds.push([coords.lat, coords.lng]);
      }
    });

    if (bounds.length > 0 && !state.activeStore) {
      state.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }

  function statusBadgeHtml(status) {
    if (status === '待修改') return '<span class="badge badge-fix">待修改</span>';
    return '';
  }

  function renderList() {
    const container = document.getElementById('store-list');
    if (state.filteredStores.length === 0) {
      container.innerHTML = '<p style="text-align:center;color:#6b7280;margin-top:32px;">目前沒有符合條件的店家，試著調整篩選或搶先登錄第一家！</p>';
      return;
    }

    container.innerHTML = state.filteredStores
      .map((s) => {
        const deliveryTag = s['有沒有實體店面'] === '否' ? '<span class="badge">純宅配／網購</span>' : '';
        const visit = getVisitEntry(s['編號']);
        const favClass = visit ? (visit.status === 'visited' ? ' is-visited' : ' is-saved') : '';
        const favLabel = visit ? (visit.status === 'visited' ? '✅ 已踩點' : '❤️ 想去') : '🤍 收藏';
        return `
          <article class="store-card-item" data-store-id="${escHtml(s['編號'])}">
            <div class="card-top">
              <h3 class="card-title">${escHtml(s['店名'])}</h3>
              <div class="card-top-right">
                ${statusBadgeHtml(s['狀態'])}
                <button class="card-fav-btn${favClass}" type="button" data-fav-id="${escHtml(s['編號'])}" aria-label="收藏或取消收藏">${favLabel}</button>
              </div>
            </div>
            <div class="badges">
              ${(s._tags || [s['類別']]).map((t) => `<span class="badge badge-cat">${escHtml(t)}</span>`).join('')}
              <span class="badge">${escHtml(s['縣市'])}${escHtml(s['區'])}</span>
              ${deliveryTag}
            </div>
            ${s['一句話介紹'] ? `<p class="card-intro">${escHtml(s['一句話介紹'])}</p>` : ''}
            ${renderRecommendedHtml(s)}
            <p class="card-meta">${s['營業時間'] ? '🕒 ' + escHtml(s['營業時間']) : ''}</p>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('.card-fav-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-fav-id');
        toggleVisitStore(id, 'list');
      });
    });

    container.querySelectorAll('.store-card-item').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-store-id');
        const entry = state.markersById.get(id);
        const store = state.filteredStores.find((x) => x['編號'] === id);
        if (store) {
          switchTab('map');
          openStoreDrawer(store, entry ? entry.coords : getStoreCoords(store));
        }
      });
    });
  }

  function openStoreDrawer(store, coords, options = {}) {
    state.activeStore = store;
    const drawer = document.getElementById('store-drawer');
    const content = document.getElementById('drawer-content');

    const rawThreads = (store['Threads 帳號'] || '').trim().replace(/^@+/, '');
    const rawIg = (store['IG 帳號'] || '').trim().replace(/^@+/, '');
    const threadsHandle = isValidSocialHandle(rawThreads) ? rawThreads : '';
    const igHandle = isValidSocialHandle(rawIg) ? rawIg : '';
    const threadsUrl = threadsHandle ? `https://www.threads.net/@${encodeURIComponent(threadsHandle)}` : '';
    const igUrl = igHandle ? `https://www.instagram.com/${encodeURIComponent(igHandle)}` : '';

    let navUrl = '';
    if (store['有沒有實體店面'] !== '否' && store['地址']) {
      const q = `${store['縣市']}${store['區']}${store['地址']} ${store['店名']}`;
      navUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
    } else if (coords && coords.exact && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
      navUrl = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
    }

    const addressLine = store['有沒有實體店面'] === '否'
      ? `${escHtml(store['縣市'])}${escHtml(store['區'])}（純宅配／網購）`
      : `${escHtml(store['縣市'])}${escHtml(store['區'])}${escHtml(store['地址'])}`;
    const safeTel = sanitizePhoneHref(store['電話']);
    const phoneHtml = store['電話']
      ? (safeTel
        ? `<p class="card-meta">📞 <a href="tel:${escHtml(safeTel)}">${escHtml(store['電話'])}</a></p>`
        : `<p class="card-meta">📞 ${escHtml(store['電話'])}</p>`)
      : '';

    const visit = getVisitEntry(store['編號']);
    const isSaved = Boolean(visit);
    const isVisited = Boolean(visit && visit.status === 'visited');

    content.innerHTML = `
      <div class="card-top" style="padding-right:32px;">
        <h3 class="card-title">${escHtml(store['店名'])}</h3>
        ${statusBadgeHtml(store['狀態'])}
      </div>
      <div class="badges">
        ${(store._tags || [store['類別']]).map((t) => `<span class="badge badge-cat">${escHtml(t)}</span>`).join('')}
        <span class="badge">${escHtml(store['縣市'])}${escHtml(store['區'])}</span>
        ${store['等級徽章'] ? `<span class="badge badge-level">${escHtml(store['等級徽章'])}</span>` : ''}
      </div>
      ${store['一句話介紹'] ? `<p class="card-intro">${escHtml(store['一句話介紹'])}</p>` : ''}
      ${renderRecommendedHtml(store)}
      <p class="card-meta">📍 ${addressLine}</p>
      ${store['營業時間'] ? `<p class="card-meta">🕒 ${escHtml(store['營業時間'])}</p>` : ''}
      ${phoneHtml}

      <div class="drawer-visit-bar">
        <button class="visit-btn ${isSaved ? 'saved' : ''}" id="btn-drawer-fav" type="button">
          ${isSaved ? '❤️ 已在拜訪清單（點此移除）' : '🤍 加入拜訪清單'}
        </button>
        <button class="visit-btn ${isVisited ? 'visited-active' : 'visited'}" id="btn-drawer-visited" type="button">
          ${isVisited ? '✅ 已踩點' : '✓ 標記已踩點'}
        </button>
      </div>

      <div class="drawer-actions">
        <button class="action-btn primary ${threadsUrl ? '' : 'disabled'}" id="btn-visit-threads" type="button" ${threadsUrl ? '' : 'disabled'}>去 Threads</button>
        <button class="action-btn ${igUrl ? '' : 'disabled'}" id="btn-visit-ig" type="button" ${igUrl ? '' : 'disabled'}>去 IG</button>
        <a class="action-btn ${navUrl ? '' : 'disabled'}" id="btn-visit-nav" href="${navUrl || '#'}" target="_blank" rel="noopener noreferrer">導航</a>
        <button class="action-btn" id="btn-drawer-share" type="button">分享店家</button>
      </div>
      <div class="drawer-report">
        <button class="link-muted" id="btn-report-store" type="button">回報資訊有誤</button>
      </div>
    `;

    drawer.classList.remove('hidden');

    if (!options.skipTrack) {
      trackEvent('view_store', {
        store_id: store['編號'],
        store_name: store['店名'],
        store_category: store['類別'],
        store_city: store['縣市'],
      });
    }

    if (coords && state.map && !options.skipPan) {
      state.map.setView([coords.lat, coords.lng], coords.exact ? 15 : 12, { animate: true });
    }

    document.getElementById('btn-drawer-fav').addEventListener('click', () => {
      toggleVisitStore(store['編號'], 'map');
    });
    document.getElementById('btn-drawer-visited').addEventListener('click', () => {
      setVisitStatus(store['編號'], isVisited ? 'want' : 'visited', 'map');
    });

    if (threadsUrl) {
      document.getElementById('btn-visit-threads').addEventListener('click', () => visitStoreExternal(store, threadsUrl, 'threads'));
    }
    if (igUrl) {
      document.getElementById('btn-visit-ig').addEventListener('click', () => visitStoreExternal(store, igUrl, 'ig'));
    }
    if (navUrl) {
      document.getElementById('btn-visit-nav').addEventListener('click', () => {
        trackEvent('click_nav', {
          store_id: store['編號'],
          store_name: store['店名'],
          store_city: store['縣市'],
        });
      });
    }
    document.getElementById('btn-drawer-share').addEventListener('click', () => {
      trackEvent('open_share', {
        store_id: store['編號'],
        store_name: store['店名'],
      });
      openShareModal(store);
    });
    document.getElementById('btn-report-store').addEventListener('click', () => {
      const rawAdmin = String(cfg.ADMIN_THREADS_HANDLE || '').trim().replace(/^@+/, '');
      const adminHandle = isValidSocialHandle(rawAdmin) ? rawAdmin : 'its.all.good.73';
      const msg = `想回報「${store['店名']}」（${store['編號']}）的資訊有誤：`;
      window.open(`https://www.threads.net/intent/post?text=${encodeURIComponent('@' + adminHandle + ' ' + msg)}`, '_blank', 'noopener,noreferrer');
    });
  }

  function openExternalUrl(url) {
    if (window.liff && typeof window.liff.isInClient === 'function' && window.liff.isInClient()) {
      window.liff.openWindow({ url, external: true });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  async function postActionEvent(action, extra = {}) {
    const url = (cfg.EVENT_WEBHOOK_URL || '').trim();
    if (!url || url === '__EVENT_WEBHOOK_URL__' || state.user.isDemo || !isAllowedEndpointUrl(url)) return null;
    try {
      const headers = { 'Content-Type': 'application/json; charset=utf-8' };
      if (window.liff && typeof window.liff.getIDToken === 'function') {
        const idToken = window.liff.getIDToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          userId: state.user.userId,
          displayName: state.user.displayName,
          ...extra,
        }),
      });
      return await res.json().catch(() => null);
    } catch (err) {
      console.warn('事件送出失敗:', err);
      return null;
    }
  }

  async function visitStoreExternal(store, targetUrl, channel) {
    const storeId = store['編號'];
    trackEvent('click_social', {
      channel,
      store_id: storeId,
      store_name: store['店名'],
      store_category: store['類別'],
    });
    if (state.user.loggedIn && store['狀態'] === '已確認' && store['店家 LINE 帳號'] !== state.user.userId) {
      if (!state.user.visitedToday.includes(storeId) && state.user.visitedToday.length < 20) {
        state.user.visitedToday.push(storeId);
        state.user.points += 1;
        state.user.level = getLevelByPoints(state.user.points);
        state.popularityMap[storeId] = getStorePopularity(store) + 1;
        postActionEvent('visit', { storeId, channel });
        showToast('已記錄去逛！+1 點');
      }
    } else if (state.user.loggedIn && store['狀態'] !== '已確認') {
      showToast('已開啟店家頁面（審核中店家暫不計點）');
    }
    openExternalUrl(targetUrl);
  }

  function drawShareCard(store) {
    const canvas = document.getElementById('share-card-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // 背景漸層
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#fff7ed');
    grad.addColorStop(1, '#ffedd5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 卡片內框
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(24, 24, w - 48, h - 48, 22);
    ctx.fill();
    ctx.stroke();

    // 頂部品牌
    ctx.fillStyle = '#ea580c';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('脆友美食地圖｜Threads 獨立美食小店', 52, 74);

    // 類別＋地區標籤
    ctx.fillStyle = '#9a3412';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`${store['類別']}  ·  ${store['縣市']}${store['區']}`, 52, 118);

    // 店名
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(String(store['店名'] || '').slice(0, 14), 52, 182);

    // 一句話介紹
    ctx.fillStyle = '#57534e';
    ctx.font = '24px sans-serif';
    const intro = store['一句話介紹'] || '在 Threads 經營的在地好味道，歡迎來逛逛！';
    ctx.fillText(intro.slice(0, 26), 52, 232);

    // 社群帳號
    ctx.fillStyle = '#78716c';
    ctx.font = '18px sans-serif';
    const socialParts = [];
    if (store['Threads 帳號']) socialParts.push('Threads @' + store['Threads 帳號'].replace(/^@+/, ''));
    if (store['IG 帳號']) socialParts.push('IG @' + store['IG 帳號'].replace(/^@+/, ''));
    ctx.fillText(socialParts.join('   |   ') || '脆友美食地圖收錄店家', 52, 296);

    // 底部專屬編號與網址提示
    ctx.fillStyle = '#ea580c';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`店家代號 ${store['編號']}  ·  掃描或點連結在地圖查看`, 52, 356);
  }

  function openShareModal(store) {
    state.shareTargetStore = store;
    const shareUrl = getStoreShareUrl(store['編號']);
    const defaultText = `推薦一家在脆上發現的美食小店「${store['店名']}」（${store['縣市']}${store['區']}｜${store['類別']}）\n${store['一句話介紹'] || ''}\n來脆友美食地圖逛逛：${shareUrl}`.trim();
    document.getElementById('share-threads-text').value = defaultText;
    drawShareCard(store);
    openModal('share-modal');
  }

  function checkDeepLink() {
    const hashRaw = String(window.location.hash || '').replace(/^#/, '');
    const hashParams = new URLSearchParams(hashRaw);
    const searchParams = new URLSearchParams(window.location.search);

    const mode = (hashParams.get('mode') || searchParams.get('mode') || '').trim().toLowerCase();
    const cityParam = (hashParams.get('city') || searchParams.get('city') || '').trim();
    if (mode === 'gacha') {
      state.pendingGachaCity = cityParam;
      switchTab('tasks');
      return;
    }

    const targetId = (hashParams.get('store') || searchParams.get('store') || '').trim();
    if (!targetId) return;
    const store = state.allStores.find((s) => s['編號'] === targetId);
    if (store) {
      const entry = state.markersById.get(targetId);
      openStoreDrawer(store, entry ? entry.coords : getStoreCoords(store));
    }
  }

  function switchTab(tabName) {
    const prevTab = state.activeTab;
    state.activeTab = tabName;
    if (prevTab === 'tasks' && tabName !== 'tasks' && window.TFM_GACHA && typeof window.TFM_GACHA.pause === 'function') {
      window.TFM_GACHA.pause();
    }
    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    ['map', 'papercraft', 'list', 'tasks', 'me'].forEach((t) => {
      const el = document.getElementById(`view-${t}`);
      if (el) el.classList.toggle('active', t === tabName);
    });
    const showExploreChrome = tabName === 'map' || tabName === 'list';
    const filterBar = document.querySelector('.filter-bar');
    const fabBar = document.querySelector('.fab-bar');
    if (filterBar) filterBar.classList.toggle('hidden', !showExploreChrome);
    if (fabBar) fabBar.classList.toggle('hidden', !showExploreChrome);

    const drawer = document.getElementById('store-drawer');
    if (drawer && tabName !== 'map') {
      drawer.classList.add('hidden');
      state.activeStore = null;
    }
    if (tabName === 'map' && state.map) {
      setTimeout(() => state.map.invalidateSize(), 60);
    } else if (tabName === 'papercraft') {
      import('./papercraft-map.js?v=20261223-2')
        .then((mod) => mod.mountPapercraftOverview(document.getElementById('papercraft-content'), () => state.allStores))
        .catch((err) => console.error('載入紙雕地圖失敗:', err));
    } else if (tabName === 'tasks') {
      renderTasksView();
    } else if (tabName === 'me') {
      renderMeView();
    }
  }

  function openModal(id) {
    document.getElementById(id).classList.remove('hidden');
  }

  function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
  }

  // 表單邏輯
  function initForm() {
    const form = document.getElementById('submit-form');
    const errorBox = document.getElementById('form-error');
    const successBox = document.getElementById('form-success');
    const addressInput = document.getElementById('f-address');
    const addressReq = document.getElementById('address-req');
    const introInput = document.getElementById('f-intro');
    const introCount = document.getElementById('intro-count');
    const recInput = document.getElementById('f-recommended');
    const recCount = document.getElementById('recommended-count');
    const tagChipsBox = document.getElementById('f-category-chips');
    const customTagInput = document.getElementById('f-category-custom');
    const hiddenCategoryInput = document.getElementById('f-category');

    if (tagChipsBox) {
      tagChipsBox.addEventListener('click', (e) => {
        const chip = e.target.closest('.form-tag-chip');
        if (!chip) return;
        chip.classList.toggle('active');
      });
    }

    function collectFormCategory() {
      const selected = tagChipsBox
        ? [...tagChipsBox.querySelectorAll('.form-tag-chip.active')].map((el) => el.getAttribute('data-tag'))
        : [];
      const custom = customTagInput
        ? String(customTagInput.value || '').split(/[,、，/]+/).map((s) => s.trim()).filter(Boolean)
        : [];
      const merged = [];
      [...selected, ...custom].forEach((t) => {
        const norm = normalizeSingleTag(t);
        if (norm && !merged.includes(norm)) merged.push(norm);
      });
      const joined = merged.join(', ');
      if (hiddenCategoryInput) hiddenCategoryInput.value = joined;
      return joined;
    }

    document.querySelectorAll('input[name="有沒有實體店面"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        const hasStore = e.target.value === 'true';
        addressReq.classList.toggle('hidden', !hasStore);
        addressInput.required = hasStore;
      });
    });

    introInput.addEventListener('input', () => {
      const len = [...introInput.value.trim()].length;
      introCount.textContent = `${len} / 30`;
    });

    if (recInput && recCount) {
      recInput.addEventListener('input', () => {
        const len = [...recInput.value.trim()].length;
        recCount.textContent = `${len} / 60`;
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.classList.add('hidden');

      const categoryStr = collectFormCategory();
      const fd = new FormData(form);
      const hasStore = fd.get('有沒有實體店面') === 'true';
      const payload = {
        '店名': String(fd.get('店名') || '').trim(),
        '類別': categoryStr,
        '有沒有實體店面': hasStore,
        '縣市': String(fd.get('縣市') || '').trim(),
        '區': String(fd.get('區') || '').trim(),
        '地址': String(fd.get('地址') || '').trim(),
        'Threads 帳號': String(fd.get('Threads 帳號') || '').trim().replace(/^@+/, ''),
        'IG 帳號': String(fd.get('IG 帳號') || '').trim().replace(/^@+/, ''),
        '一句話介紹': String(fd.get('一句話介紹') || '').trim(),
        '推薦餐點': String(fd.get('推薦餐點') || '').trim(),
        '電話': String(fd.get('電話') || '').trim(),
        '營業時間': String(fd.get('營業時間') || '').trim(),
        '同意聲明': document.getElementById('f-consent').checked,
        '店家 LINE 帳號': state.user.loggedIn ? state.user.userId : '',
        website: String(fd.get('website') || '').trim(),
      };

      if (!payload['店名']) return showFormError('請填寫店名');
      if (!payload['類別']) return showFormError('請至少選擇或輸入一個特色分類');
      if (payload['類別'].length > 60) return showFormError('特色分類合計最多 60 字');
      if (!payload['縣市'] || !payload['區']) return showFormError('請填寫縣市與區');
      if (hasStore && !payload['地址']) return showFormError('有實體店面時請填寫地址');
      if (!payload['Threads 帳號'] && !payload['IG 帳號']) {
        return showFormError('Threads 帳號與 IG 帳號至少要填一個');
      }
      if (payload['Threads 帳號'] && !isValidSocialHandle(payload['Threads 帳號'])) {
        return showFormError('Threads 帳號請填寫純帳號名稱（僅限英數、底線或點號，勿貼網址）');
      }
      if (payload['IG 帳號'] && !isValidSocialHandle(payload['IG 帳號'])) {
        return showFormError('IG 帳號請填寫純帳號名稱（僅限英數、底線或點號，勿貼網址）');
      }
      if (payload['電話'] && !isValidPhone(payload['電話'])) {
        return showFormError('電話格式僅能包含數字與 + - ( ) #');
      }
      if ([...payload['一句話介紹']].length > 30) {
        return showFormError('一句話介紹最多 30 個字');
      }
      if ([...payload['推薦餐點']].length > 60) {
        return showFormError('推薦餐點最多 60 個字');
      }

      const webhookUrl = (cfg.SUBMIT_WEBHOOK_URL || '').trim();
      if (!webhookUrl || webhookUrl === '__SUBMIT_WEBHOOK_URL__') {
        return showFormError('尚未在 config.js 設定 SUBMIT_WEBHOOK_URL（n8n 收單網址）');
      }
      if (!isAllowedEndpointUrl(webhookUrl)) {
        return showFormError('SUBMIT_WEBHOOK_URL 必須為安全的 HTTPS 網址');
      }

      const btn = document.getElementById('btn-submit-form');
      btn.disabled = true;
      btn.textContent = '送出中...';

      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          throw new Error(data.message || '送出失敗，請稍後再試');
        }

        const newStore = enrichStore({
          ...payload,
          '有沒有實體店面': hasStore ? '是' : '否',
          '編號': data.id,
          '送出時間': new Date().toISOString(),
          '狀態': '確認中',
          '緯度': '',
          '經度': '',
        });
        state.lastSubmittedStore = newStore;
        state.allStores.unshift(newStore);
        trackEvent('submit_store_success', {
          store_id: data.id || '',
          store_name: newStore['店名'],
          store_category: newStore['類別'],
          store_city: newStore['縣市'],
        });
        renderCategoryChips();
        renderDistrictSelect();
        applyFilters();

        document.getElementById('success-id').textContent = data.id || '已送出';
        form.classList.add('hidden');
        successBox.classList.remove('hidden');
        form.reset();
        if (tagChipsBox) {
          tagChipsBox.querySelectorAll('.form-tag-chip.active').forEach((c) => c.classList.remove('active'));
        }
        introCount.textContent = '0 / 30';
        if (recCount) recCount.textContent = '0 / 60';
      } catch (err) {
        showFormError(err.message || '網路異常，請稍後再試');
      } finally {
        btn.disabled = false;
        btn.textContent = '送出並立即上架';
      }
    });

    function showFormError(msg) {
      errorBox.textContent = msg;
      errorBox.classList.remove('hidden');
    }

    document.getElementById('btn-view-on-map').addEventListener('click', () => {
      closeModal('form-modal');
      form.classList.remove('hidden');
      successBox.classList.add('hidden');
      switchTab('map');
      if (state.lastSubmittedStore) {
        openStoreDrawer(state.lastSubmittedStore, getStoreCoords(state.lastSubmittedStore));
      }
    });

    document.getElementById('btn-share-threads-new').addEventListener('click', () => {
      if (state.lastSubmittedStore) {
        window.open(getThreadsShareUrl(state.lastSubmittedStore), '_blank', 'noopener,noreferrer');
      }
    });
  }

  function bindEvents() {
    const toggleChipsBtn = document.getElementById('btn-toggle-chips');
    const chipsContainer = document.getElementById('category-chips');
    if (toggleChipsBtn && chipsContainer) {
      toggleChipsBtn.addEventListener('click', () => {
        const expanded = chipsContainer.classList.toggle('expanded');
        toggleChipsBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        toggleChipsBtn.textContent = expanded ? '收合 ▴' : '更多分類 ▾';
        if (state.map) setTimeout(() => state.map.invalidateSize(), 60);
      });
    }

    document.getElementById('category-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      const cat = btn.getAttribute('data-category');
      if (cat === '全部') {
        state.selectedCategories = [];
      } else {
        const idx = state.selectedCategories.indexOf(cat);
        if (idx >= 0) {
          state.selectedCategories.splice(idx, 1);
        } else {
          state.selectedCategories.push(cat);
        }
      }
      renderCategoryChips();
      trackEvent('filter_category', { category: state.selectedCategories.join(',') || '全部' });
      applyFilters();
    });

    document.getElementById('city-filter').addEventListener('change', (e) => {
      state.selectedCity = e.target.value;
      state.selectedDistrict = '全部';
      renderDistrictSelect();
      trackEvent('filter_city', { city: state.selectedCity });
      applyFilters();
    });

    document.getElementById('district-filter').addEventListener('change', (e) => {
      state.selectedDistrict = e.target.value;
      trackEvent('filter_district', { city: state.selectedCity, district: state.selectedDistrict });
      applyFilters();
    });

    document.getElementById('search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      applyFilters();
    });

    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      applyFilters();
    });

    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    document.getElementById('drawer-close').addEventListener('click', () => {
      document.getElementById('store-drawer').classList.add('hidden');
      state.activeStore = null;
    });

    const btnExitVisitMap = document.getElementById('btn-exit-visit-map');
    if (btnExitVisitMap) {
      btnExitVisitMap.addEventListener('click', () => {
        state.onlyVisitListOnMap = false;
        applyFilters();
        showToast('已切換回顯示全部店家');
      });
    }

    document.getElementById('btn-open-form').addEventListener('click', () => {
      document.getElementById('submit-form').classList.remove('hidden');
      document.getElementById('form-success').classList.add('hidden');
      document.getElementById('form-error').classList.add('hidden');
      openModal('form-modal');
    });

    document.getElementById('btn-rules-top').addEventListener('click', () => openModal('rules-modal'));
    const btnCopyright = document.getElementById('btn-copyright-top');
    if (btnCopyright) btnCopyright.addEventListener('click', () => openModal('copyright-modal'));

    document.getElementById('btn-download-card').addEventListener('click', () => {
      const canvas = document.getElementById('share-card-canvas');
      if (!canvas || !state.shareTargetStore) return;
      const safeName = String(state.shareTargetStore['店名'] || 'store')
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
        .replace(/\.{2,}/g, '_')
        .trim() || 'store';
      const link = document.createElement('a');
      link.download = `${safeName}-脆友美食地圖.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      trackEvent('share_store', { method: 'download_card', store_id: state.shareTargetStore['編號'], store_name: state.shareTargetStore['店名'] });
      showToast('已下載宣傳圖卡！');
    });

    document.getElementById('btn-copy-link').addEventListener('click', async () => {
      if (!state.shareTargetStore) return;
      const url = getStoreShareUrl(state.shareTargetStore['編號']);
      trackEvent('share_store', { method: 'copy_link', store_id: state.shareTargetStore['編號'], store_name: state.shareTargetStore['店名'] });
      try {
        await navigator.clipboard.writeText(url);
        showToast('已複製店家專屬連結！');
      } catch (_) {
        showToast('請手動複製連結：' + url);
      }
    });

    document.getElementById('btn-copy-threads-text').addEventListener('click', async () => {
      const text = document.getElementById('share-threads-text').value;
      try {
        await navigator.clipboard.writeText(text);
        showToast('已複製分享文案！');
      } catch (_) {
        showToast('複製失敗，請長按文字複製');
      }
    });

    document.getElementById('btn-share-threads').addEventListener('click', () => {
      const text = document.getElementById('share-threads-text').value;
      if (state.shareTargetStore) {
        trackEvent('share_store', { method: 'threads', store_id: state.shareTargetStore['編號'], store_name: state.shareTargetStore['店名'] });
      }
      openExternalUrl(`https://www.threads.net/intent/post?text=${encodeURIComponent(text)}`);
    });

    document.getElementById('btn-share-line').addEventListener('click', async () => {
      if (!state.shareTargetStore) return;
      const store = state.shareTargetStore;
      trackEvent('share_store', { method: 'line', store_id: store['編號'], store_name: store['店名'] });
      const shareUrl = getStoreShareUrl(store['編號']);
      const text = `${store['店名']}（${store['縣市']}${store['區']}｜${store['類別']}）\n${store['一句話介紹'] || ''}\n👉 ${shareUrl}`.trim();

      if (window.liff && typeof window.liff.isApiAvailable === 'function' && window.liff.isApiAvailable('shareTargetPicker')) {
        try {
          const res = await window.liff.shareTargetPicker([{ type: 'text', text }]);
          if (res) {
            if (state.user.loggedIn && state.user.sharesToday < 5) {
              state.user.sharesToday += 1;
              state.user.points += 3;
              state.user.level = getLevelByPoints(state.user.points);
              postActionEvent('share', { storeId: store['編號'] });
              showToast('LINE 分享成功！+3 點');
            } else {
              showToast('LINE 分享成功！');
            }
          }
          return;
        } catch (err) {
          console.warn('shareTargetPicker error:', err);
        }
      }
      openExternalUrl(`https://line.me/R/msg/text/?${encodeURIComponent(text)}`);
    });

    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModal(el.getAttribute('data-close-modal')));
    });

    document.getElementById('btn-locate').addEventListener('click', () => {
      trackEvent('locate_nearby');
      if (!navigator.geolocation) {
        return showToast('此瀏覽器不支援定位功能');
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          switchTab('map');
          state.map.setView([pos.coords.latitude, pos.coords.longitude], 14, { animate: true });
          showToast('已定位到你附近');
        },
        () => showToast('無法取得定位，請確認瀏覽器權限')
      );
    });

    window.addEventListener('hashchange', checkDeepLink);
  }

  function loginWithLiffOrDemo() {
    const liffId = (cfg.LIFF_ID || '').trim();
    if (liffId && liffId !== '__LIFF_ID__' && window.liff) {
      window.liff.login();
      return;
    }
    state.user = {
      loggedIn: true,
      isDemo: true,
      userId: 'U_DEMO_USER',
      displayName: '體驗小店長',
      pictureUrl: '',
      role: '店家',
      points: 24,
      level: getLevelByPoints(24),
      visitedToday: [],
      sharesToday: 0,
    };
    showToast('已進入體驗預覽模式（尚未綁定 LIFF）');
    renderTasksView();
    renderMeView();
  }

  function renderWipGate(containerId, title, desc) {
    const gate = document.getElementById(containerId);
    gate.innerHTML = `
      <div class="auth-gate-icon">🚧</div>
      <h3>${escHtml(title)}</h3>
      <p>${escHtml(desc)}</p>
      <button class="btn-outline" type="button" data-back-map="1">回地圖逛逛</button>
    `;
    gate.querySelector('[data-back-map]').addEventListener('click', () => switchTab('map'));
  }

  let gachaScriptPromise = null;

  function loadGachaModule() {
    if (window.TFM_GACHA) return Promise.resolve(window.TFM_GACHA);
    if (!gachaScriptPromise) {
      gachaScriptPromise = import('./gacha.js?v=20261223-1')
        .then((mod) => mod.default || window.TFM_GACHA)
        .catch((err) => {
          gachaScriptPromise = null;
          throw err;
        });
    }
    return gachaScriptPromise;
  }

  function renderTasksView() {
    const gate = document.getElementById('tasks-auth-gate');
    const content = document.getElementById('tasks-content');
    if (gate) gate.classList.add('hidden');
    if (!content) return;
    content.classList.remove('hidden');

    if (!window.TFM_GACHA) {
      content.innerHTML = `
        <div class="gacha-loading-box">
          <div class="gacha-loading-spinner" aria-hidden="true"></div>
          <p>正在啟動 3D 夜市扭蛋機...</p>
        </div>
      `;
    }

    loadGachaModule()
      .then((gacha) => {
        if (state.activeTab !== 'tasks') return;
        const initCity = state.pendingGachaCity || '';
        state.pendingGachaCity = '';
        if (gacha && typeof gacha.mount === 'function') {
          gacha.mount(content, { initialCity: initCity });
        }
      })
      .catch((err) => {
        console.error('載入 3D 夜市扭蛋機失敗:', err);
        content.innerHTML = `
          <div class="me-empty-card">
            <div class="me-empty-icon">🎰</div>
            <h3>扭蛋機暫時無法啟動</h3>
            <p>請檢查網路連線後重試，或先回地圖逛逛。</p>
            <div class="me-empty-actions">
              <button class="action-btn primary" type="button" id="btn-gacha-retry">重新啟動</button>
              <button class="action-btn" type="button" id="btn-gacha-back-map">回地圖</button>
            </div>
          </div>
        `;
        const retryBtn = document.getElementById('btn-gacha-retry');
        if (retryBtn) retryBtn.addEventListener('click', () => renderTasksView());
        const backBtn = document.getElementById('btn-gacha-back-map');
        if (backBtn) backBtn.addEventListener('click', () => switchTab('map'));
      });
  }

  function renderMeView() {
    const gate = document.getElementById('me-auth-gate');
    const content = document.getElementById('me-content');
    if (gate) gate.classList.add('hidden');
    if (!content) return;
    content.classList.remove('hidden');

    const entries = getValidVisitEntries();
    const totalCount = entries.length;
    const wantCount = entries.filter((x) => x.entry.status === 'want').length;
    const visitedCount = entries.filter((x) => x.entry.status === 'visited').length;
    const cityCounts = new Map();
    entries.forEach(({ store }) => {
      const c = store['縣市'] || '未分類';
      cityCounts.set(c, (cityCounts.get(c) || 0) + 1);
    });
    const cityCount = cityCounts.size;

    if (state.meCityFilter !== '全部' && !cityCounts.has(state.meCityFilter)) {
      state.meCityFilter = '全部';
    }

    const visibleEntries = entries.filter(({ store, entry }) => {
      if (state.meFilter === 'want' && entry.status !== 'want') return false;
      if (state.meFilter === 'visited' && entry.status !== 'visited') return false;
      if (state.meCityFilter !== '全部' && store['縣市'] !== state.meCityFilter) return false;
      return true;
    });

    const cityOptionsHtml = [
      `<option value="全部" ${state.meCityFilter === '全部' ? 'selected' : ''}>全部縣市 (${totalCount})</option>`,
      ...[...cityCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-Hant'))
        .map(([city, cnt]) => `<option value="${escHtml(city)}" ${state.meCityFilter === city ? 'selected' : ''}>${escHtml(city)} (${cnt})</option>`),
    ].join('');

    let listSectionHtml = '';
    if (totalCount === 0) {
      listSectionHtml = `
        <div class="me-empty-card">
          <div class="me-empty-icon" aria-hidden="true">🍜</div>
          <h3>還沒建立你的拜訪清單</h3>
          <p>逛地圖或清單時點一下「🤍 收藏」，就能把想吃的獨立小店收進這裡，免登入即可自動保存在這支手機上！</p>
          <div class="me-empty-actions">
            <button class="action-btn primary" type="button" data-me-go="map">🗺️ 去地圖逛逛</button>
            <button class="action-btn" type="button" data-me-go="list">📋 去清單找店</button>
          </div>
        </div>
      `;
    } else if (visibleEntries.length === 0) {
      listSectionHtml = `
        <div class="me-empty-card">
          <h3>這個篩選條件下還沒有店家</h3>
          <p>試著切換回「全部」或其他縣市看看你的口袋名單。</p>
          <div class="me-empty-actions">
            <button class="action-btn" type="button" id="btn-me-reset-filter">顯示全部收藏</button>
          </div>
        </div>
      `;
    } else {
      listSectionHtml = `
        <div class="visit-list-stack">
          ${visibleEntries
            .map(({ store, entry }) => {
              const isVisited = entry.status === 'visited';
              const coords = getStoreCoords(store);
              let navUrl = '';
              if (store['有沒有實體店面'] !== '否' && store['地址']) {
                const q = `${store['縣市']}${store['區']}${store['地址']} ${store['店名']}`;
                navUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
              } else if (coords && coords.exact) {
                navUrl = `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
              }
              return `
                <article class="visit-item-card ${isVisited ? 'is-visited' : ''}" data-visit-id="${escHtml(store['編號'])}">
                  <div class="card-top">
                    <h3 class="card-title">${escHtml(store['店名'])}</h3>
                    <span class="visit-status-pill ${isVisited ? 'visited' : 'want'}">
                      ${isVisited ? '✅ 已踩點' : '❤️ 想去'}
                    </span>
                  </div>
                  <div class="badges">
                    ${(store._tags || [store['類別']]).map((t) => `<span class="badge badge-cat">${escHtml(t)}</span>`).join('')}
                    <span class="badge">${escHtml(store['縣市'])}${escHtml(store['區'])}</span>
                  </div>
                  ${store['一句話介紹'] ? `<p class="card-intro">${escHtml(store['一句話介紹'])}</p>` : ''}
                  ${renderRecommendedHtml(store)}
                  ${store['營業時間'] ? `<p class="card-meta">🕒 ${escHtml(store['營業時間'])}</p>` : ''}
                  <div class="visit-item-actions">
                    <button class="visit-mini-btn ${isVisited ? '' : 'primary'}" type="button" data-me-toggle-status="${escHtml(store['編號'])}">
                      ${isVisited ? '↩️ 改回想去' : '✅ 標記已踩點'}
                    </button>
                    <button class="visit-mini-btn" type="button" data-me-open-map="${escHtml(store['編號'])}">📍 地圖看位置</button>
                    ${navUrl ? `<a class="visit-mini-btn" href="${navUrl}" target="_blank" rel="noopener noreferrer">🧭 導航</a>` : ''}
                    <button class="visit-mini-btn danger" type="button" data-me-remove="${escHtml(store['編號'])}">移除</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;
    }

    content.innerHTML = `
      <section class="me-hero-card">
        <div class="me-hero-head">
          <div>
            <h2 class="me-hero-title">❤️ 我的拜訪清單</h2>
            <p class="me-hero-sub">免登入自動存在本機瀏覽器，幫你記住每一間想吃與已踩點的脆友小店。</p>
          </div>
        </div>
        <div class="me-stats-grid">
          <div class="me-stat-box">
            <span class="me-stat-num">${totalCount}</span>
            <span class="me-stat-label">已收藏</span>
          </div>
          <div class="me-stat-box">
            <span class="me-stat-num rose">${wantCount}</span>
            <span class="me-stat-label">想去</span>
          </div>
          <div class="me-stat-box">
            <span class="me-stat-num ok">${visitedCount}</span>
            <span class="me-stat-label">已踩點</span>
          </div>
          <div class="me-stat-box">
            <span class="me-stat-num">${cityCount}</span>
            <span class="me-stat-label">涵蓋縣市</span>
          </div>
        </div>
        <div class="me-hero-actions">
          <button id="btn-me-show-on-map" class="me-map-btn" type="button" ${totalCount === 0 ? 'disabled' : ''}>
            📍 在地圖只看我的拜訪清單 (${totalCount})
          </button>
        </div>
      </section>

      ${totalCount > 0 ? `
        <section class="me-filter-bar" aria-label="篩選我的拜訪清單">
          <div class="me-filter-chips">
            <button class="me-filter-chip ${state.meFilter === 'all' ? 'active' : ''}" type="button" data-me-filter="all">全部 (${totalCount})</button>
            <button class="me-filter-chip ${state.meFilter === 'want' ? 'active' : ''}" type="button" data-me-filter="want">❤️ 想去 (${wantCount})</button>
            <button class="me-filter-chip ${state.meFilter === 'visited' ? 'active' : ''}" type="button" data-me-filter="visited">✅ 已踩點 (${visitedCount})</button>
          </div>
          <select id="me-city-select" class="me-city-select" aria-label="篩選清單縣市">
            ${cityOptionsHtml}
          </select>
        </section>
      ` : ''}

      ${listSectionHtml}

      <section class="me-roadmap-card" aria-label="延伸玩法與功能">
        <div class="me-roadmap-item me-roadmap-row">
          <div>
            <strong>🎰 不知道吃什麼？試試 3D 夜市扭蛋機</strong><br />
            選你住的縣市轉一顆扭蛋，抽到的獨立小店可以直接收進這份拜訪清單。
          </div>
          <button class="visit-mini-btn primary" type="button" data-me-go="tasks">去轉蛋</button>
        </div>
        <div class="me-roadmap-item">
          <strong>☁️ 跨裝置同步 & 店家認領管理</strong><br />
          LINE 帳號串接準備中，上線後可將本機拜訪清單一鍵同步到帳號。
        </div>
      </section>
    `;

    const showOnMapBtn = document.getElementById('btn-me-show-on-map');
    if (showOnMapBtn && totalCount > 0) {
      showOnMapBtn.addEventListener('click', () => {
        state.onlyVisitListOnMap = true;
        state.selectedCategories = [];
        state.selectedCity = state.meCityFilter !== '全部' ? state.meCityFilter : '全部';
        state.selectedDistrict = '全部';
        state.searchQuery = '';
        const citySelect = document.getElementById('city-filter');
        const searchInput = document.getElementById('search-input');
        if (citySelect) citySelect.value = state.selectedCity;
        if (searchInput) searchInput.value = '';
        renderCategoryChips();
        renderDistrictSelect();
        switchTab('map');
        applyFilters();
        showToast('📍 地圖已切換為只顯示你的拜訪清單');
      });
    }

    content.querySelectorAll('[data-me-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.meFilter = btn.getAttribute('data-me-filter') || 'all';
        renderMeView();
      });
    });

    const meCitySelect = document.getElementById('me-city-select');
    if (meCitySelect) {
      meCitySelect.addEventListener('change', (e) => {
        state.meCityFilter = e.target.value;
        renderMeView();
      });
    }

    const resetFilterBtn = document.getElementById('btn-me-reset-filter');
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener('click', () => {
        state.meFilter = 'all';
        state.meCityFilter = '全部';
        renderMeView();
      });
    }

    content.querySelectorAll('[data-me-go]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-me-go')));
    });

    content.querySelectorAll('[data-me-toggle-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-me-toggle-status');
        const cur = getVisitEntry(id);
        setVisitStatus(id, cur && cur.status === 'visited' ? 'want' : 'visited', 'me');
      });
    });

    content.querySelectorAll('[data-me-open-map]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-me-open-map');
        const store = state.allStores.find((x) => x['編號'] === id);
        if (!store) return;
        const entry = state.markersById.get(id);
        switchTab('map');
        openStoreDrawer(store, entry ? entry.coords : getStoreCoords(store));
      });
    });

    content.querySelectorAll('[data-me-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-me-remove');
        removeFromVisitList(id);
        showToast('已從拜訪清單移除');
      });
    });
  }

  async function initLiff() {
    const liffId = (cfg.LIFF_ID || '').trim();
    if (!liffId || liffId === '__LIFF_ID__' || !window.liff) return;
    try {
      await window.liff.init({ liffId });
      if (window.liff.isLoggedIn()) {
        const profile = await window.liff.getProfile();
        state.user.loggedIn = true;
        state.user.isDemo = false;
        state.user.userId = profile.userId;
        state.user.displayName = profile.displayName;
        state.user.pictureUrl = profile.pictureUrl || '';
        const serverProfile = await postActionEvent('get_profile');
        if (serverProfile && serverProfile.ok) {
          state.user.points = serverProfile.points || 0;
          state.user.level = serverProfile.level || getLevelByPoints(state.user.points);
          state.user.role = serverProfile.role || '食客';
        }
      }
    } catch (err) {
      console.warn('LIFF 初始化失敗（仍可使用瀏覽器模式）:', err);
    }
  }

  function init() {
    initAnalytics();
    renderLaunchDateBanner();
    initVisitCounter();
    loadVisitList();
    document.getElementById('rules-inline-body').innerHTML = PUBLIC_RULES_HTML;
    document.getElementById('rules-modal-body').innerHTML = PUBLIC_RULES_HTML;
    populateCitySelects();
    initMap();
    initForm();
    bindEvents();
    const urlTab = new URLSearchParams(window.location.search).get('tab');
    if (['map', 'papercraft', 'list', 'tasks', 'me'].includes(urlTab)) {
      switchTab(urlTab);
    }
    loadStores();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
