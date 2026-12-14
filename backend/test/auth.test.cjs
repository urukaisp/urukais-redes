const test = require('node:test');
const assert = require('node:assert/strict');
const argon2 = require('argon2');
const { AuthService } = require('../dist/modules/auth/auth.service');

function serviceWithPool(pool) {
  const jwt = { signAsync: async () => 'test-access-jwt' };
  return new AuthService(pool, jwt);
}

test('register stores an Argon2id hash and returns a session without exposing the refresh token in user data', async () => {
  const calls = [];
  const pool = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      if (sql.includes('INSERT INTO users')) {
        return { rows: [{ id: 'user-1', email: values[0], full_name: values[2], created_at: new Date() }] };
      }
      if (sql.includes('INSERT INTO auth_sessions')) return { rows: [] };
      throw new Error('Unexpected SQL');
    },
  };
  const auth = serviceWithPool(pool);
  const result = await auth.register({ email: '  Creator@Example.com ', password: 'secure password', fullName: ' Creator ' });
  const storedHash = calls[0].values[1];
  assert.equal(await argon2.verify(storedHash, 'secure password'), true);
  assert.equal(calls[0].values[0], 'creator@example.com');
  assert.equal(result.user.fullName, 'Creator');
  assert.equal(result.accessToken, 'test-access-jwt');
  assert.ok(result.refreshToken);
  assert.ok(!JSON.stringify(result.user).includes(result.refreshToken));
  assert.ok(Buffer.isBuffer(calls[1].values[1])); // only the SHA-256 hash is persisted
});

test('login uses a generic error for an incorrect password', async () => {
  const storedHash = await argon2.hash('correct horse battery', { type: argon2.argon2id });
  const pool = {
    query: async (sql) => {
      if (sql.includes('FROM users')) {
        return { rows: [{ id: 'user-1', email: 'creator@example.com', full_name: 'Creator', created_at: new Date(), password_hash: storedHash }] };
      }
      throw new Error('No session should be created after failed login');
    },
  };
  await assert.rejects(serviceWithPool(pool).login('creator@example.com', 'wrong password'), /Invalid email or password/);
});
