#!/usr/bin/env node
/**
 * Easyorgtv — Channel Data Formatter
 * Normalizes and sorts M3U playlist data
 * Usage: node scripts/format.js [options]
 * Options:
 *   --input <file>    Input M3U (default: streams/index.m3u)
 *   --output <file>   Output M3U (default: overwrites input)
 *   --sort name|country|category
 *   --dedup           Remove duplicate URLs
 */

const fs = require('fs');

const args = parseArgs(process.argv.slice(2));
const INPUT = args.input || 'streams/index.m3u';
const OUTPUT = args.output || INPUT;
const SORT_BY = args.sort || 'name';
const DEDUP = !!args.dedup;

function parseArgs(argv) {
  const r = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      r[k] = argv[i+1] && !argv[i+1].startsWith('--') ? argv[++i] : true;
    }
  }
  return r;
}

function normalizeCategory(raw) {
  const r = (raw||'').toLowerCase();
  if (r.includes('news')) return 'News';
  if (r.includes('sport')) return 'Sports';
  if (r.includes('movie') || r.includes('film')) return 'Movies';
  if (r.includes('music')) return 'Music';
  if (r.includes('kids') || r.includes('child') || r.includes('cartoon')) return 'Kids';
  if (r.includes('doc')) return 'Documentary';
  if (r.includes('entertain')) return 'Entertainment';
  if (r.includes('edu')) return 'Education';
  return 'General';
}

function main() {
  console.log('\n📡 Easyorgtv — Formatter');
  console.log('='.repeat(30));

  if (!fs.existsSync(INPUT)) {
    console.error(`✗ Input not found: ${INPUT}`);
    process.exit(1);
  }

  const text = fs.readFileSync(INPUT, 'utf8');
  const lines = text.split('\n');
  const entries = [];
  let meta = null;

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('#EXTINF')) {
      meta = t;
    } else if (t && !t.startsWith('#') && t.startsWith('http') && meta) {
      const name = (meta.match(/,(.+)$/) || [])[1] || 'Unknown';
      const country = (meta.match(/tvg-country="([^"]*)"/i) || [])[1] || 'unknown';
      const group = (meta.match(/group-title="([^"]*)"/i) || [])[1] || 'General';
      const normCat = normalizeCategory(group);
      // Normalize group-title in meta
      const normMeta = meta.replace(/group-title="[^"]*"/i, `group-title="${normCat}"`);
      entries.push({ meta: normMeta, url: t, name: name.trim(), country: country.toUpperCase(), category: normCat });
      meta = null;
    }
  }

  console.log(`Loaded: ${entries.length} entries`);

  // Dedup
  let result = entries;
  if (DEDUP) {
    const seen = new Set();
    result = entries.filter(e => {
      const k = e.url.toLowerCase().trim();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    console.log(`Deduped: ${entries.length - result.length} removed → ${result.length} remain`);
  }

  // Sort
  result.sort((a, b) => {
    if (SORT_BY === 'country') return a.country.localeCompare(b.country) || a.name.localeCompare(b.name);
    if (SORT_BY === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
  console.log(`Sorted by: ${SORT_BY}`);

  let m3u = '#EXTM3U x-tvg-url=""\n\n';
  result.forEach(e => { m3u += `${e.meta}\n${e.url}\n\n`; });

  fs.writeFileSync(OUTPUT, m3u, 'utf8');
  console.log(`✓ Written: ${OUTPUT} (${result.length} channels)`);
  console.log('');
}

main();
