const KIE_CREDIT_URL = 'https://api.kie.ai/api/v1/chat/credit';
const KIE_CHAT_URL = 'https://api.kie.ai/v1/chat/completions';
const PROBE_MODEL = 'gpt-5-2';
const REQUIRED_FULL_CREDIT = 79.995;
const POST_PROBE_MIN_CREDIT = 78;
const DEFAULT_TIMEOUT_MS = 20000;

function buildCloneTrapMessage(credit) {
  if (Math.floor(credit) === 79) {
    return 'Eitss... credit nya 79, pasti mau ngakalin clone API di 1 akun kie ya?😜';
  }
  const formatted = Number.isInteger(credit)
    ? String(credit)
    : Number(credit.toFixed(2)).toString();
  return `Eitss... credit nya ${formatted} (bukan 80), pasti mau ngakalin clone API di 1 akun kie ya?😜`;
}

async function fetchWithTimeout(url, options, timeoutMs, fetcher) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetcher(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function checkKieCredit(apiKey, { fetcher = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  try {
    const res = await fetchWithTimeout(
      KIE_CREDIT_URL,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
      },
      timeoutMs,
      fetcher
    );

    const json = await res.json().catch(() => null);
    const code = json?.code !== undefined ? json.code : res.status;
    const isUnauthorized =
      res.status === 401 ||
      code === 401 ||
      String(json?.msg || '').toLowerCase().includes('unauthorized');

    if (isUnauthorized) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_KEY',
        error: 'API Key tidak valid, kedaluwarsa, atau otentikasi IP ditolak oleh KIE.ai.',
      };
    }

    if (!res.ok || code !== 200 || typeof json?.data !== 'number' || !Number.isFinite(json.data)) {
      return {
        ok: false,
        status: res.status === 429 || res.status >= 500 ? 503 : 400,
        code: 'VERIFICATION_FAILED',
        error: json?.msg || `Gagal memverifikasi saldo API Key ke KIE.ai (Status ${res.status}).`,
      };
    }

    return { ok: true, credit: Number(json.data) };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError' || err?.name === 'TimeoutError';
    return {
      ok: false,
      status: isTimeout ? 504 : 503,
      code: 'PROVIDER_UNREACHABLE',
      error: isTimeout
        ? 'Batas waktu verifikasi ke server KIE.ai berakhir. Silakan coba lagi.'
        : 'Gagal terhubung ke server verifikasi KIE.ai. Silakan coba beberapa saat lagi.',
    };
  }
}

/**
 * Gerbang 1 KIE validation for SampulKreativ:
 * 1. Exact 32-char format check
 * 2. Live balance strictly 80 credits (rejects cloned/used <80 keys with anti-tuyul warning)
 * 3. Minimal text-to-text generation probe to verify functionality & seal the KIE account
 */
async function validateKieGateOne(apiKey, options = {}) {
  const fetcher = options.fetcher || fetch;
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const key = String(apiKey || '').trim();

  if (key.length !== 32) {
    return {
      valid: false,
      status: 400,
      code: 'INVALID_FORMAT',
      error: 'API key harus memiliki panjang tepat 32 karakter',
    };
  }

  const creditCheck = await checkKieCredit(key, { fetcher, timeoutMs });
  if (!creditCheck.ok) {
    return {
      valid: false,
      status: creditCheck.status,
      code: creditCheck.code,
      error: creditCheck.error,
    };
  }

  const credit = creditCheck.credit;
  if (credit <= 0) {
    return {
      valid: false,
      status: 422,
      code: 'CREDIT_EMPTY',
      credits: credit,
      error: 'Saldo API Key sudah habis (0 credit). Hanya akun baru dengan saldo penuh 80 credit yang bisa disetor.',
    };
  }

  if (credit < REQUIRED_FULL_CREDIT) {
    return {
      valid: false,
      status: 422,
      code: 'CLONE_DETECTED',
      credits: credit,
      error: buildCloneTrapMessage(credit),
    };
  }

  try {
    const probeRes = await fetchWithTimeout(
      KIE_CHAT_URL,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: PROBE_MODEL,
          messages: [{ role: 'user', content: '1' }],
          max_tokens: 1,
        }),
      },
      timeoutMs,
      fetcher
    );

    const probeJson = await probeRes.json().catch(() => null);
    const probeMsg = String(probeJson?.msg || probeJson?.error?.message || '').toLowerCase();
    const isRestricted =
      probeRes.status === 401 ||
      probeJson?.code === 401 ||
      probeMsg.includes('not authorized to use this model') ||
      probeMsg.includes('unauthorized');

    if (isRestricted) {
      return {
        valid: false,
        status: 422,
        code: 'MODEL_RESTRICTED',
        credits: credit,
        error: 'API Key ditolak: Akses model text-to-text dibatasi atau tidak diizinkan (pastikan semua model aktif).',
      };
    }

    if (!probeRes.ok || (probeJson?.code !== undefined && probeJson.code !== 200)) {
      return {
        valid: false,
        status: 422,
        code: 'TEXT_PROBE_FAILED',
        credits: credit,
        error: probeJson?.msg || probeJson?.error?.message || `Gagal test generate model text-to-text (Status ${probeRes.status}).`,
      };
    }

    const consumed = typeof probeJson?.credits_consumed === 'number' ? probeJson.credits_consumed : 0;
    const remainingCredits = consumed > 0
      ? Math.max(0, Number((credit - consumed).toFixed(2)))
      : credit;

    return {
      valid: true,
      status: 200,
      code: 'VALID',
      initialCredits: credit,
      remainingCredits,
    };
  } catch (err) {
    // Recovery check: if the text probe timed out after KIE already billed & sealed the account, accept it
    const recoveryDelayMs = options.recoveryDelayMs ?? 1500;
    if (recoveryDelayMs > 0) {
      await new Promise((r) => setTimeout(r, recoveryDelayMs));
    }
    const postCheck = await checkKieCredit(key, { fetcher, timeoutMs: 10000 });
    if (
      postCheck.ok &&
      postCheck.credit < credit - 0.0001 &&
      postCheck.credit >= POST_PROBE_MIN_CREDIT
    ) {
      return {
        valid: true,
        status: 200,
        code: 'VALID',
        initialCredits: credit,
        remainingCredits: postCheck.credit,
      };
    }

    return {
      valid: false,
      status: 504,
      code: 'PROBE_TIMEOUT',
      credits: credit,
      error: `Batas waktu test generate text-to-text ke KIE berakhir (${err?.message || 'Timeout'}). Silakan coba lagi.`,
    };
  }
}

module.exports = {
  validateKieGateOne,
  checkKieCredit,
  buildCloneTrapMessage,
  REQUIRED_FULL_CREDIT,
};
