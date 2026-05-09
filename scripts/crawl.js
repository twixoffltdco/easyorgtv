#!/usr/bin/env node
/**
 * Easyorgtv — Stream Discovery Crawler
 * Usage: node scripts/crawl.js [options]
 * Options:
 *   --source <url>     Custom M3U source URL
 *   --country <code>   Filter by country ISO code
 *   --category <name>  Filter by category
 *   --output <dir>     Output directory (default: streams/)
 *   --timeout <ms>     Request timeout (default: 10000)
 *   --verbose          Verbose logging
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const args = parseArgs(process.argv.slice(2));

const SEED_SOURCES = [
  { url: 'https://iptv-org.github.io/iptv/index.m3u',        label: 'IPTV-Org Index' },
  { url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8', label: 'Free-TV' },
  { url: 'https://raw.githubusercontent.com/jnk22/kodinerds-iptv/master/iptv/clean/kodi.m3u', label: 'KodiNerds' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/us.m3u', label: 'US Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/gb.m3u', label: 'GB Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/de.m3u', label: 'DE Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/ru.m3u', label: 'RU Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/fr.m3u', label: 'FR Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/es.m3u', label: 'ES Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/it.m3u', label: 'IT Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/tr.m3u', label: 'TR Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/in.m3u', label: 'IN Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u', label: 'BR Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/jp.m3u', label: 'JP Streams' },
  { url: 'https://raw.githubusercontent.com/iptv-org/iptv/master/streams/cn.m3u', label: 'CN Streams' },
];

const sources = args.source
  ? [{ url: args.source, label: 'Custom Source' }]
  : SEED_SOURCES;

const OUTPUT_DIR = args.output || 'streams';
const TIMEOUT = parseInt(args.timeout) || 10000;
const VERBOSE = !!args.verbose;

function log(msg, type = 'info') {
  const symbols = { info: '→', ok: '✓', err: '✗', warn: '⚠' };
  console.log(`${symbols[type] || '·'} ${msg}`);
}

function fetchUrl(targetUrl, timeout = TIMEOUT) {
  return new Promise((resolve, reject) => {
    const parsed = url.parse(targetUrl);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.get(targetUrl, { timeout }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchUrl(res.headers.location, timeout).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

function parseM3U(text, sourceLabel) {
  const lines = text.split('\n').map(l => l.trim());
  const channels = [];
  let meta = {};
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('#EXTINF')) {
      meta = parseExtInf(line);
    } else if (line && !line.startsWith('#') && (line.startsWith('http://') || line.startsWith('https://'))) {
      if (meta.name) {
        channels.push({
          name: meta.name,
          country: (meta.country || 'unknown').toLowerCase().slice(0, 2),
          category: normalizeCategory(meta.group || ''),
          url: line.trim(),
          logo: meta.tvg_logo || '',
          status: 'unknown',
          source: sourceLabel,
          tvg_id: meta.tvg_id || '',
          tvg_name: meta.tvg_name || meta.name,
          language: meta.language || '',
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
  const gm = line.match(/group-title="([^"]*)"/i);
  if (gm) meta.group = gm[1];
  const cm = line.match(/tvg-country="([^"]*)"/i);
  if (cm) meta.country = cm[1];
  const lm = line.match(/tvg-logo="([^"]*)"/i);
  if (lm) meta.tvg_logo = lm[1];
  const im = line.match(/tvg-id="([^"]*)"/i);
  if (im) meta.tvg_id = im[1];
  const nm = line.match(/tvg-name="([^"]*)"/i);
  if (nm) meta.tvg_name = nm[1];
  const lang = line.match(/tvg-language="([^"]*)"/i);
  if (lang) meta.language = lang[1];
  return meta;
}

function normalizeCategory(raw) {
  if (!raw) return 'general';
  const r = raw.toLowerCase();
  if (r.includes('news')) return 'news';
  if (r.includes('sport')) return 'sports';
  if (r.includes('movie') || r.includes('film')) return 'movies';
  if (r.includes('music')) return 'music';
  if (r.includes('kids') || r.includes('child') || r.includes('cartoon')) return 'kids';
  if (r.includes('doc')) return 'documentary';
  if (r.includes('entertain')) return 'entertainment';
  if (r.includes('edu')) return 'education';
  if (r.includes('cook') || r.includes('food')) return 'cooking';
  if (r.includes('travel')) return 'travel';
  if (r.includes('religious')) return 'religious';
  return 'general';
}

function dedup(channels) {
  const seen = new Set();
  return channels.filter(c => {
    const key = c.url.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function generateM3U(channels) {
  let m3u = '#EXTM3U x-tvg-url=""\n\n';
  channels.forEach(c => {
    m3u += `#EXTINF:-1 tvg-id="${c.tvg_id}" tvg-name="${c.tvg_name}" tvg-logo="${c.logo}" tvg-country="${c.country.toUpperCase()}" tvg-language="${c.language}" group-title="${c.category}",${c.name}\n${c.url}\n\n`;
  });
  return m3u;
}

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      result[key] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    }
  }
  return result;
}

async function main() {
  console.log('\n📡 Easyorgtv — Stream Discovery Crawler');
  console.log('='.repeat(44));
  console.log(`Sources: ${sources.length} | Output: ${OUTPUT_DIR}/\n`);

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  let all = [];
  let totalFetched = 0;
  let totalFailed = 0;

  for (const src of sources) {
    process.stdout.write(`→ Fetching ${src.label}... `);
    try {
      const text = await fetchUrl(src.url);
      const channels = parseM3U(text, src.label);
      let filtered = channels;
      if (args.country) filtered = filtered.filter(c => c.country === args.country.toLowerCase());
      if (args.category) filtered = filtered.filter(c => c.category === args.category.toLowerCase());
      all.push(...filtered);
      console.log(`✓ ${filtered.length} channels`);
      totalFetched++;
    } catch (e) {
      console.log(`✗ ${e.message}`);
      totalFailed++;
    }
  }

  const deduped = dedup(all);
  console.log(`\n✓ Total: ${all.length} | Unique: ${deduped.length} | Sources OK: ${totalFetched} | Failed: ${totalFailed}`);

  // Sort by name
  deduped.sort((a, b) => a.name.localeCompare(b.name));

  // Write master index
  const indexPath = path.join(OUTPUT_DIR, 'index.m3u');
  fs.writeFileSync(indexPath, generateM3U(deduped), 'utf8');
  log(`Written: ${indexPath} (${deduped.length} channels)`, 'ok');

  // Write per-country
  const countries = [...new Set(deduped.map(c => c.country))];
  for (const country of countries) {
    const chs = deduped.filter(c => c.country === country);
    const filePath = path.join(OUTPUT_DIR, `${country}.m3u`);
    fs.writeFileSync(filePath, generateM3U(chs), 'utf8');
    if (VERBOSE) log(`Written: ${filePath} (${chs.length} channels)`, 'ok');
  }
  log(`Per-country playlists: ${countries.length} files`, 'ok');

  // Write per-category
  const catDir = path.join(OUTPUT_DIR, 'categories');
  if (!fs.existsSync(catDir)) fs.mkdirSync(catDir);
  const categories = [...new Set(deduped.map(c => c.category))];
  for (const cat of categories) {
    const chs = deduped.filter(c => c.category === cat);
    const filePath = path.join(catDir, `${cat}.m3u`);
    fs.writeFileSync(filePath, generateM3U(chs), 'utf8');
    if (VERBOSE) log(`Written: ${filePath} (${chs.length} channels)`, 'ok');
  }
  log(`Per-category playlists: ${categories.length} files`, 'ok');

  console.log('\n✅ Discovery complete!\n');
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
