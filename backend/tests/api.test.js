'use strict';

const assert = require('assert');
const http = require('http');
const app = require('../src/app');

async function runTests() {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}/api`;
  const results = [];

  async function test(name, fn) {
    try {
      await fn();
      results.push({ name, status: 'PASS' });
      console.log(`PASS  ${name}`);
    } catch (err) {
      results.push({ name, status: 'FAIL', error: err.message });
      console.error(`FAIL  ${name}: ${err.message}`);
    }
  }

  let userAToken = '';
  let userAId = '';
  let userBToken = '';
  let userBId = '';
  let createdPostId = '';
  let createdCommentId = '';
  let createdConvId = '';
  let createdStoryId = '';

  async function req(method, path, { token, body, headers = {} } = {}) {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    if (body && !(body instanceof FormData)) h['Content-Type'] = 'application/json';
    const res = await fetch(`${base}${path}`, {
      method,
      headers: h,
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  try {
    await test('GET /api/health returns 200 and memory provider status', async () => {
      const r = await req('GET', '/health');
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.data.status, 'ok');
      assert.strictEqual(r.data.database.provider, 'memory');
    });

    await test('GET /api/users preserves Telugu demo names & P. Hema Chandra Raja', async () => {
      const r = await req('GET', '/users');
      assert.strictEqual(r.status, 200);
      const names = r.data.users.map(u => u.name);
      assert.ok(names.includes('P. Hema Chandra Raja'));
      assert.ok(names.includes('Sai Kiran'));
      assert.ok(names.includes('Sravani Reddy'));
      assert.ok(names.includes('Ravi Teja'));
      assert.ok(names.includes('Harsha Vardhan'));
    });

    await test('POST /api/auth/register creates User A with private profile by default', async () => {
      const r = await req('POST', '/auth/register', {
        body: {
          name: 'Deepika Test',
          handle: 'deepika_qa',
          email: 'deepika.qa@socialverse.demo',
          password: 'TestPassword!123'
        }
      });
      assert.strictEqual(r.status, 201);
      assert.ok(r.data.token);
      assert.strictEqual(r.data.user.isPrivate, true);
      assert.strictEqual(r.data.user.passwordHash, undefined);
      userAToken = r.data.token;
      userAId = r.data.user.id;
    });

    await test('POST /api/auth/register rejects weak password (400)', async () => {
      const r = await req('POST', '/auth/register', {
        body: { name: 'Bad', handle: 'bad_user', email: 'bad@example.com', password: '123' }
      });
      assert.strictEqual(r.status, 400);
      assert.strictEqual(r.data.error.code, 'VALIDATION_ERROR');
    });

    await test('POST /api/auth/register creates User B for authorization tests', async () => {
      const r = await req('POST', '/auth/register', {
        body: {
          name: 'Anusha Test',
          handle: 'anusha_qa',
          email: 'anusha.qa@socialverse.demo',
          password: 'TestPassword!456'
        }
      });
      assert.strictEqual(r.status, 201);
      userBToken = r.data.token;
      userBId = r.data.user.id;
    });

    await test('POST /api/auth/login authenticates with hashed password', async () => {
      const r = await req('POST', '/auth/login', {
        body: { email: 'deepika.qa@socialverse.demo', password: 'TestPassword!123' }
      });
      assert.strictEqual(r.status, 200);
      assert.ok(r.data.token);
      userAToken = r.data.token;
    });

    await test('GET /api/auth/me enforces auth (401 without token, 200 with token)', async () => {
      const unauth = await req('GET', '/auth/me');
      assert.strictEqual(unauth.status, 401);
      const auth = await req('GET', '/auth/me', { token: userAToken });
      assert.strictEqual(auth.status, 200);
      assert.strictEqual(auth.data.user.handle, 'deepika_qa');
    });

    await test('PATCH /api/users/me updates bio & interests', async () => {
      const r = await req('PATCH', '/users/me', {
        token: userAToken,
        body: { bio: 'Testing Telugu SocialVerse API!', isPrivate: false, interests: ['Technology', 'Food'] }
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.data.user.isPrivate, false);
    });

    await test('POST /api/uploads/image validates and stores uploaded PNG', async () => {
      const pngBytes = Buffer.from(
        '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
        'hex'
      );
      const form = new FormData();
      form.append('image', new Blob([pngBytes], { type: 'image/png' }), 'test.png');
      const r = await req('POST', '/uploads/image', { token: userAToken, body: form });
      assert.strictEqual(r.status, 201);
      assert.ok(r.data.url.startsWith('/uploads/'));
    });

    await test('POST /api/posts creates Telugu/Tanglish post', async () => {
      const r = await req('POST', '/posts', {
        token: userAToken,
        body: {
          image: 'assets/images/posts/hyd-charminar-night.jpg',
          caption: 'హైదరాబాద్ charminar test post!',
          hashtags: ['hyderabad', 'qa'],
          category: 'Travel'
        }
      });
      assert.strictEqual(r.status, 201);
      createdPostId = r.data.post.id;
    });

    await test('Ownership check: User B cannot edit/delete User A post (403)', async () => {
      const editRes = await req('PATCH', `/posts/${createdPostId}`, {
        token: userBToken,
        body: { caption: 'Unauthorized edit' }
      });
      assert.strictEqual(editRes.status, 403);
      const delRes = await req('DELETE', `/posts/${createdPostId}`, { token: userBToken });
      assert.strictEqual(delRes.status, 403);
    });

    await test('PATCH /api/posts/:id allows owner to edit post', async () => {
      const r = await req('PATCH', `/posts/${createdPostId}`, {
        token: userAToken,
        body: { caption: 'Updated Hyderabad charminar post!' }
      });
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.data.post.caption, 'Updated Hyderabad charminar post!');
    });

    await test('Likes, bookmarks & saved posts work end-to-end', async () => {
      const likeRes = await req('POST', `/posts/${createdPostId}/like`, { token: userBToken });
      assert.strictEqual(likeRes.status, 200);
      assert.strictEqual(likeRes.data.post.likes, 1);

      const bmRes = await req('POST', `/posts/${createdPostId}/bookmark`, { token: userBToken });
      assert.strictEqual(bmRes.status, 200);
      assert.strictEqual(bmRes.data.bookmarked, true);

      const savedRes = await req('GET', '/saved', { token: userBToken });
      assert.strictEqual(savedRes.status, 200);
      assert.ok(savedRes.data.posts.some(p => p.id === createdPostId));
    });

    await test('Comments create & owner/author delete work', async () => {
      const addRes = await req('POST', `/posts/${createdPostId}/comments`, {
        token: userBToken,
        body: { text: 'చాలా బాగుంది! Great shot.' }
      });
      assert.strictEqual(addRes.status, 201);
      createdCommentId = addRes.data.comment.id;

      const delRes = await req('DELETE', `/posts/${createdPostId}/comments/${createdCommentId}`, {
        token: userBToken
      });
      assert.strictEqual(delRes.status, 200);
    });

    await test('GET /api/search supports English, Tanglish & Telugu script', async () => {
      const r1 = await req('GET', '/search?q=%23hyderabad');
      assert.strictEqual(r1.status, 200);
      assert.ok(r1.data.posts.length >= 1);

      const r2 = await req('GET', `/search?q=${encodeURIComponent('బిర్యానీ')}`);
      assert.strictEqual(r2.status, 200);
      assert.ok(r2.data.posts.length >= 1);
    });

    await test('Follow private profile creates pending request; public profile accepts', async () => {
      // User B is still private
      const priv = await req('POST', `/users/${userBId}/follow`, { token: userAToken });
      assert.strictEqual(priv.status, 200);
      assert.strictEqual(priv.data.followStatus, 'pending');

      // User A is public
      const pub = await req('POST', `/users/${userAId}/follow`, { token: userBToken });
      assert.strictEqual(pub.status, 200);
      assert.strictEqual(pub.data.followStatus, 'accepted');
    });

    await test('Messaging requires consent for new message requests', async () => {
      const send1 = await req('POST', '/messages/conversations', {
        token: userAToken,
        body: { recipientId: userBId, text: 'Hi Anusha! Demo message request.' }
      });
      assert.strictEqual(send1.status, 201);
      assert.strictEqual(send1.data.conversation.status, 'pending');
      createdConvId = send1.data.conversation.id;

      // Recipient cannot reply before accepting request
      const blockedReply = await req('POST', `/messages/conversations/${createdConvId}/messages`, {
        token: userBToken,
        body: { text: 'Replying before accept' }
      });
      assert.strictEqual(blockedReply.status, 403);
      assert.strictEqual(blockedReply.data.error.code, 'REQUEST_PENDING');

      // Accept request then reply succeeds
      const acceptRes = await req('POST', `/messages/conversations/${createdConvId}/accept`, {
        token: userBToken
      });
      assert.strictEqual(acceptRes.status, 200);
      assert.strictEqual(acceptRes.data.conversation.status, 'accepted');

      const replyRes = await req('POST', `/messages/conversations/${createdConvId}/messages`, {
        token: userBToken,
        body: { text: 'Accepted! Hello Deepika.' }
      });
      assert.strictEqual(replyRes.status, 201);
    });

    await test('Stories create & mark seen work', async () => {
      const createRes = await req('POST', '/stories', {
        token: userAToken,
        body: { image: 'assets/images/posts/araku-misty-hills.jpg', caption: 'Araku QA story' }
      });
      assert.strictEqual(createRes.status, 201);
      createdStoryId = createRes.data.story.id;

      const seenRes = await req('POST', `/stories/${createdStoryId}/seen`, { token: userBToken });
      assert.strictEqual(seenRes.status, 200);
      assert.strictEqual(seenRes.data.seen, true);
    });

    await test('Notifications list & mark-all-read work', async () => {
      const listRes = await req('GET', '/notifications', { token: userAToken });
      assert.strictEqual(listRes.status, 200);
      assert.ok(listRes.data.notifications.length >= 1);

      const readRes = await req('PATCH', '/notifications/read-all', { token: userAToken });
      assert.strictEqual(readRes.status, 200);
    });

    await test('Report & Block prevent further messaging', async () => {
      const repRes = await req('POST', `/users/${userBId}/report`, {
        token: userAToken,
        body: { reason: 'spam', details: 'QA test report' }
      });
      assert.strictEqual(repRes.status, 201);

      const blockRes = await req('POST', `/users/${userBId}/block`, { token: userAToken });
      assert.strictEqual(blockRes.status, 200);
      assert.strictEqual(blockRes.data.blocked, true);

      const blockedMsg = await req('POST', `/messages/conversations/${createdConvId}/messages`, {
        token: userBToken,
        body: { text: 'Should fail while blocked' }
      });
      assert.strictEqual(blockedMsg.status, 403);
      assert.strictEqual(blockedMsg.data.error.code, 'USER_BLOCKED');

      // Unblock cleanup
      await req('POST', `/users/${userBId}/block`, { token: userAToken });
    });

    await test('DELETE /api/posts/:id allows owner cleanup', async () => {
      const r = await req('DELETE', `/posts/${createdPostId}`, { token: userAToken });
      assert.strictEqual(r.status, 200);
    });

    await test('POST /api/auth/logout revokes token immediately', async () => {
      const out = await req('POST', '/auth/logout', { token: userAToken });
      assert.strictEqual(out.status, 200);
      const after = await req('GET', '/auth/me', { token: userAToken });
      assert.strictEqual(after.status, 401);
    });
  } finally {
    server.close();
  }

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log(`\n--- TEST SUMMARY: ${passed} PASSED, ${failed} FAILED (${results.length} total) ---`);
  process.exitCode = failed > 0 ? 1 : 0;
}

runTests();
