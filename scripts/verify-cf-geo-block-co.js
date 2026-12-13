#!/usr/bin/env node
/**
 * RuinExpose — Cloudflare CO geo-block pre/post checks.
 *
 * This script does NOT create or enable WAF rules.
 * From a non-CO egress it only proves the public site still answers.
 * CO allow/block and the admin allowlisted IPs must be verified manually
 * (see docs/CLOUDFLARE_GEO_BLOCK_CO_RUNBOOK.md).
 */

'use strict';

const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com/';
const API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const ALLOW_IPS = ['186.82.87.128', '191.156.253.253', '191.156.15.146', '191.156.39.16'];

async function fetchHeaders(url) {
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'manual',
    headers: { 'User-Agent': 'RuinExpose-GeoBlockVerify/1.0' },
  });
  const headers = {};
  res.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  return { status: res.status, headers };
}

async function fetchTrace(hostUrl) {
  const base = hostUrl.replace(/\/$/, '');
  const res = await fetch(base + '/cdn-cgi/trace', {
    headers: { 'User-Agent': 'RuinExpose-GeoBlockVerify/1.0' },
  });
  const text = await res.text();
  const map = {};
  for (const line of text.split('\n')) {
    const i = line.indexOf('=');
    if (i > 0) map[line.slice(0, i)] = line.slice(i + 1);
  }
  return map;
}

function row(ok, label, detail) {
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`[${mark}] ${label}${detail ? ' — ' + detail : ''}`);
  return ok;
}

async function main() {
  console.log('RuinExpose Cloudflare CO geo-block verifier');
  console.log('Mode: observe-only (no WAF mutations)');
  console.log('Authorized IPs (manual tests required):', ALLOW_IPS.join(', '));
  console.log('');

  let failed = 0;

  const site = await fetchHeaders(SITE);
  if (
    !row(
      site.status === 200 || site.status === 301 || site.status === 302 || site.status === 308,
      'Site responds',
      `HTTP ${site.status} server=${site.headers.server || '?'}`
    )
  ) {
    failed++;
  }

  if (!row(String(site.headers.server || '').toLowerCase().includes('cloudflare'), 'Site fronted by Cloudflare', site.headers.server || 'missing')) {
    failed++;
  }

  const siteTrace = await fetchTrace(SITE);
  console.log(
    `[INFO] Agent egress seen by CF: ip=${siteTrace.ip || '?'} loc=${siteTrace.loc || '?'} colo=${siteTrace.colo || '?'}`
  );
  if (siteTrace.loc === 'CO') {
    console.log('[WARN] This runner is in CO. A 403 here may mean the block is active and this IP is not allowlisted.');
  } else {
    console.log('[INFO] Non-CO egress: a 200 here does not prove CO blocking or IP exceptions.');
  }

  const api = await fetchHeaders(API + '/health');
  row(
    api.status === 200,
    'Worker /health reachable (not covered by zone WAF)',
    `HTTP ${api.status}`
  );

  console.log('');
  console.log('Manual checklist (required before / after activation):');
  for (const ip of ALLOW_IPS) {
    console.log(`  [ ] From ${ip}: GET ${SITE} → 200`);
  }
  console.log('  [ ] From another Colombian IP (not allowlisted): GET → 403');
  console.log('  [ ] From a non-CO country: GET → 200');
  console.log('  [ ] dash.cloudflare.com still reachable');
  console.log('  [ ] Rollback: disable rule block-country-co in <30s');
  console.log('');
  console.log('Runbook: docs/CLOUDFLARE_GEO_BLOCK_CO_RUNBOOK.md');

  if (failed) {
    process.exitCode = 1;
    console.log(`Result: ${failed} automated check(s) failed`);
  } else {
    console.log('Result: automated non-CO probes OK — activation still blocked until manual CO checks pass');
  }
}

main().catch((err) => {
  console.error('Verifier error:', err && err.message ? err.message : err);
  process.exitCode = 1;
});
