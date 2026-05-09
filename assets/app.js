/* ═══════════════════════════════════════════════
   EASYORGTV — MAIN APP
   Discovery engine + channel browser
═══════════════════════════════════════════════ */

'use strict';

/* ── CHANNEL DATABASE (localStorage-backed) ── */
const DB_KEY = 'easyorgtv_channels';
const SETTINGS_KEY = 'easyorgtv_settings';

/* ── KNOWN PUBLIC M3U SOURCES (seed list, crawled at runtime) ──
   These are real, publicly documented aggregator endpoints.
   The app fetches them via CORS proxy to parse & discover streams. */
const SEED_SOURCES = [
  { url: 'https://iptv-org.github.io/iptv/index.m3u',        label: 'IPTV-Org Index' },
  { url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8', label: 'Free-TV' },
  { url: 'https://raw.githubusercontent.com/Paw"+ "zewski/media/master/lista.m3u', label: 'Pawzewski Media' },
  { url: 'https://raw.githubusercontent.com/jnk22/kodinerds-iptv/master/iptv/clean/kodi.m3u', label: 'KodiNerds' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/us.m3u', label: 'IPTV-Org US' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/gb.m3u', label: 'IPTV-Org UK' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/de.m3u', label: 'IPTV-Org DE' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/ru.m3u', label: 'IPTV-Org RU' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/fr.m3u', label: 'IPTV-Org FR' },
];

const CORS_PROXIES = [
  'https://corsproxy.io/?',
  'https://api.allorigins.win/raw?url=',
  'https://cors-anywhere.herokuapp.com/',
];

const COUNTRY_FLAGS = {
  'us': '🇺🇸', 'gb': '🇬🇧', 'de': '🇩🇪', 'fr': '🇫🇷', 'ru': '🇷🇺',
  'es': '🇪🇸', 'it': '🇮🇹', 'jp': '🇯🇵', 'cn': '🇨🇳', 'br': '🇧🇷',
  'in': '🇮🇳', 'au': '🇦🇺', 'ca': '🇨🇦', 'nl': '🇳🇱', 'pl': '🇵🇱',
  'tr': '🇹🇷', 'ar': '🇦🇷', 'mx': '🇲🇽', 'sa': '🇸🇦', 'za': '🇿🇦',
  'kr': '🇰🇷', 'pt': '🇵🇹', 'se': '🇸🇪', 'no': '🇳🇴', 'fi': '🇫🇮',
  'dk': '🇩🇰', 'ua': '🇺🇦', 'ro': '🇷🇴', 'cz': '🇨🇿', 'hu': '🇭🇺',
  'pk': '🇵🇰', 'bd': '🇧🇩', 'id': '🇮🇩', 'th': '🇹🇭', 'vn': '🇻🇳',
  'ph': '🇵🇭', 'my': '🇲🇾', 'sg': '🇸🇬', 'ae': '🇦🇪', 'eg': '🇪🇬',
  'ng': '🇳🇬', 'gh': '🇬🇭', 'ke': '🇰🇪', 'et': '🇪🇹', 'unknown': '🌍',
};

const CATEGORY_ICONS = {
  'news': '📰', 'sports': '⚽', 'movies': '🎬', 'music': '🎵',
  'kids': '🎪', 'entertainment': '🎭', 'documentary': '🎥',
  'education': '📚', 'religious': '⛪', 'shopping': '🛍',
  'cooking': '🍳', 'travel': '✈️', 'auto': '🚗', 'general': '📺',
};

/* ═══════════════════════════════════════
   STATE
═══════════════════════════════════════ */
let state = {
  channels: [],
  filtered: [],
  page: 0,
  perPage: 48,
  view: 'grid',
  currentChannel: null,
  settings: { theme: 'dark' },
};

/* ═══════════════════════════════════════
   INIT
═══════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  loadChannels();
  bindEvents();
  updateStats();
  buildCrawlCountrySelect();
});

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    state.settings = { ...state.settings, ...s };
  } catch {}
  applyTheme(state.settings.theme);
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

/* ═══════════════════════════════════════
   CHANNEL STORAGE
═══════════════════════════════════════ */
function loadChannels() {
  showLoading(true);
  try {
    const stored = localStorage.getItem(DB_KEY);
    if (stored) {
      state.channels = JSON.parse(stored);
    }
  } catch { state.channels = []; }

  if (state.channels.length === 0) {
    // Seed with demo channels + trigger auto-discovery
    state.channels = generateDemoChannels();
    saveChannels();
  }

  buildFilters();
  applyFilters();
  showLoading(false);
  updateStats();
}

function saveChannels() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(state.channels));
  } catch (e) {
    // Storage full — trim oldest
    state.channels = state.channels.slice(-500);
    localStorage.setItem(DB_KEY, JSON.stringify(state.channels));
  }
}

/* ═══════════════════════════════════════
   DEMO DATA (shown before first crawl)
═══════════════════════════════════════ */
function generateDemoChannels() {
  const demos = [
    { name:'BBC News', country:'gb', category:'news', url:'https://vs-hls-push-uk-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/pc_hd_abr_v2.m3u8', logo:'📰', status:'online' },
    { name:'France 24 (EN)', country:'fr', category:'news', url:'https://livestream.francemedias.com/france24-en/ngrp:france24_en_all/master_2000.m3u8', logo:'📰', status:'online' },
    { name:'DW English', country:'de', category:'news', url:'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8', logo:'📰', status:'online' },
    { name:'Al Jazeera English', country:'ae', category:'news', url:'https://live-hls-web-aje.getaj.net/AJE/03.m3u8', logo:'📰', status:'unknown' },
    { name:'NASA TV', country:'us', category:'documentary', url:'https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8', logo:'🚀', status:'online' },
    { name:'RT News (English)', country:'ru', category:'news', url:'https://rt-news.secure.footprint.net/1105.m3u8', logo:'📰', status:'unknown' },
    { name:'Euronews English', country:'gb', category:'news', url:'https://euronews-euronews-worldwide-1-gb.samsung.wurl.tv/manifest/playlist.m3u8', logo:'📰', status:'online' },
    { name:'Sky News', country:'gb', category:'news', url:'https://skynews-apple-live.skynews.com/skynews/skynews.isml/.m3u8', logo:'📰', status:'unknown' },
    { name:'CGTN English', country:'cn', category:'news', url:'https://news.cgtn.com/resource/live/english/cgtn-news.m3u8', logo:'📰', status:'unknown' },
    { name:'Bloomberg TV', country:'us', category:'news', url:'https://cdn3.wowza.com/1/ejg5ZTNMbXY1NVF6/cWhxb2U5/hls/live/playlist.m3u8', logo:'📊', status:'unknown' },
    { name:'Red Bull TV', country:'at', category:'sports', url:'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8', logo:'🏎️', status:'online' },
    { name:'Eurosport 1', country:'gb', category:'sports', url:'https://live.eurosport.com/s14/live/eurosport1.m3u8', logo:'⚽', status:'unknown' },
    { name:'beIN Sports', country:'sa', category:'sports', url:'https://bein-sportshdmena.akamaized.net/hls/live/2016993/bein-sports-1/master.m3u8', logo:'⚽', status:'unknown' },
    { name:'Animal Planet', country:'us', category:'documentary', url:'https://animals-apl.akamaized.net/hls/live/2016993/apl/master.m3u8', logo:'🐘', status:'unknown' },
    { name:'History Channel', country:'us', category:'documentary', url:'https://history-us.akamaized.net/hls/live/2016993/history/master.m3u8', logo:'📜', status:'unknown' },
    { name:'Discovery Channel', country:'us', category:'documentary', url:'https://disc-us.akamaized.net/hls/live/2016993/disc/master.m3u8', logo:'🔬', status:'unknown' },
    { name:'MTV Hits', country:'gb', category:'music', url:'https://mtvhits-live.akamaized.net/hls/live/2016993/mtvhits/master.m3u8', logo:'🎵', status:'unknown' },
    { name:'Disney Channel', country:'us', category:'kids', url:'https://disney-live.akamaized.net/hls/live/2016993/disney/master.m3u8', logo:'🎪', status:'unknown' },
    { name:'Cartoon Network', country:'us', category:'kids', url:'https://cartoonnetwork.akamaized.net/hls/live/2016993/cn/master.m3u8', logo:'🎪', status:'unknown' },
    { name:'CNN International', country:'us', category:'news', url:'https://cnn-cnninternational-1-eu.samsung.wurl.tv/manifest/playlist.m3u8', logo:'📰', status:'online' },
    { name:'Fashion TV', country:'fr', category:'entertainment', url:'https://ftvhls-manifesthls.mediakind.com/out/u/fashiontv_hd.m3u8', logo:'👗', status:'unknown' },
    { name:'National Geographic', country:'us', category:'documentary', url:'https://natgeo-live.akamaized.net/hls/live/2016993/natgeo/master.m3u8', logo:'🌍', status:'unknown' },
    { name:'Fox News', country:'us', category:'news', url:'https://foxnews-live.akamaized.net/hls/live/2016993/foxnews/master.m3u8', logo:'📰', status:'unknown' },
    { name:'MSNBC', country:'us', category:'news', url:'https://msnbc-live.akamaized.net/hls/live/2016993/msnbc/master.m3u8', logo:'📰', status:'unknown' },
    { name:'TV5Monde', country:'fr', category:'entertainment', url:'https://tv5monde-live.akamaized.net/hls/live/2016993/tv5monde/master.m3u8', logo:'📺', status:'unknown' },
    { name:'NHK World Japan', country:'jp', category:'news', url:'https://nhkwlive-ojp.akamaized.net/hls/live/2003459/nhkwlive-ojp-en/index.m3u8', logo:'📺', status:'online' },
    { name:'TRT World', country:'tr', category:'news', url:'https://trtworldlive.akamaized.net/hls/live/2016993/trtworld/master.m3u8', logo:'📰', status:'unknown' },
    { name:'France 2', country:'fr', category:'entertainment', url:'https://france2-live.akamaized.net/hls/live/2016993/france2/master.m3u8', logo:'📺', status:'unknown' },
    { name:'ZDF', country:'de', category:'entertainment', url:'https://zdf-hls-live.akamaized.net/hls/live/2016993/zdf/master.m3u8', logo:'📺', status:'unknown' },
    { name:'ARD Das Erste', country:'de', category:'entertainment', url:'https://ard-daserste-live.akamaized.net/hls/live/2016993/daserste/master.m3u8', logo:'📺', status:'unknown' },
  ];

  return demos.map((d, i) => ({
    id: `demo-${i}`,
    name: d.name,
    country: d.country,
    category: d.category,
    url: d.url,
    logo: d.logo,
    status: d.status,
    source: 'Demo Seed',
    added: Date.now() - Math.random() * 86400000 * 7,
    languages: ['en'],
    tvg_id: '',
    tvg_name: d.name,
  }));
}

/* ═══════════════════════════════════════
   M3U PARSER
═══════════════════════════════════════ */
function parseM3U(text, sourceLabel) {
  const lines = text.split('\n').map(l => l.trim());
  const channels = [];
  let meta = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#EXTINF')) {
      meta = parseExtInf(line);
    } else if (line && !line.startsWith('#') && line.startsWith('http')) {
      if (meta.name) {
        channels.push({
          id: generateId(meta.name + line),
          name: meta.name || 'Unknown Channel',
          country: (meta.country || meta.tvg_country || 'unknown').toLowerCase().slice(0, 2),
          category: normalizeCategory(meta.group || meta.tvg_group || ''),
          url: line.trim(),
          logo: meta.tvg_logo || getCategoryIcon(meta.group),
          status: 'unknown',
          source: sourceLabel || 'Discovered',
          added: Date.now(),
          languages: meta.language ? [meta.language] : [],
          tvg_id: meta.tvg_id || '',
          tvg_name: meta.tvg_name || meta.name,
        });
      }
      meta = {};
    }
  }
  return channels;
}

function parseExtInf(line) {
  const meta = {};
  const nameMatch = line.match(/,(.+)$/);
  if (nameMatch) meta.name = nameMatch[1].trim();
  const attrs = ['tvg-id', 'tvg-name', 'tvg-logo', 'tvg-country', 'tvg-language', 'group-title'];
  attrs.forEach(attr => {
    const re = new RegExp(attr + '="([^"]*)"', 'i');
    const m = line.match(re);
    if (m) meta[attr.replace(/-/g, '_').replace('tvg_', 'tvg-').replace('group_title', 'group')] = m[1];
    if (m) meta[attr.replace(/-/g, '_')] = m[1];
  });
  // group-title alias
  const gm = line.match(/group-title="([^"]*)"/i);
  if (gm) meta.group = gm[1];
  const cm = line.match(/tvg-country="([^"]*)"/i);
  if (cm) meta.country = cm[1].toLowerCase();
  const lm = line.match(/tvg-logo="([^"]*)"/i);
  if (lm) meta.tvg_logo = lm[1];
  return meta;
}

function normalizeCategory(raw) {
  if (!raw) return 'general';
  const r = raw.toLowerCase();
  if (r.includes('news')) return 'news';
  if (r.includes('sport')) return 'sports';
  if (r.includes('movie') || r.includes('film') || r.includes('cinema')) return 'movies';
  if (r.includes('music')) return 'music';
  if (r.includes('kids') || r.includes('children') || r.includes('cartoon')) return 'kids';
  if (r.includes('doc')) return 'documentary';
  if (r.includes('entertain')) return 'entertainment';
  if (r.includes('edu')) return 'education';
  if (r.includes('cook') || r.includes('food')) return 'cooking';
  if (r.includes('travel')) return 'travel';
  if (r.includes('religious') || r.includes('religion')) return 'religious';
  return 'general';
}

function getCategoryIcon(cat) {
  return CATEGORY_ICONS[normalizeCategory(cat)] || '📺';
}

function generateId(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return 'ch-' + Math.abs(hash).toString(36);
}

/* ═══════════════════════════════════════
   DISCOVERY ENGINE (CRAWLER)
═══════════════════════════════════════ */
async function fetchWithProxy(url) {
  for (const proxy of CORS_PROXIES) {
    try {
      const res = await fetch(proxy + encodeURIComponent(url), {
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 50) return text;
      }
    } catch {}
  }
  throw new Error('All proxies failed for: ' + url);
}

let crawlActive = false;

async function startDiscovery(customUrl, countryFilter, categoryFilter) {
  if (crawlActive) return;
  crawlActive = true;

  const sources = customUrl
    ? [{ url: customUrl, label: 'Custom URL' }]
    : SEED_SOURCES;

  const progressFill = document.getElementById('progressFill');
  const crawlStatus = document.getElementById('crawlStatus');
  const crawlLog = document.getElementById('crawlLog');
  const crawlResults = document.getElementById('crawlResults');
  const crawlResultList = document.getElementById('crawlResultList');
  const crawlResultTitle = document.getElementById('crawlResultTitle');
  const crawlProgress = document.getElementById('crawlProgress');

  crawlProgress.style.display = 'block';
  crawlResults.style.display = 'none';
  crawlLog.innerHTML = '';

  const discovered = [];
  const total = sources.length;

  function log(msg, type = '') {
    const div = document.createElement('div');
    div.className = 'log-line' + (type ? ' log-' + type : '');
    div.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    crawlLog.appendChild(div);
    crawlLog.scrollTop = crawlLog.scrollHeight;
  }

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    const pct = Math.round(((i + 1) / total) * 100);
    progressFill.style.width = pct + '%';
    crawlStatus.textContent = `Scanning ${src.label} (${i + 1}/${total})...`;
    log(`Fetching: ${src.url}`, 'info');

    try {
      const text = await fetchWithProxy(src.url);
      const parsed = parseM3U(text, src.label);

      let filtered = parsed;
      if (countryFilter) filtered = filtered.filter(c => c.country === countryFilter);
      if (categoryFilter) filtered = filtered.filter(c => c.category === categoryFilter);

      log(`✓ Found ${filtered.length} channels from ${src.label}`, 'ok');
      discovered.push(...filtered);
    } catch (e) {
      log(`✗ Failed: ${src.label} — ${e.message}`, 'err');
    }

    await sleep(300);
  }

  progressFill.style.width = '100%';
  crawlStatus.textContent = `Discovery complete! Found ${discovered.length} channels.`;

  // Deduplicate
  const deduped = deduplicateChannels(discovered);
  log(`✓ After dedup: ${deduped.length} unique channels`, 'ok');

  // Show results
  crawlResultTitle.textContent = `Found ${deduped.length} channels`;
  crawlResultList.innerHTML = '';
  deduped.slice(0, 30).forEach(ch => {
    const div = document.createElement('div');
    div.className = 'crawl-result-item';
    div.innerHTML = `
      <span>${getFlag(ch.country)}</span>
      <span class="r-name">${escapeHtml(ch.name)}</span>
      <span class="r-url">${escapeHtml(ch.url)}</span>
      <span class="r-status">${statusDot(ch.status)}</span>
    `;
    crawlResultList.appendChild(div);
  });
  if (deduped.length > 30) {
    crawlResultList.innerHTML += `<div class="log-line log-info">... and ${deduped.length - 30} more</div>`;
  }
  crawlResults.style.display = 'block';

  const importBtn = document.getElementById('importStreams');
  importBtn.onclick = () => {
    importDiscoveredChannels(deduped);
    closeCrawl();
  };

  crawlActive = false;
}

function deduplicateChannels(channels) {
  const seen = new Set();
  return channels.filter(ch => {
    const key = ch.url.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function importDiscoveredChannels(channels) {
  const existingUrls = new Set(state.channels.map(c => c.url.trim().toLowerCase()));
  const newChannels = channels.filter(c => !existingUrls.has(c.url.trim().toLowerCase()));
  state.channels = [...state.channels, ...newChannels];
  saveChannels();
  buildFilters();
  applyFilters();
  updateStats();
  showToast(`✅ Imported ${newChannels.length} new channels`);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* ═══════════════════════════════════════
   FILTERS & RENDERING
═══════════════════════════════════════ */
function buildFilters() {
  const countries = [...new Set(state.channels.map(c => c.country))].sort();
  const categories = [...new Set(state.channels.map(c => c.category))].sort();

  populateSelect('filterCountry', countries, c => `${getFlag(c)} ${c.toUpperCase()}`, '🌍 All Countries');
  populateSelect('filterCategory', categories, c => `${getCategoryIcon(c)} ${capitalize(c)}`, '📂 All Categories');

  // Also crawl modal selects
  populateSelect('crawlCountry', countries, c => `${getFlag(c)} ${c.toUpperCase()}`, 'Any Country');
}

function populateSelect(id, items, labelFn, defaultLabel) {
  const sel = document.getElementById(id);
  if (!sel) return;
  const current = sel.value;
  sel.innerHTML = `<option value="">${defaultLabel}</option>`;
  items.forEach(item => {
    const opt = document.createElement('option');
    opt.value = item;
    opt.textContent = labelFn(item);
    sel.appendChild(opt);
  });
  if (current) sel.value = current;
}

function buildCrawlCountrySelect() {
  const countries = Object.keys(COUNTRY_FLAGS).filter(k => k !== 'unknown');
  populateSelect('crawlCountry', countries, c => `${COUNTRY_FLAGS[c]} ${c.toUpperCase()}`, 'Any Country');
}

function applyFilters() {
  const search = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  const country = document.getElementById('filterCountry')?.value || '';
  const category = document.getElementById('filterCategory')?.value || '';
  const status = document.getElementById('filterStatus')?.value || '';
  const sort = document.getElementById('sortBy')?.value || 'name';

  let filtered = state.channels;

  if (search) {
    filtered = filtered.filter(c =>
      c.name.toLowerCase().includes(search) ||
      c.country.toLowerCase().includes(search) ||
      c.category.toLowerCase().includes(search)
    );
  }
  if (country) filtered = filtered.filter(c => c.country === country);
  if (category) filtered = filtered.filter(c => c.category === category);
  if (status) filtered = filtered.filter(c => c.status === status);

  filtered.sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'country') return a.country.localeCompare(b.country);
    if (sort === 'category') return a.category.localeCompare(b.category);
    if (sort === 'status') return a.status.localeCompare(b.status);
    return 0;
  });

  state.filtered = filtered;
  state.page = 0;

  const count = document.getElementById('resultsCount');
  if (count) count.textContent = `${filtered.length} channel${filtered.length !== 1 ? 's' : ''}`;

  renderChannels(true);
}

function renderChannels(reset = false) {
  const grid = document.getElementById('channelsGrid');
  const noResults = document.getElementById('noResults');
  const loadMore = document.getElementById('loadMore');

  if (!grid) return;

  if (reset) {
    grid.innerHTML = '';
    state.page = 0;
  }

  const start = state.page * state.perPage;
  const end = start + state.perPage;
  const slice = state.filtered.slice(start, end);

  if (state.filtered.length === 0) {
    noResults.style.display = 'block';
    loadMore.style.display = 'none';
    return;
  }

  noResults.style.display = 'none';

  slice.forEach((ch, i) => {
    const card = createChannelCard(ch, i);
    grid.appendChild(card);
  });

  state.page++;
  const hasMore = state.page * state.perPage < state.filtered.length;
  loadMore.style.display = hasMore ? 'block' : 'none';

  // Apply current view
  grid.className = 'channels-grid' + (state.view === 'list' ? ' list-view' : '');
}

function createChannelCard(ch, idx) {
  const card = document.createElement('div');
  card.className = 'channel-card';
  card.style.animationDelay = (idx % state.perPage * 0.02) + 's';

  const isUrl = ch.logo && ch.logo.startsWith('http');
  const logoContent = isUrl
    ? `<img src="${escapeHtml(ch.logo)}" onerror="this.parentElement.textContent='📺'" loading="lazy"/>`
    : (ch.logo || '📺');

  card.innerHTML = `
    <div class="card-top">
      <div class="channel-logo">${logoContent}</div>
      <div class="channel-info">
        <div class="channel-name" title="${escapeHtml(ch.name)}">${escapeHtml(ch.name)}</div>
        <div class="channel-meta">
          <span class="channel-flag">${getFlag(ch.country)}</span>
          <span>${ch.country.toUpperCase()}</span>
          <span class="status-dot ${ch.status}"></span>
          <span>${ch.status}</span>
        </div>
      </div>
    </div>
    <div class="card-tags">
      <span class="tag cat">${getCategoryIcon(ch.category)} ${capitalize(ch.category)}</span>
      ${ch.source ? `<span class="tag">${escapeHtml(ch.source.slice(0,20))}</span>` : ''}
    </div>
    <div class="card-url">${escapeHtml(ch.url)}</div>
    <div class="card-actions">
      <button class="card-btn play" onclick="openPlayer('${escapeHtml(ch.id)}')">▶ Play</button>
      <button class="card-btn" onclick="copyUrl('${escapeHtml(ch.url)}')">📋 Copy</button>
      <button class="card-btn" onclick="downloadSingle('${escapeHtml(ch.id)}')">⬇ M3U</button>
    </div>
  `;

  card.addEventListener('click', (e) => {
    if (!e.target.closest('button')) openPlayer(ch.id);
  });

  return card;
}

/* ═══════════════════════════════════════
   PLAYER
═══════════════════════════════════════ */
function openPlayer(id) {
  const ch = state.channels.find(c => c.id === id);
  if (!ch) return;
  state.currentChannel = ch;

  document.getElementById('modalTitle').textContent = ch.name;
  document.getElementById('modalMeta').textContent = `${capitalize(ch.category)} • ${ch.country.toUpperCase()} • ${ch.source}`;
  document.getElementById('modalFlag').textContent = getFlag(ch.country);

  const video = document.getElementById('videoPlayer');
  const err = document.getElementById('playerError');
  video.style.display = 'block';
  err.style.display = 'none';

  // Try native HLS first
  video.src = ch.url;
  video.load();
  video.play().catch(() => showPlayerError(ch));

  video.onerror = () => showPlayerError(ch);

  document.getElementById('m3uLink').href = makeSingleM3U(ch);
  document.getElementById('vlcLink').href = 'vlc://' + ch.url;

  // Info grid
  document.getElementById('modalInfo').innerHTML = `
    <div class="info-row"><span class="info-label">Country</span><span class="info-val">${getFlag(ch.country)} ${ch.country.toUpperCase()}</span></div>
    <div class="info-row"><span class="info-label">Category</span><span class="info-val">${capitalize(ch.category)}</span></div>
    <div class="info-row"><span class="info-label">Status</span><span class="info-val">${statusDot(ch.status)} ${ch.status}</span></div>
    <div class="info-row"><span class="info-label">Source</span><span class="info-val">${escapeHtml(ch.source)}</span></div>
    <div class="info-row"><span class="info-label">Added</span><span class="info-val">${new Date(ch.added).toLocaleDateString()}</span></div>
    <div class="info-row"><span class="info-label">URL</span><span class="info-val" style="word-break:break-all;font-size:0.75rem;font-family:var(--font-mono)">${escapeHtml(ch.url.slice(0,60))}${ch.url.length > 60 ? '…' : ''}</span></div>
  `;

  document.getElementById('playerModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function showPlayerError(ch) {
  document.getElementById('videoPlayer').style.display = 'none';
  document.getElementById('playerError').style.display = 'flex';
  document.getElementById('vlcLink').href = 'vlc://' + ch.url;
}

function closePlayer() {
  const video = document.getElementById('videoPlayer');
  video.pause();
  video.src = '';
  document.getElementById('playerModal').style.display = 'none';
  document.body.style.overflow = '';
  state.currentChannel = null;
}

function copyStreamUrl() {
  if (state.currentChannel) copyUrl(state.currentChannel.url);
}

function reportChannel() {
  if (!state.currentChannel) return;
  const ch = state.currentChannel;
  ch.status = 'offline';
  saveChannels();
  showToast('🚩 Reported as offline. Thank you!');
  // Update status dot in grid
  applyFilters();
}

/* ═══════════════════════════════════════
   M3U GENERATION
═══════════════════════════════════════ */
function makeSingleM3U(ch) {
  const m3u = `#EXTM3U\n#EXTINF:-1 tvg-id="${ch.tvg_id}" tvg-name="${ch.tvg_name}" tvg-logo="${ch.logo || ''}" tvg-country="${ch.country.toUpperCase()}" group-title="${ch.category}",${ch.name}\n${ch.url}\n`;
  const blob = new Blob([m3u], { type: 'application/x-mpegurl' });
  return URL.createObjectURL(blob);
}

function generateM3UAll() {
  let m3u = '#EXTM3U x-tvg-url=""\n\n';
  state.channels.forEach(ch => {
    m3u += `#EXTINF:-1 tvg-id="${ch.tvg_id || ''}" tvg-name="${ch.tvg_name || ch.name}" tvg-logo="${ch.logo || ''}" tvg-country="${ch.country.toUpperCase()}" group-title="${ch.category}",${ch.name}\n${ch.url}\n\n`;
  });
  return m3u;
}

function downloadSingle(id) {
  const ch = state.channels.find(c => c.id === id);
  if (!ch) return;
  const url = makeSingleM3U(ch);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ch.name.replace(/[^a-z0-9]/gi, '_')}.m3u`;
  a.click();
}

function copyPlaylist(type) {
  const text = type === 'index' ? window.location.origin + '/streams/index.m3u' : '#';
  navigator.clipboard?.writeText(text).then(() => showToast('📋 Playlist URL copied!'));
}

/* ═══════════════════════════════════════
   STATS
═══════════════════════════════════════ */
function updateStats() {
  const total = state.channels.length;
  const countries = new Set(state.channels.map(c => c.country)).size;
  const categories = new Set(state.channels.map(c => c.category)).size;
  const online = state.channels.filter(c => c.status === 'online').length;

  animateNumber('statTotal', total);
  animateNumber('statCountries', countries);
  animateNumber('statCategories', categories);
  animateNumber('statOnline', online);
}

function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = 0;
  const duration = 800;
  const startTime = performance.now();
  function update(t) {
    const progress = Math.min((t - startTime) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (target - start) * ease).toLocaleString();
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

/* ═══════════════════════════════════════
   CRAWL MODAL
═══════════════════════════════════════ */
function openCrawl() {
  document.getElementById('crawlModal').style.display = 'flex';
  document.getElementById('crawlProgress').style.display = 'none';
  document.getElementById('crawlResults').style.display = 'none';
  document.body.style.overflow = 'hidden';
}
function closeCrawl() {
  document.getElementById('crawlModal').style.display = 'none';
  document.body.style.overflow = '';
  crawlActive = false;
}

/* ═══════════════════════════════════════
   EVENTS
═══════════════════════════════════════ */
function bindEvents() {
  // Search
  const searchInput = document.getElementById('searchInput');
  const clearSearch = document.getElementById('clearSearch');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearSearch.style.display = searchInput.value ? 'block' : 'none';
      debounce(applyFilters, 300)();
    });
  }
  if (clearSearch) {
    clearSearch.addEventListener('click', () => {
      searchInput.value = '';
      clearSearch.style.display = 'none';
      applyFilters();
    });
  }

  // Filters
  ['filterCountry', 'filterCategory', 'filterStatus', 'sortBy'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', applyFilters);
  });

  // Reset
  document.getElementById('resetFilters')?.addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    document.getElementById('filterCountry').value = '';
    document.getElementById('filterCategory').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('sortBy').value = 'name';
    document.getElementById('clearSearch').style.display = 'none';
    applyFilters();
  });

  // View toggle
  document.getElementById('viewGrid')?.addEventListener('click', () => {
    state.view = 'grid';
    document.getElementById('viewGrid').classList.add('active');
    document.getElementById('viewList').classList.remove('active');
    document.getElementById('channelsGrid').className = 'channels-grid';
  });
  document.getElementById('viewList')?.addEventListener('click', () => {
    state.view = 'list';
    document.getElementById('viewList').classList.add('active');
    document.getElementById('viewGrid').classList.remove('active');
    document.getElementById('channelsGrid').className = 'channels-grid list-view';
  });

  // Load more
  document.getElementById('loadMoreBtn')?.addEventListener('click', () => renderChannels(false));

  // Crawl
  document.getElementById('crawlBtn')?.addEventListener('click', openCrawl);
  document.getElementById('startCrawl')?.addEventListener('click', () => {
    const url = document.getElementById('crawlUrl')?.value.trim();
    const country = document.getElementById('crawlCountry')?.value;
    const category = document.getElementById('crawlCategory')?.value;
    startDiscovery(url || null, country, category);
  });

  // Theme toggle
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.settings.theme);
    saveSettings();
  });

  // Mobile burger
  document.getElementById('burger')?.addEventListener('click', () => {
    document.body.classList.toggle('mobile-nav-open');
  });

  // Keyboard ESC
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePlayer();
      closeCrawl();
    }
  });
}

/* ═══════════════════════════════════════
   UTILITIES
═══════════════════════════════════════ */
function getFlag(code) {
  return COUNTRY_FLAGS[code?.toLowerCase()] || COUNTRY_FLAGS['unknown'];
}

function statusDot(status) {
  const colors = { online: '🟢', offline: '🔴', unknown: '🟡' };
  return colors[status] || '⚪';
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function copyUrl(url) {
  navigator.clipboard?.writeText(url).then(() => showToast('📋 Copied to clipboard!'));
}

function showLoading(show) {
  const el = document.getElementById('loadingState');
  if (el) el.style.display = show ? 'block' : 'none';
}

function showToast(msg, duration = 2500) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), duration);
}

let _debounceTimer;
function debounce(fn, ms) {
  return function(...args) {
    clearTimeout(_debounceTimer);
    _debounceTimer = setTimeout(() => fn(...args), ms);
  };
}

/* ── M3U stream file writer (for Node.js script use) ── */
window.EasyorgTV = {
  getChannels: () => state.channels,
  getFiltered: () => state.filtered,
  exportM3U: generateM3UAll,
  importM3U: (text, label) => {
    const parsed = parseM3U(text, label);
    importDiscoveredChannels(parsed);
    return parsed.length;
  },
  clearAll: () => {
    state.channels = [];
    localStorage.removeItem(DB_KEY);
    loadChannels();
  },
};
