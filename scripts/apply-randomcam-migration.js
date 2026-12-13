#!/usr/bin/env node
/**
 * Applies migrations/20261213_randomcam.sql when DATABASE_URL or
 * SUPABASE_DB_URL is set (Postgres connection string from Supabase → Settings → Database).
 *
 * Usage:
 *   DATABASE_URL='postgresql://…' node scripts/apply-randomcam-migration.js
 */
'use strict';

var fs = require('fs');
var path = require('path');
var { spawnSync } = require('child_process');

var root = path.join(__dirname, '..');
var sqlPath = path.join(root, 'migrations/20261213_randomcam.sql');
var url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || process.env.POSTGRES_URL || '';

if (!url) {
  console.error('Missing DATABASE_URL / SUPABASE_DB_URL.');
  console.error('Apply manually: Supabase SQL Editor → migrations/20261213_randomcam.sql');
  process.exit(2);
}

if (!fs.existsSync(sqlPath)) {
  console.error('Missing', sqlPath);
  process.exit(1);
}

var psql = spawnSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-f', sqlPath], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
if (psql.status !== 0) {
  console.error(psql.stderr || psql.stdout || 'psql failed');
  process.exit(psql.status || 1);
}
console.log(psql.stdout || '');
console.log('randomcam migration applied');
