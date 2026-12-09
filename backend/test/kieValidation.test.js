const assert = require('node:assert/strict');
const { validateKieGateOne } = require('../services/kieValidationService');

const VALID_KEY = 'a'.repeat(32);

function mockJsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

async function run() {
  // 1. Rejects non-32 character keys
  const shortRes = await validateKieGateOne('short-key');
  assert.equal(shortRes.valid, false);
  assert.equal(shortRes.code, 'INVALID_FORMAT');

  // 2. Fresh 80 cr + successful text-to-text generation probe succeeds
  let calls = [];
  const validRes = await validateKieGateOne(VALID_KEY, {
    fetcher: async (url, init) => {
      calls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
      if (url.includes('/chat/credit')) {
        return mockJsonResponse(200, { code: 200, data: 80 });
      }
      if (url.includes('/v1/chat/completions')) {
        return mockJsonResponse(200, { id: 'cmpl-1', credits_consumed: 0.01 });
      }
      throw new Error('Unexpected URL: ' + url);
    },
  });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.initialCredits, 80);
  assert.equal(validRes.remainingCredits, 79.99);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body.model, 'gpt-5-2');

  // 3. Clone trap when account balance is 79 (or 79.95) -> special anti-tuyul message
  const clone79Res = await validateKieGateOne(VALID_KEY, {
    fetcher: async () => mockJsonResponse(200, { code: 200, data: 79 }),
  });
  assert.equal(clone79Res.valid, false);
  assert.equal(clone79Res.status, 422);
  assert.equal(clone79Res.code, 'CLONE_DETECTED');
  assert.equal(clone79Res.error, 'Eitss... credit nya 79, pasti mau ngakalin clone API di 1 akun kie ya?😜');

  // 4. Clone trap when fractional 79.9 -> still reports 79 anti-tuyul warning
  const clone79FracRes = await validateKieGateOne(VALID_KEY, {
    fetcher: async () => mockJsonResponse(200, { code: 200, data: 79.9 }),
  });
  assert.equal(clone79FracRes.valid, false);
  assert.equal(clone79FracRes.code, 'CLONE_DETECTED');
  assert.equal(clone79FracRes.error, 'Eitss... credit nya 79, pasti mau ngakalin clone API di 1 akun kie ya?😜');

  // 5. Rejects restricted text-to-text model (401 on probe)
  const restrictedRes = await validateKieGateOne(VALID_KEY, {
    fetcher: async (url) => {
      if (url.includes('/chat/credit')) return mockJsonResponse(200, { code: 200, data: 80 });
      return mockJsonResponse(401, { code: 401, msg: 'You are not authorized to use this model' });
    },
  });
  assert.equal(restrictedRes.valid, false);
  assert.equal(restrictedRes.code, 'MODEL_RESTRICTED');

  // 6. Timeout recovery accepts if post-check shows credit dropped from 80 to 79.95 (sealed)
  let checkCount = 0;
  const recoveryRes = await validateKieGateOne(VALID_KEY, {
    recoveryDelayMs: 0,
    fetcher: async (url) => {
      if (url.includes('/chat/credit')) {
        checkCount++;
        return mockJsonResponse(200, { code: 200, data: checkCount === 1 ? 80 : 79.95 });
      }
      throw new Error('socket timeout');
    },
  });
  assert.equal(recoveryRes.valid, true);
  assert.equal(recoveryRes.remainingCredits, 79.95);

  console.log('ALL SAMPULKREATIV KIE GATE 1 TESTS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
