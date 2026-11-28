import { test } from 'node:test';
import assert from 'node:assert/strict';

import { baseConfig } from '../src/config.js';
import { parseParams, checkEnvironment } from '../src/checks.js';

// ---- URL確認 ----

test('正しいURLなら pid・order・debug を返す', () => {
  assert.deepEqual(parseParams('?pid=P01&order=1', baseConfig), {
    ok: true,
    pid: 'P01',
    order: 1,
    debug: false,
  });
  assert.deepEqual(parseParams('?pid=P12&order=10&debug=1', baseConfig), {
    ok: true,
    pid: 'P12',
    order: 10,
    debug: true,
  });
});

test('debug は 1 のときだけ true', () => {
  assert.equal(parseParams('?pid=P01&order=1&debug=0', baseConfig).debug, false);
  assert.equal(parseParams('?pid=P01&order=1&debug=true', baseConfig).debug, false);
});

test('pid が P+2桁でなければ止める', () => {
  for (const pid of ['X1', 'P1', 'P001', 'p01', 'P0a', '']) {
    assert.deepEqual(parseParams(`?pid=${pid}&order=1`, baseConfig), { ok: false }, pid);
  }
  assert.deepEqual(parseParams('?order=1', baseConfig), { ok: false });
});

test('order が 1〜10 の整数でなければ止める', () => {
  for (const order of ['0', '11', '-1', '1.5', 'a', '']) {
    assert.deepEqual(parseParams(`?pid=P01&order=${order}`, baseConfig), { ok: false }, order);
  }
  assert.deepEqual(parseParams('?pid=P01', baseConfig), { ok: false });
});

// ---- 環境確認 ----

const WIDE = { width: 1920 };
const UA = {
  chrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  edge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  opera:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};

test('PC の Chrome・Edge は UA 文字列だけでも通す', () => {
  assert.deepEqual(checkEnvironment({ userAgent: UA.chrome }, WIDE, baseConfig), { ok: true });
  assert.deepEqual(checkEnvironment({ userAgent: UA.edge }, WIDE, baseConfig), { ok: true });
});

test('UA 文字列で Chrome 以外のブラウザは止める', () => {
  assert.deepEqual(checkEnvironment({ userAgent: UA.firefox }, WIDE, baseConfig), {
    ok: false,
    reason: 'browser',
  });
  assert.deepEqual(checkEnvironment({ userAgent: UA.opera }, WIDE, baseConfig), {
    ok: false,
    reason: 'browser',
  });
});

test('userAgentData があれば brands で判定する', () => {
  const chrome = {
    userAgent: UA.chrome,
    userAgentData: { mobile: false, brands: [{ brand: 'Chromium' }, { brand: 'Google Chrome' }] },
  };
  assert.deepEqual(checkEnvironment(chrome, WIDE, baseConfig), { ok: true });

  // UA 文字列は Chrome でも、brands に許可したブラウザがなければ止める(例:Brave)
  const brave = {
    userAgent: UA.chrome,
    userAgentData: { mobile: false, brands: [{ brand: 'Chromium' }, { brand: 'Brave' }] },
  };
  assert.deepEqual(checkEnvironment(brave, WIDE, baseConfig), { ok: false, reason: 'browser' });
});

test('スマホ・タブレットは止める', () => {
  assert.deepEqual(checkEnvironment({ userAgent: UA.iphone }, WIDE, baseConfig), {
    ok: false,
    reason: 'mobile',
  });
  assert.deepEqual(checkEnvironment({ userAgent: UA.android }, WIDE, baseConfig), {
    ok: false,
    reason: 'mobile',
  });
  const uaDataMobile = {
    userAgent: UA.chrome,
    userAgentData: { mobile: true, brands: [{ brand: 'Google Chrome' }] },
  };
  assert.deepEqual(checkEnvironment(uaDataMobile, WIDE, baseConfig), {
    ok: false,
    reason: 'mobile',
  });
});

test('画面幅が 1000px 未満なら止める', () => {
  assert.deepEqual(checkEnvironment({ userAgent: UA.chrome }, { width: 999 }, baseConfig), {
    ok: false,
    reason: 'screen',
  });
  assert.deepEqual(checkEnvironment({ userAgent: UA.chrome }, { width: 1000 }, baseConfig), {
    ok: true,
  });
});
