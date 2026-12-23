// 新店區脆友美食地圖資料模組
// 優先即時讀取線上 Google 試算表 CSV（未來試算表新增新店區店家會自動同步），
// 並內建實際街道座標校正表，確保共享行政區預設座標或定位偏差的店家能精準落在對應路名與商圈。

export const SHEET_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vT7Zo-EfTNewLhOCp5wDytErbfiFb6BbIKyYg2sU0TyD_y_dFUY9rnzBDc_060plzJdhKYl3wA7S0BO/pub?gid=163751454&single=true&output=csv';

// 依實際地址校正座標（修正試算表中共用區公所預設座標或偏差座標的店家）
const COORD_OVERRIDES = {
  // 北新路二段121巷（近七張捷運站）
  '飯飯之交 韓式飯捲': { lat: 24.9746, lng: 121.5426 },
  '郝媽手作飯糰·涼麵': { lat: 24.9744, lng: 121.5424 },
  // 三民路美食圈（區公所西側）
  '新店故鄉鵝肉': { lat: 24.9708, lng: 121.5391 },
  '胖胖牛排館': { lat: 24.9698, lng: 121.5403 },
  '食柒串烤店': { lat: 24.9711, lng: 121.5388 },
  // 中正路前段（近北新路／區公所）
  '丼刺-生魚片×丼飯專賣店': { lat: 24.9688, lng: 121.5413 },
  // 寶橋路78巷口（七張東側）
  '小海鹹水雞': { lat: 24.9762, lng: 121.5458 },
  // 花園六路（新烏路南側山區，放在地圖南側山丘區）
  'BellyFlopp Cafe': { lat: 24.9525, lng: 121.5465 },
};

export const FALLBACK_XINDIAN_STORES = [
  {
    id: 'FM-M266CK',
    name: '新店興樓排骨飯',
    category: '在地便當',
    group: 'snack',
    address: '新北市新店區中正路421號',
    threads: 'xinlou2025',
    ig: '',
    intro: '傳承33年古早味排骨飯，金黃酥香厚實排骨超懷舊',
    phone: '02-29116671',
    hours: '',
    lat: 24.9889465,
    lng: 121.5339385,
    recommend: '',
  },
  {
    id: 'FM-ZD7XS8',
    name: '新店故鄉鵝肉',
    category: '小吃',
    group: 'snack',
    address: '新北市新店區三民路104號',
    threads: 'xindian_goose',
    ig: '',
    intro: '每天現煮溫體鵝肉，三民路宵夜好味道',
    phone: '',
    hours: '週一至週六 17:00-24:00（週日公休）',
    lat: 24.9708,
    lng: 121.5391,
    recommend: '',
  },
  {
    id: 'FM-TI06F3',
    name: '新店台南意麵',
    category: '小吃',
    group: 'snack',
    address: '新北市新店區寶橋路216號',
    threads: 'xindian_tainan_noodles',
    ig: '',
    intro: '寶橋路20年老味道，手工肉燥配蒜蓉辣椒',
    phone: '',
    hours: '',
    lat: 24.9773758,
    lng: 121.5491376,
    recommend: '',
  },
  {
    id: 'FM-NE6DFZ',
    name: '晨光沙威瑪＆豬血糕',
    category: '小吃',
    group: 'snack',
    address: '新北市新店區北宜路一段69號',
    threads: 'morninglight_69',
    ig: '',
    intro: '現烤沙威瑪配手工大豬血糕，北宜路人氣小店',
    phone: '',
    hours: '',
    lat: 24.9585388,
    lng: 121.5380985,
    recommend: '現烤沙威瑪、手作豬血糕',
  },
  {
    id: 'FM-3Z97P5',
    name: '新店生德堂青草行',
    category: '特色飲料',
    group: 'cafe',
    address: '新北市新店區大豐路32號',
    threads: 'sindianhealthytea',
    ig: '',
    intro: '1979年創立老字號，台灣本產青草熬煮茶飲',
    phone: '',
    hours: '',
    lat: 24.9797841,
    lng: 121.5399731,
    recommend: '',
  },
  {
    id: 'FM-W10VEU',
    name: '飯飯之交 韓式飯捲',
    category: '異國美食',
    group: 'world',
    address: '新北市新店區北新路二段121巷4號1樓',
    threads: 'meal_mates.food',
    ig: '',
    intro: '七張巷弄韓式飯捲，現點現捲麻油香氣十足',
    phone: '',
    hours: '',
    lat: 24.9746,
    lng: 121.5426,
    recommend: '',
  },
  {
    id: 'FM-EPRQJ3',
    name: '波波咖啡 Bo Coffee Roaster',
    category: '咖啡',
    group: 'cafe',
    address: '新北市新店區車子路139號',
    threads: 'bo_coffee_roaster',
    ig: '',
    intro: '安坑車子路自烘咖啡，手沖單品配手作甜點',
    phone: '',
    hours: '',
    lat: 24.9571979,
    lng: 121.5072619,
    recommend: '',
  },
  {
    id: 'FM-ZVO4XZ',
    name: 'YARRA CAFE',
    category: '早午餐',
    group: 'cafe',
    address: '新北市新店區中央五街32號',
    threads: 'yarrataipei',
    ig: '',
    intro: '央北澳式早午餐，寵物友善空間超愜意',
    phone: '',
    hours: '',
    lat: 24.975379,
    lng: 121.5275101,
    recommend: '',
  },
  {
    id: 'FM-LHPR3B',
    name: '郝媽手作飯糰·涼麵',
    category: '古早味點心',
    group: 'snack',
    address: '新北市新店區北新路二段121巷2號',
    threads: 'haoo__mama',
    ig: '',
    intro: '七張巷口現包古早味飯糰，配料客製超飽足',
    phone: '',
    hours: '',
    lat: 24.9744,
    lng: 121.5424,
    recommend: '',
  },
  {
    id: 'FM-7ZCR9A',
    name: 'BellyFlopp Cafe',
    category: '咖啡',
    group: 'cafe',
    address: '新北市新店區花園六路1號',
    threads: 'bellyfloppcafe',
    ig: '',
    intro: '新店山頭泳池改造咖啡廳，親子寵物都友善',
    phone: '',
    hours: '',
    lat: 24.9525,
    lng: 121.5465,
    recommend: '',
  },
  {
    id: 'FM-SA2M85',
    name: '蒲公英小築',
    category: '咖啡',
    group: 'cafe',
    address: '新北市新店區新店路126號',
    threads: 'pugongyingxiaozhu',
    ig: '',
    intro: '碧潭老街精品手沖咖啡，小巷裡的溫暖角落',
    phone: '',
    hours: '',
    lat: 24.9576417,
    lng: 121.5372274,
    recommend: '',
  },
  {
    id: 'FM-P33001',
    name: '燒哦板前串燒',
    category: '串燒, 居酒屋',
    group: 'izakaya',
    address: '新北市新店區寶強路57-1號',
    threads: 'shaochefstable',
    ig: '',
    intro: '新店寶強路板前炭火串燒小店，主打現烤肉捲、雞肉串與日式小菜',
    phone: '',
    hours: '',
    lat: 24.9790946,
    lng: 121.5435985,
    recommend: '',
  },
  {
    id: 'FM-P33002',
    name: '六食酒串',
    category: '串燒, 居酒屋',
    group: 'izakaya',
    address: '新北市新店區北新路三段216號',
    threads: '69_kushi_',
    ig: '',
    intro: '近大坪林站3號出口的平價獨立串燒小店，下班獨酌配生啤酒剛剛好',
    phone: '',
    hours: '',
    lat: 24.9824096,
    lng: 121.5416009,
    recommend: '',
  },
  {
    id: 'FM-P33003',
    name: '邱比特串燒（新店光明店）',
    category: '串燒, 宵夜',
    group: 'izakaya',
    address: '新北市新店區光明街183號',
    threads: 'cupidbbq01',
    ig: '',
    intro: '新店光明街復古風平價串燒，必點紙包吳郭魚與培根麻糬串',
    phone: '',
    hours: '',
    lat: 24.9620599,
    lng: 121.5395431,
    recommend: '',
  },
  {
    id: 'FM-P33004',
    name: '食柒串烤店',
    category: '串燒, 居酒屋',
    group: 'izakaya',
    address: '新北市新店區三民路111號',
    threads: 'food7_1117',
    ig: '',
    intro: '新店三民路懷舊黑膠客棧風串烤店，牛肋條配清酒蛤蜊湯開到深夜',
    phone: '',
    hours: '',
    lat: 24.9711,
    lng: 121.5388,
    recommend: '',
  },
  {
    id: 'FM-P49001',
    name: '丼刺-生魚片×丼飯專賣店',
    category: '日本料理',
    group: 'world',
    address: '新北市新店區中正路53號',
    threads: 'donci.tw',
    ig: '',
    intro: '新店新鮮生魚片丼飯',
    phone: '',
    hours: '',
    lat: 24.9688,
    lng: 121.5413,
    recommend: '',
  },
  {
    id: 'FM-P51002',
    name: '小海鹹水雞',
    category: '鹹水雞',
    group: 'snack',
    address: '新北市新店區寶橋路78巷口',
    threads: 'sea.20180612',
    ig: '',
    intro: '八年老攤胡麻麻辣雞配冷麵',
    phone: '',
    hours: '',
    lat: 24.9762,
    lng: 121.5458,
    recommend: '',
  },
  {
    id: 'FM-P63001',
    name: 'PIZZA BEAR',
    category: '披薩',
    group: 'world',
    address: '新北市新店區行政街19巷1號1樓',
    threads: 'pizzabear_pizza',
    ig: '',
    intro: '大熊主廚手作底特律風格方形披薩，烤出金黃焦香起司脆邊',
    phone: '',
    hours: '',
    lat: 24.9666714,
    lng: 121.5429461,
    recommend: '',
  },
];

export function classifyGroup(category = '') {
  if (/串燒|居酒屋|宵夜/.test(category)) return 'izakaya';
  if (/咖啡|早午餐|茶|飲/.test(category)) return 'cafe';
  if (/披薩|異國|日本|韓式|義式/.test(category)) return 'world';
  return 'snack';
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cell.trim()); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell.trim());
        if (row.some((v) => v !== '')) rows.push(row);
        row = []; cell = '';
      } else cell += ch;
    }
  }
  if (cell !== '' || row.length) { row.push(cell.trim()); rows.push(row); }
  if (rows.length < 2) return [];
  const head = rows[0];
  return rows.slice(1).map((r) => {
    const obj = {};
    head.forEach((h, idx) => { obj[h] = r[idx] || ''; });
    return obj;
  });
}

export async function loadXindianStores() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(SHEET_CSV_URL, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const text = await res.text();
    const raw = parseCsv(text);
    const xd = raw
      .filter((r) => {
        const area = (r['行政區'] || r['區'] || '') + (r['地址'] || '');
        const status = r['狀態'] || '';
        return area.includes('新店') && status !== '下架' && status !== '歇業';
      })
      .map((r) => {
        const name = r['店名'] || '';
        const override = COORD_OVERRIDES[name];
        const lat = override ? override.lat : parseFloat(r['緯度']);
        const lng = override ? override.lng : parseFloat(r['經度']);
        const cat = r['類別'] || '小吃';
        return {
          id: r['編號'] || r['店ID'] || '',
          name,
          category: cat,
          group: classifyGroup(cat),
          address: r['地址'] || '',
          threads: (r['Threads 帳號'] || r['Threads帳號'] || '').replace(/^@/, ''),
          ig: (r['IG 帳號'] || r['IG帳號'] || '').replace(/^@/, ''),
          intro: r['一句話介紹'] || '',
          phone: r['電話'] || '',
          hours: r['營業時間'] || '',
          lat: Number.isFinite(lat) ? lat : 24.9674,
          lng: Number.isFinite(lng) ? lng : 121.5419,
          recommend: r['推薦餐點'] || '',
        };
      })
      .filter((s) => s.name);
    if (xd.length >= 10) return xd;
  } catch (err) {
    console.warn('[xindian] CSV 載入改用內建基準資料:', err?.message || err);
  }
  return FALLBACK_XINDIAN_STORES;
}
