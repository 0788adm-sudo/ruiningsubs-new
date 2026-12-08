#!/usr/bin/env node
// Local unit-style tests for api/print-submit.js (no Vercel runtime required).
const handler = require('../api/print-submit.js');

function mockReq(body, headers) {
  return {
    method: 'POST',
    headers: headers || {},
    body: body
  };
}
function mockRes() {
  const r = { statusCode: 0, headers: {}, body: '' };
  r.setHeader = function (k, v) { r.headers[k] = v; };
  r.end = function (b) { r.body = b || ''; };
  return r;
}
async function call(body, headers) {
  const res = mockRes();
  await handler(mockReq(body, headers), res);
  let json = {};
  try { json = JSON.parse(res.body || '{}'); } catch (e) {}
  return { status: res.statusCode, json: json };
}

(async function () {
  const results = [];
  function log(name, ok, detail) {
    results.push({ name: name, ok: !!ok, detail: detail || '' });
    console.log((ok ? 'PASS' : 'FAIL') + ' · ' + name + (detail ? ' · ' + detail : ''));
  }

  function baseBody(extra) {
    return Object.assign({
      user: 'tester',
      name: 'tester',
      photos: ['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/x.jpg'],
      package: 'normal',
      publish_public: 'yes'
    }, extra || {});
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TEST01',
      payment_method: ''
    }));
    log('TEST unpaid 1 photo rejected', r.status === 402 && r.json.error === 'payment_required', r.status + ' ' + r.json.error);
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TESTNM',
      name: '',
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg'
    }));
    log('TEST name required', r.status === 400 && r.json.error === 'name_required', r.status + ' ' + r.json.error);
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TESTPK',
      package: '',
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg'
    }));
    log('TEST package required', r.status === 400 && r.json.error === 'package_required', r.status + ' ' + r.json.error);
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TESTPB',
      publish_public: '',
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg'
    }));
    log('TEST publication preference required', r.status === 400 && r.json.error === 'publication_preference_required', r.status + ' ' + r.json.error);
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TESTPV',
      publish_public: 'no',
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg'
    }));
    log('TEST private contact required', r.status === 400 && r.json.error === 'private_contact_required', r.status + ' ' + r.json.error);
  }
  {
    const photos = [];
    for (var i = 0; i < 6; i++) photos.push('https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/' + i + '.jpg');
    const r = await call(baseBody({
      order_code: 'PR-TEST08',
      photos: photos,
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg'
    }));
    log('TEST 6 photos rejected', r.status === 400 && r.json.error === 'invalid_photo_count', r.status + ' ' + r.json.error);
  }
  {
    const r = await call(baseBody({
      order_code: 'PR-TESTT1',
      payment_method: 'throne'
    }));
    log('TEST throne without screenshot rejected', r.status === 402 && r.json.error === 'payment_proof_required', r.json.error);
  }

  // Throne with proof — must land as Pending Payment Verification (never auto-paid)
  {
    const code = 'PR-T' + Date.now().toString(36).toUpperCase().slice(-6);
    const r = await call({
      order_code: code,
      user: 'tester_throne',
      name: 'TEST-AUDIT Throne',
      socials: '@test_audit_do_not_process',
      photos: ['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg'],
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg',
      package: 'premium',
      publish_public: 'yes'
    });
    log(
      'TEST throne proof accepted as pending verification',
      r.status === 200 && r.json.ok === true && r.json.payment_status === 'pending_payment_verification' && r.json.paid_via === 'throne_proof' && r.json.package === 'premium' && Number(r.json.package_price) === 50 && r.json.amount === '$50',
      JSON.stringify({ id: r.json.request_id, code: r.json.order_code, status: r.json.payment_status, via: r.json.paid_via, pack: r.json.package, amount: r.json.amount })
    );

    const r2 = await call({
      order_code: code,
      user: 'tester_throne',
      name: 'TEST-AUDIT Throne',
      photos: ['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg'],
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg',
      package: 'premium',
      publish_public: 'yes'
    }, { 'idempotency-key': code });
    log('TEST double submit deduped', r2.status === 200 && r2.json.deduped === true, 'deduped=' + r2.json.deduped);

    // Same user, different order code must create a DISTINCT Admin request id
    // (Worker otherwise collapses pending print_request by user_id).
    const codeB = 'PR-U' + Date.now().toString(36).toUpperCase().slice(-6);
    const r3 = await call({
      order_code: codeB,
      user: 'tester_throne',
      name: 'TEST-AUDIT Throne 2',
      socials: '@test_audit_do_not_process',
      photos: ['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg'],
      payment_method: 'throne',
      payment_proof: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg',
      package: 'vip',
      publish_public: 'no',
      contact_telegram: '@private_delivery_test'
    });
    log(
      'TEST same user second order gets unique request id',
      r3.status === 200 && r3.json.ok === true && r3.json.request_id && r3.json.request_id !== r.json.request_id && r3.json.package === 'vip' && r3.json.publish_public === 'no' && Number(r3.json.package_price) === 60,
      JSON.stringify({ first: r.json.request_id, second: r3.json.request_id, codeB: r3.json.order_code, pack: r3.json.package, publish: r3.json.publish_public })
    );
  }

  // FC with zero balance — must NOT create a paid order / must not charge
  {
    const code = 'PR-F' + Date.now().toString(36).toUpperCase().slice(-6);
    const before = await fetch('https://ruiningsubs-api.0788adm.workers.dev/wallet?user=' + encodeURIComponent('zero_balance_user_xyz')).then(function (r) { return r.json(); });
    const r = await call({
      order_code: code,
      user: 'zero_balance_user_xyz',
      name: 'zero',
      photos: ['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/1791024065581-490a1b89-ba24-47b5-bace-cd470489d119.jpg'],
      payment_method: 'fc',
      package: 'normal',
      publish_public: 'yes'
    });
    const after = await fetch('https://ruiningsubs-api.0788adm.workers.dev/wallet?user=' + encodeURIComponent('zero_balance_user_xyz')).then(function (r) { return r.json(); });
    log(
      'TEST FC insufficient rejected without charge',
      r.status === 402 && /insufficient|fc_payment/i.test(String(r.json.error || '')) && Number(after.balance || 0) === Number(before.balance || 0),
      r.json.error + ' bal=' + before.balance + '→' + after.balance
    );
  }

  // Form order regression: packages after details; Coins still last; Throne URL unchanged
  {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const start = html.indexOf('id="panel-print-dirty"');
    const end = html.indexOf('id="panel-roulette"');
    const panel = start >= 0 && end > start ? html.slice(start, end) : '';
    const coinsIdx = panel.lastIndexOf('Pay 350 Coins');
    const throneIdx = panel.indexOf('Go to Throne');
    const detailsIdx = panel.indexOf('Your details');
    const receiptIdx = panel.indexOf('Payment receipt');
    const packIdx = panel.indexOf('Choose your package');
    const publishIdx = panel.indexOf('Publication preference');
    const privateIdx = panel.indexOf('id="pe-private-contact"');
    const throneBlock = panel.slice(
      panel.indexOf('id="pe-pay-throne-top"') > 0 ? panel.lastIndexOf('pe-pay-opt', panel.indexOf('id="pe-pay-throne-top"')) : 0,
      panel.indexOf('id="pe-pay-throne-top"') + 400
    );
    const throneUrlOk = /id="pe-pay-throne-top"[^>]*href="https:\/\/throne\.com\/mastersan"/.test(panel);
    const throneCopyOk =
      /Visit Throne, complete your payment, and choose the option you prefer\./.test(panel) &&
      !/\$40\+/.test(throneBlock) &&
      !/Throne — \$/.test(throneBlock);
    const ok =
      panel &&
      throneIdx >= 0 &&
      coinsIdx > throneIdx &&
      coinsIdx > detailsIdx &&
      coinsIdx > receiptIdx &&
      packIdx > detailsIdx &&
      publishIdx > packIdx &&
      privateIdx > publishIdx &&
      coinsIdx > privateIdx &&
      /data-pe-pack="normal"/.test(panel) &&
      /data-pe-pack="premium"/.test(panel) &&
      /data-pe-pack="vip"/.test(panel) &&
      /id="btn-pe-pay-coins"/.test(panel) &&
      throneUrlOk &&
      throneCopyOk &&
      !/<div class="pe-pay-grid">/.test(panel);
    log('TEST form packages + Coins last + Throne profile CTA', ok, 'throne=' + throneIdx + ' pack=' + packIdx + ' publish=' + publishIdx + ' coins=' + coinsIdx);
  }

  // Admin panel must surface package + publication fields
  {
    const fs = require('fs');
    const path = require('path');
    const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    const ok =
      /package_label/.test(app) &&
      /publish_public/.test(app) &&
      /Private delivery contact/.test(app) &&
      /Package &amp; publication|Package & publication/.test(app) &&
      /selectPrintPackage/.test(app) &&
      /pending_payment_verification/.test(app) &&
      /verifyPrintPayment/.test(app);
    log('TEST admin + client package/privacy wiring present', ok, '');
  }

  const failed = results.filter(function (x) { return !x.ok; });
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' passed');
  if (failed.length) process.exit(1);
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
