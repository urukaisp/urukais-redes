const test = require('node:test');
const assert = require('node:assert/strict');
const { GoogleYouTubeService } = require('../dist/modules/integrations/google-youtube.service');

function createService(configValues = {}) {
  const writes = [];
  const redis = {
    set: async (...args) => { writes.push(args); return 'OK'; },
    getdel: async () => null,
  };
  const config = { get: (key) => configValues[key] };
  const pool = {};
  const cipher = {};
  return { service: new GoogleYouTubeService(pool, redis, cipher, config), writes };
}

test('YouTube auth URL includes read-only consent, state and PKCE challenge without client secrets', async () => {
  const { service, writes } = createService({
    GOOGLE_CLIENT_ID: 'public-client-id',
    GOOGLE_REDIRECT_URI: 'http://localhost:4000/api/v1/integrations/youtube/callback',
  });
  const url = new URL(await service.createAuthorizationUrl('user-123'));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('scope'), 'https://www.googleapis.com/auth/youtube.readonly');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(url.searchParams.get('code_challenge'));
  assert.ok(url.searchParams.get('state'));
  assert.equal(url.searchParams.has('client_secret'), false);
  assert.equal(writes.length, 1);
  assert.equal(writes[0][0], `oauth:youtube:${url.searchParams.get('state')}`);
  assert.equal(writes[0][2], 'EX');
  assert.equal(writes[0][3], 600);
});

test('YouTube connect fails closed if OAuth credentials are not configured', async () => {
  const { service } = createService();
  assert.throws(() => service.createAuthorizationUrl('user-123'), (error) => error.getStatus() === 503);
});

test('OAuth callback rejects missing, expired or replayed state before any token exchange', async () => {
  const { service } = createService();
  await assert.rejects(service.handleCallback('code', undefined), (error) => error.getStatus() === 400);
  await assert.rejects(service.handleCallback('code', 'expired-state'), (error) => error.getStatus() === 401);
});
