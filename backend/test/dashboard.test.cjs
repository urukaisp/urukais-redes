const test = require('node:test');
const assert = require('node:assert/strict');
const { BadRequestException } = require('@nestjs/common');
const { DashboardService } = require('../dist/modules/dashboard/dashboard.service');

test('dashboard summary scopes data to user and keeps provider-native audience metrics separate', async () => {
  let args;
  const pool = {
    query: async (_sql, values) => {
      args = values;
      return { rows: [
        { id: 'yt-1', provider: 'youtube', subscribersCount: '1200', followersCount: null, totalPostsCount: '8', totalViewsCount: '10000', capturedAt: new Date() },
        { id: 'ig-1', provider: 'instagram', subscribersCount: null, followersCount: '500', totalPostsCount: '4', totalViewsCount: null, capturedAt: new Date() },
      ] };
    },
  };
  const result = await new DashboardService(pool).summary('user-1');
  assert.deepEqual(args, ['user-1']);
  assert.equal(result.accounts[0].metrics.subscribers.value, 1200);
  assert.equal(result.accounts[0].metrics.followers, undefined);
  assert.equal(result.accounts[1].metrics.followers.value, 500);
  assert.equal(result.accounts[1].metrics.subscribers, undefined);
  assert.equal(Object.hasOwn(result, 'totalAudience'), false);
});

test('dashboard post query validates provider and limit', async () => {
  const pool = { query: async () => ({ rows: [] }) };
  const dashboard = new DashboardService(pool);
  await assert.rejects(dashboard.recentPosts('user-1', 'facebook', '5'), BadRequestException);
  await assert.rejects(dashboard.recentPosts('user-1', 'all', '11'), BadRequestException);
  const result = await dashboard.recentPosts('user-1', 'youtube', '5');
  assert.deepEqual(result, { posts: [] });
});
