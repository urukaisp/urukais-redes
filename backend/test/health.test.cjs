const test = require('node:test');
const assert = require('node:assert/strict');
const { ServiceUnavailableException } = require('@nestjs/common');
const { HealthController } = require('../dist/modules/health/health.controller');

function controller({ pgFails = false, redisFails = false } = {}) {
  const pg = {
    query: async () => {
      if (pgFails) throw new Error('database secret detail');
      return { rows: [{ '?column?': 1 }] };
    },
  };
  const redis = {
    ping: async () => {
      if (redisFails) throw new Error('redis secret detail');
      return 'PONG';
    },
  };
  return new HealthController(pg, redis);
}

test('health endpoint checks both dependencies and returns healthy status', async () => {
  const result = await controller().check();
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.checks, { postgres: 'ok', redis: 'ok' });
  assert.ok(Number.isFinite(Date.parse(result.timestamp)));
});

test('health endpoint reports unavailable without leaking dependency errors', async () => {
  await assert.rejects(controller({ pgFails: true }).check(), (error) => {
    assert.ok(error instanceof ServiceUnavailableException);
    assert.deepEqual(error.getResponse().checks, { postgres: 'error', redis: 'ok' });
    assert.doesNotMatch(JSON.stringify(error.getResponse()), /secret detail/);
    return true;
  });
});

test('health endpoint reports Redis failure', async () => {
  await assert.rejects(controller({ redisFails: true }).check(), (error) => {
    assert.deepEqual(error.getResponse().checks, { postgres: 'ok', redis: 'error' });
    return true;
  });
});
