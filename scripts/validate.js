#!/usr/bin/env node
/**
 * Easyorgtv — Stream URL Validator
 * Checks stream URLs for availability (HTTP HEAD request)
 * Usage: node scripts/validate.js [options]
 * Options:
 *   --input <file>      Input M3U file (default: streams/index.m3u)
 *   --output <file>     Output file (default: overwrites input)
 *   --timeout <ms>      Per-stream timeout (default: 5000)
 *   --concurrency <n>   Parallel checks (default: 10)
 *   --remove-dead       Remove offline streams from output
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const url = require('url');

const args = parseArgs(process.argv.slice(2));
const INPUT = args.input || 'streams/index.m3u';
const OUTPUT = args.output || INPUT;
const TIMEOUT = parseInt(args.timeout) || 5000;
const CONCURRENCY = parseInt(args.concurrency) || 10;
const REMOVE_DEAD = !!args['remove-dead'];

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

function checkStream(streamUrl, timeout = TIMEOUT) {
  return new Promise((resolve) => {
    const parsed = url.parse(streamUrl);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request(streamUrl, { method: 'HEAD', timeout }, (res) => {
      resolve(res.statusCode < 400 ? 'online' : 'offline');
    });
    req.on('error', () => resolve('offline'));
    req.on('timeout', () => { req.destroy(); resolve('offline'); });
    req.end();
  });
}

async function runPool(tasks, concurrency) {
  const results = [];
  let i = 0;
  async function worker() {
    while (i < tasks.length) {
      const idx = i++;
      results[idx] = await tasks[idx]();
    }
  }
  const workers = Array.from({ length: concurrency }, worker);
  await Promise.all(workers);
  return results;
}

function parseM3UBlocks(text) {
  const blocks = [];
  const lines = text.split('\n');
  let currentMeta = [];
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('#EXTINF')) {
      currentMeta = [t];
    } else if (t && !t.startsWith('#') && (t.startsWith('http://') || t.startsWith('https://'))) {
      blocks.push({ meta: [...currentMeta], url: t });
      currentMeta = [];
    } else if (t.startsWith('#') && currentMeta.length > 0) {
      currentMeta.push(t);
    }
  }
  return blocks;
}

async function main() {
  console.log('\n📡 Easyorgtv — Stream Validator');
  console.log('='.repeat(36));

  if (!fs.existsSync(INPUT)) {
    console.error(`✗ Input file not found: ${INPUT}`);
    process.exit(1);
  }

  const text = fs.readFileSync(INPUT, 'utf8');
  const header = text.split('\n').find(l => l.startsWith('#EXTM3U')) || '#EXTM3U';
  const blocks = parseM3UBlocks(text);
  console.log(`Checking ${blocks.length} streams with concurrency=${CONCURRENCY} timeout=${TIMEOUT}ms\n`);

  let online = 0, offline = 0, checked = 0;

  const tasks = blocks.map((block, i) => async () => {
    const status = await checkStream(block.url);
    checked++;
    if (status === 'online') online++;
    else offline++;
    const pct = Math.round((checked / blocks.length) * 100);
    process.stdout.write(`\r  Progress: ${checked}/${blocks.length} (${pct}%) — 🟢 ${online} online  🔴 ${offline} offline  `);
    return { ...block, status };
  });

  const results = await runPool(tasks, CONCURRENCY);
  console.log('\n');

  const toWrite = REMOVE_DEAD ? results.filter(r => r.status === 'online') : results;
  let m3u = header + '\n\n';
  toWrite.forEach(r => {
    m3u += r.meta.join('\n') + '\n' + r.url + '\n\n';
  });

  fs.writeFileSync(OUTPUT, m3u, 'utf8');
  console.log(`✓ Results: ${online} online, ${offline} offline out of ${blocks.length} total`);
  console.log(`✓ Written: ${OUTPUT}${REMOVE_DEAD ? ` (removed ${offline} dead streams)` : ''}`);
  console.log('');
}

main().catch(e => { console.error('Fatal:', e); process.exit(1); });
