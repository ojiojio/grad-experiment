import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveCsv, sendProgress, sendFinal, sendLrFailure } from '../src/send.js';

const config = { sendToDataPipe: true, dataPipeExperimentId: 'EXP123' };

function stubClient(result) {
  const calls = [];
  return {
    calls,
    saveData: async (args) => {
      calls.push(args);
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

const fakeJsPsych = { data: { get: () => ({ csv: () => 'a,b\n1,2' }) } };

test('saveCsv: experiment_id・filename・data を渡し、成功を返す', async () => {
  const client = stubClient({ ok: true, status: 201, body: {} });
  const r = await saveCsv(config, 'P01_x_s1.csv', 'a,b', client);
  assert.deepEqual(client.calls, [{ experiment_id: 'EXP123', filename: 'P01_x_s1.csv', data: 'a,b' }]);
  assert.deepEqual(r, { ok: true, status: 201, skipped: false, error: null });
});

test('saveCsv: 202(受付・キュー)も ok のまま成功にする', async () => {
  const r = await saveCsv(config, 'f.csv', 'a', stubClient({ ok: true, status: 202, body: {} }));
  assert.equal(r.ok, true);
  assert.equal(r.status, 202);
});

test('saveCsv: DataPipe に断られたら ok=false と error コードを返す', async () => {
  const r = await saveCsv(config, 'f.csv', 'a', stubClient({ ok: false, status: 400, body: { error: 'FILE_EXISTS' } }));
  assert.deepEqual(r, { ok: false, status: 400, skipped: false, error: 'FILE_EXISTS' });
});

test('saveCsv: 例外・client なしでも throw せず ok=false', async () => {
  const r1 = await saveCsv(config, 'f.csv', 'a', stubClient(new Error('Missing required parameter(s).')));
  assert.equal(r1.ok, false);
  assert.equal(r1.status, 0);
  assert.equal(r1.skipped, false);
  const r2 = await saveCsv(config, 'f.csv', 'a', undefined);
  assert.equal(r2.ok, false);
  assert.equal(r2.status, 0);
});

test('saveCsv: sendToDataPipe=false(debug)なら送らずに skipped=true', async () => {
  const client = stubClient({ ok: true, status: 201, body: {} });
  const r = await saveCsv({ ...config, sendToDataPipe: false }, 'f.csv', 'a', client);
  assert.equal(client.calls.length, 0);
  assert.deepEqual(r, { ok: false, status: null, skipped: true, error: null });
});

test('sendProgress / sendFinal / sendLrFailure: ファイル名と全データの CSV で送る', async () => {
  const client = stubClient({ ok: true, status: 201, body: {} });
  const opts = { pid: 'P01', startedAt: '20261128_120000', client };
  await sendProgress(fakeJsPsych, config, { ...opts, sessionNum: 3 });
  await sendFinal(fakeJsPsych, config, opts);
  await sendLrFailure(fakeJsPsych, config, opts);
  assert.deepEqual(
    client.calls.map((c) => c.filename),
    ['P01_20261128_120000_s3.csv', 'P01_20261128_120000_final.csv', 'P01_20261128_120000_lrfail.csv'],
  );
  assert.ok(client.calls.every((c) => c.data === 'a,b\n1,2' && c.experiment_id === 'EXP123'));
});
