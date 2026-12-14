const test = require('node:test');
const assert = require('node:assert/strict');
const { TokenCipherService } = require('../dist/common/crypto/token-cipher.service');

const key = '9a'.repeat(32);
const config = {
  getOrThrow: () => key,
  get: () => 'test-v1',
};

test('AES-256-GCM encrypts and decrypts with authenticated context', () => {
  const cipher = new TokenCipherService(config);
  const payload = cipher.encrypt('provider-token', 'youtube:channel-123');
  assert.notEqual(payload.ciphertext, 'provider-token');
  assert.equal(payload.keyVersion, 'test-v1');
  assert.equal(cipher.decrypt(payload, 'youtube:channel-123'), 'provider-token');
});

test('AES-256-GCM rejects modified ciphertext and wrong associated data', () => {
  const cipher = new TokenCipherService(config);
  const payload = cipher.encrypt('provider-token', 'youtube:channel-123');
  assert.throws(() => cipher.decrypt(payload, 'instagram:account-1'));
  assert.throws(() => cipher.decrypt({ ...payload, ciphertext: Buffer.from('tampered').toString('base64') }, 'youtube:channel-123'));
});

test('encryption key must be exactly 32 bytes encoded as hex', () => {
  assert.throws(
    () => new TokenCipherService({ getOrThrow: () => 'too-short', get: () => 'v1' }),
    /64 hexadecimal characters/,
  );
});
