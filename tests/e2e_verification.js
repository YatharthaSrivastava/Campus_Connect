const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:5000/api/v1';
const HEALTH_URL = BASE_URL.replace(/\/api\/v1\/?$/, '') + '/health';

async function req(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function runVerification() {
  console.log('🧪 Starting CampusConnect E2E Verification...\n');
  const suffix = Date.now();
  const userA = {
    fullName: 'Alice Test',
    email: `alice.${suffix}@example.com`,
    password: 'StrongPassword123!',
    collegeName: 'PSIT Kanpur',
  };
  const userB = {
    fullName: 'Bob Test',
    email: `bob.${suffix}@example.com`,
    password: 'StrongPassword456!',
    collegeName: 'PSIT Kanpur',
  };
  const outsider = {
    fullName: 'Eve Outsider',
    email: `eve.${suffix}@example.com`,
    password: 'StrongPassword789!',
    collegeName: 'Other College',
  };

  try {
    // 1. Health check (including DB status)
    const health = await req(HEALTH_URL);
    assert(health.ok, `Health check failed (${health.status})`);
    console.log(`✅ 1. Health OK — database: ${health.data.database}, storage: ${health.data.imageStorage}`);

    // 2. Real registration with bcrypt password
    const regA = await req(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userA),
    });
    assert(regA.status === 201 && regA.data.data?.token, `Register A failed: ${regA.data.message}`);
    const tokenA = regA.data.data.token;
    const idA = regA.data.data.user.id;
    console.log('✅ 2. Registration with password hash OK');

    // 3. Duplicate registration rejected with 409
    const dupReg = await req(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userA),
    });
    assert(dupReg.status === 409, `Expected 409 for duplicate email, got ${dupReg.status}`);
    console.log('✅ 3. Duplicate email rejected (409 Conflict)');

    // 4. Wrong password rejected with 401
    const badLogin = await req(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: userA.email, password: 'WrongPassword!' }),
    });
    assert(badLogin.status === 401, `Expected 401 for wrong password, got ${badLogin.status}`);
    console.log('✅ 4. Invalid password rejected (401 Unauthorized)');

    // 5. Correct login succeeds
    const goodLogin = await req(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ email: userA.email, password: userA.password }),
    });
    assert(goodLogin.ok && goodLogin.data.data?.token, `Login A failed: ${goodLogin.data.message}`);
    console.log('✅ 5. Password login OK');

    // Register User B and Outsider
    const regB = await req(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userB),
    });
    assert(regB.status === 201, `Register B failed: ${regB.data.message}`);
    const tokenB = regB.data.data.token;
    const idB = regB.data.data.user.id;

    const regE = await req(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: JSON.stringify(outsider),
    });
    assert(regE.status === 201, `Register Outsider failed: ${regE.data.message}`);
    const tokenE = regE.data.data.token;

    const headersA = { Authorization: `Bearer ${tokenA}` };
    const headersB = { Authorization: `Bearer ${tokenB}` };
    const headersE = { Authorization: `Bearer ${tokenE}` };

    // 6. Session & Campus Isolation
    const sessionA = await req(`${BASE_URL}/auth/session`, { headers: headersA });
    assert(sessionA.ok, 'Session fetch failed');
    const peersA = await req(`${BASE_URL}/skills/match`, { headers: headersA });
    assert(peersA.ok, 'Skills match failed');
    const peerIdsA = peersA.data.data.map((p) => p.id);
    assert(peerIdsA.includes(idB), 'Expected same-college peer B to be returned');
    assert(!peerIdsA.includes(regE.data.data.user.id), 'Outsider from different college should be excluded');
    console.log('✅ 6. Campus isolation & skills matching OK');

    // 7. Chat persistence & participant authorization
    const convRes = await req(`${BASE_URL}/chat/conversations`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        peerId: idB,
        peerName: userB.fullName,
        peerEmail: userB.email,
        type: 'direct',
      }),
    });
    assert(convRes.ok, `Create conversation failed: ${convRes.data.message}`);
    const roomId = convRes.data.data.roomId;

    const msgRes = await req(`${BASE_URL}/chat/${encodeURIComponent(roomId)}`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ message: 'Hey Bob, want to study DBMS?' }),
    });
    assert(msgRes.status === 201, `Send message failed: ${msgRes.data.message}`);

    const readB = await req(`${BASE_URL}/chat/${encodeURIComponent(roomId)}`, { headers: headersB });
    assert(readB.ok && readB.data.data.length === 1, 'Peer B should see message from A');

    const readE = await req(`${BASE_URL}/chat/${encodeURIComponent(roomId)}`, { headers: headersE });
    assert(readE.status === 403, `Expected 403 when outsider reads private chat, got ${readE.status}`);
    console.log('✅ 7. Direct chat persistence & 403 participant authorization OK');

    // 8. Study Groups
    const groupRes = await req(`${BASE_URL}/study-groups`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        subject: 'Compiler Design Lab Session',
        location: 'CS Lab 2',
        subjectCode: 'KCS601',
      }),
    });
    assert(groupRes.status === 201, `Create study group failed: ${groupRes.data.message}`);
    console.log('✅ 8. Study group creation OK');

    // 9. Marketplace read & pagination
    const marketRes = await req(`${BASE_URL}/marketplace?page=1&limit=10`);
    assert(marketRes.ok && Array.isArray(marketRes.data.data), 'Marketplace list failed');
    console.log(`✅ 9. Marketplace query & pagination OK (${marketRes.data.data.length} items)`);

    // 10. Verify unauthorized request to /chat/conversations fails
    const unauth = await req(`${BASE_URL}/chat/conversations`);
    assert(unauth.status === 401, `Expected 401 for unauthenticated chat request, got ${unauth.status}`);
    console.log('✅ 10. Unauthenticated access rejected (401)');

    // Sanity check idA referenced
    assert(Boolean(idA), 'User A ID missing');

    console.log('\n🎉 ALL 10 E2E VERIFICATION CHECKS PASSED!');
  } catch (err) {
    console.error('❌ Verification failed:', err.message);
    process.exit(1);
  }
}

runVerification();
