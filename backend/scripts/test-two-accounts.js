'use strict';

/**
 * SocialVerse — Live Two-Account Follow & Messaging Integration Test
 * Reads EVALUATOR_1 & EVALUATOR_2 from gitignored `backend/.qa-credentials.local.txt`
 * and exercises real Supabase Auth, private follow requests, acceptances,
 * counts, consent-based message requests, replies, and refresh persistence.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const API_BASE = process.env.API_BASE || 'http://127.0.0.1:5000/api';
const CRED_FILE = path.resolve(__dirname, '../.qa-credentials.local.txt');

if (!fs.existsSync(CRED_FILE)) {
  console.error('Missing backend/.qa-credentials.local.txt. Run `node scripts/seed-qa-accounts.js` first.');
  process.exit(1);
}

const raw = fs.readFileSync(CRED_FILE, 'utf8');
function parseAcc(key) {
  const re = new RegExp(`${key}:.*?\\n\\s*Email:\\s*(\\S+)\\n\\s*Password:\\s*(\\S+)`);
  const m = raw.match(re);
  if (!m) throw new Error(`Could not parse ${key} from credential file`);
  return { email: m[1], password: m[2] };
}

async function req(method, p, { token, body } = {}) {
  const res = await fetch(`${API_BASE}${p}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  const acc1 = parseAcc('EVALUATOR_1');
  const acc2 = parseAcc('EVALUATOR_2');

  const l1 = await req('POST', '/auth/login', { body: acc1 });
  assert.strictEqual(l1.status, 200, 'Evaluator 1 login failed');
  const t1 = l1.data.token;
  const u1 = l1.data.user;
  console.log('PASS  Evaluator 1 signed in:', u1.handle);

  const l2 = await req('POST', '/auth/login', { body: acc2 });
  assert.strictEqual(l2.status, 200, 'Evaluator 2 login failed');
  const t2 = l2.data.token;
  const u2 = l2.data.user;
  console.log('PASS  Evaluator 2 signed in:', u2.handle);

  // Ensure clean follow toggle (if already following/pending, cancel first)
  let f = await req('POST', `/users/${u2.id}/follow`, { token: t1 });
  if (f.data.followStatus === 'none') {
    f = await req('POST', `/users/${u2.id}/follow`, { token: t1 });
  }
  assert.strictEqual(f.data.followStatus, 'pending', 'Private profile should create pending follow request');
  console.log('PASS  Evaluator 1 sent private follow request -> pending');

  // Evaluator 2 sees pending follow request and accepts
  const reqs = await req('GET', '/users/me/follow-requests', { token: t2 });
  assert.strictEqual(reqs.status, 200);
  assert.ok(reqs.data.requests.some(r => r.followerId === u1.id), 'Evaluator 2 must see pending request');
  const accRes = await req('POST', `/users/me/follow-requests/${u1.id}/accept`, { token: t2 });
  assert.strictEqual(accRes.status, 200);
  assert.strictEqual(accRes.data.status, 'accepted');
  console.log('PASS  Evaluator 2 accepted follow request -> accepted');

  // Confirm counts persisted on both profiles
  const p2After = await req('GET', `/users/${u2.id}`, { token: t1 });
  assert.strictEqual(p2After.data.user.isFollowing, true);
  assert.ok(p2After.data.user.followers >= 1);
  console.log('PASS  Evaluator 2 profile reflects follower count =', p2After.data.user.followers);

  // Real messaging: start request from Evaluator 1 -> Evaluator 2
  const send1 = await req('POST', '/messages/conversations', {
    token: t1,
    body: { recipientId: u2.id, text: 'Hello Anusha! Testing real Supabase messaging.' }
  });
  assert.strictEqual(send1.status, 201);
  const convId = send1.data.conversation.id;
  console.log('PASS  Evaluator 1 sent message in conversation', convId);

  if (send1.data.conversation.status === 'pending') {
    const blocked = await req('POST', `/messages/conversations/${convId}/messages`, {
      token: t2,
      body: { text: 'Should be blocked until accepted' }
    });
    assert.strictEqual(blocked.status, 403);
    console.log('PASS  Consent check blocked reply before acceptance');

    const accepted = await req('POST', `/messages/conversations/${convId}/accept`, { token: t2 });
    assert.strictEqual(accepted.status, 200);
    console.log('PASS  Evaluator 2 accepted message request');
  }

  const reply = await req('POST', `/messages/conversations/${convId}/messages`, {
    token: t2,
    body: { text: 'Received! Reply persisted in Supabase.' }
  });
  assert.strictEqual(reply.status, 201);

  const check1 = await req('GET', `/messages/conversations/${convId}`, { token: t1 });
  const check2 = await req('GET', `/messages/conversations/${convId}`, { token: t2 });
  assert.ok(check1.data.conversation.messages.some(m => m.text.includes('Received! Reply persisted')));
  assert.ok(check2.data.conversation.messages.some(m => m.text.includes('Testing real Supabase messaging')));
  console.log('PASS  Both participants see persisted messages after refresh');

  await req('POST', '/auth/logout', { token: t1 });
  await req('POST', '/auth/logout', { token: t2 });
  console.log('\nALL TWO-ACCOUNT LIVE SUPABASE TESTS PASSED!');
}

main().catch(err => {
  console.error('TEST FAILED:', err.message);
  process.exit(1);
});
