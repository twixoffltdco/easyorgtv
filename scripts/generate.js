#!/usr/bin/env node
/**
 * Easyorgtv — Playlist Generator
 * Splits master M3U into per-country and per-category playlists
 * Usage: node scripts/generate.js [options]
 * Options:
 *   --input <file>    Source file (default: streams/index.m3u)
 *   --output <dir>    Output directory (default: streams/)
 */

const fs = require('fs');
const path = require('path');

const args = parseArgs(process.argv.slice(2));
const INPUT = args.input || 'streams/index.m3u';
const OUTPUT_DIR = args.output || 'streams';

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

function main() {
  console.log('\n📡 Easyorgtv — Playlist Generator');
  console.log('='.repeat(36));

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
      const country = (meta.match(/tvg-country="([^"]*)"/i) || [])[1] || 'unknown';
      const group = (meta.match(/group-title="([^"]*)"/i) || [])[1] || 'general';
      entries.push({ meta, url: t, country: country.toLowerCase(), category: group.toLowerCase() });
      meta = null;
    }
  }

  console.log(`Loaded ${entries.length} channels from ${INPUT}`);
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // Per-country
  const countries = [...new Set(entries.map(e => e.country))];
  let countryFiles = 0;
  for (const country of countries) {
    const chs = entries.filter(e => e.country === country);
    const out = path.join(OUTPUT_DIR, `${country}.m3u`);
    let m3u = `#EXTM3U\n\n`;
    chs.forEach(e => { m3u += `${e.meta}\n${e.url}\n\n`; });
    fs.writeFileSync(out, m3u, 'utf8');
    countryFiles++;
  }
  console.log(`✓ Per-country: ${countryFiles} files`);

  // Per-category
  const catDir = path.join(OUTPUT_DIR, 'categories');
  if (!fs.existsSync(catDir)) fs.mkdirSync(catDir);
  const categories = [...new Set(entries.map(e => e.category))];
  let catFiles = 0;
  for (const cat of categories) {
    const chs = entries.filter(e => e.category === cat);
    const out = path.join(catDir, `${cat}.m3u`);
    let m3u = `#EXTM3U\n\n`;
    chs.forEach(e => { m3u += `${e.meta}\n${e.url}\n\n`; });
    fs.writeFileSync(out, m3u, 'utf8');
    catFiles++;
  }
  console.log(`✓ Per-category: ${catFiles} files`);
  console.log(`\n✅ Done! Generated ${countryFiles + catFiles} playlist files.\n`);
}

main();
