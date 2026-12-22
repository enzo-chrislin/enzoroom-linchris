/**
 * Chris Lin (enzoroom.com) — Cloudflare Workers Admin API
 * -------------------------------------------------------------------
 * 與 enzo.com.tw 相同的純密碼登入後台架構：
 * 請於 Cloudflare Workers「設定 → 變數和機密」新增兩組執行階段變數：
 *   1. ADMIN_PASSWORD  — 你自訂的後台管理員登入密碼
 *   2. GITHUB_TOKEN    — 具備 enzo-chrislin/enzoroom-linchris Contents 讀寫權限的 GitHub Token
 */

const COOKIE_NAME = 'chris_admin_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 天
const DATA_FILE_PATH = 'assets/js/data.js';

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  });
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  });
  return out;
}

async function hmacSign(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a, b) {
  const aa = String(a || '');
  const bb = String(b || '');
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) {
    diff |= aa.charCodeAt(i) ^ bb.charCodeAt(i);
  }
  return diff === 0;
}

async function createSessionToken(secret) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = `admin.${exp}`;
  const sig = await hmacSign(secret, payload);
  return `${payload}.${sig}`;
}

async function verifySessionToken(secret, token) {
  if (!secret || !token) return false;
  const parts = String(token).split('.');
  if (parts.length !== 3 || parts[0] !== 'admin') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const expected = await hmacSign(secret, `${parts[0]}.${parts[1]}`);
  return constantTimeEqual(expected, parts[2]);
}

function sessionCookieHeader(token, maxAge) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function getSigningSecret(env) {
  return `${env.ADMIN_PASSWORD || ''}::${env.GITHUB_TOKEN || ''}::enzoroom`;
}

async function isAuthenticated(request, env) {
  if (!env.ADMIN_PASSWORD || !env.GITHUB_TOKEN) return false;
  const cookies = parseCookies(request.headers.get('Cookie'));
  return verifySessionToken(getSigningSecret(env), cookies[COOKIE_NAME]);
}

function getGithubToken(env) {
  return String(env.GITHUB_TOKEN || '')
    .trim()
    .replace(/^(?:Bearer|token)\s+/i, '');
}

async function ghFetch(env, path, options = {}) {
  const token = getGithubToken(env);
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'enzoroom-linchris-worker',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    }
  });
  if (!res.ok) {
    let msg = `GitHub API Error (${res.status})`;
    try {
      const body = await res.json();
      if (body && body.message) msg = body.message;
    } catch (e) {}
    if (res.status === 401) {
      msg = `${msg}（Cloudflare Workers 的 GITHUB_TOKEN 無效或已過期，請重新產生並更新後再試）`;
    }
    throw new Error(msg);
  }
  return res.json();
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const owner = env.GITHUB_OWNER || 'enzo-chrislin';
    const repo = env.GITHUB_REPO || 'enzoroom-linchris';
    const branch = env.GITHUB_BRANCH || 'main';

    // 1. Login Status & Password Verification
    if (url.pathname === '/api/admin/login') {
      const configured = {
        adminPassword: Boolean(env.ADMIN_PASSWORD),
        githubToken: Boolean(env.GITHUB_TOKEN)
      };

      if (request.method === 'GET') {
        const authenticated = await isAuthenticated(request, env);
        return jsonResponse({ authenticated, configured, user: authenticated ? 'Chris Lin' : '' });
      }

      if (request.method === 'POST') {
        if (!configured.adminPassword || !configured.githubToken) {
          return jsonResponse(
            {
              error: '尚未完成 Cloudflare Workers 執行階段變數設定（需設定 ADMIN_PASSWORD 與 GITHUB_TOKEN）',
              configured
            },
            500
          );
        }

        let body = {};
        try {
          body = await request.json();
        } catch (e) {}

        if (!constantTimeEqual(String(body.password || ''), String(env.ADMIN_PASSWORD))) {
          return jsonResponse({ error: '管理員密碼錯誤，請重新輸入' }, 401);
        }

        const token = await createSessionToken(getSigningSecret(env));
        return jsonResponse(
          { authenticated: true, user: 'Chris Lin' },
          200,
          { 'Set-Cookie': sessionCookieHeader(token, SESSION_TTL_SEC) }
        );
      }
    }

    // 2. Logout
    if (url.pathname === '/api/admin/logout' && request.method === 'POST') {
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': sessionCookieHeader('', 0) }
      );
    }

    // 3. Save Updated data.js to GitHub
    if (url.pathname === '/api/admin/data' && request.method === 'PUT') {
      if (!(await isAuthenticated(request, env))) {
        return jsonResponse({ error: '未登入或登入已逾時，請重新輸入管理員密碼' }, 401);
      }

      try {
        const body = await request.json();
        const jsSource = String(body.jsSource || '');
        const message = String(body.message || 'Update site content via Admin Console');
        if (!jsSource.includes('window.CHRIS_DATA')) {
          return jsonResponse({ error: '資料格式無效' }, 400);
        }

        const current = await ghFetch(
          env,
          `/repos/${owner}/${repo}/contents/${DATA_FILE_PATH}?ref=${branch}`
        );

        await ghFetch(env, `/repos/${owner}/${repo}/contents/${DATA_FILE_PATH}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message,
            content: utf8ToBase64(jsSource),
            sha: current.sha,
            branch
          })
        });

        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ error: err.message || '寫入 GitHub 失敗' }, 500);
      }
    }

    // 4. Upload Image to GitHub
    if (url.pathname === '/api/admin/upload' && request.method === 'POST') {
      if (!(await isAuthenticated(request, env))) {
        return jsonResponse({ error: '未登入或登入已逾時，請重新輸入管理員密碼' }, 401);
      }

      try {
        const body = await request.json();
        const targetPath = String(body.path || '').replace(/^\/+/, '');
        const contentBase64 = String(body.contentBase64 || '');
        const message = String(body.message || `Upload ${targetPath} via Admin Console`);

        if (!targetPath.startsWith('assets/images/') || !contentBase64) {
          return jsonResponse({ error: '上傳路徑或圖片資料無效' }, 400);
        }

        let existingSha;
        try {
          const existing = await ghFetch(
            env,
            `/repos/${owner}/${repo}/contents/${targetPath}?ref=${branch}`
          );
          existingSha = existing.sha;
        } catch (e) {}

        const payload = { message, content: contentBase64, branch };
        if (existingSha) payload.sha = existingSha;

        await ghFetch(env, `/repos/${owner}/${repo}/contents/${targetPath}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        return jsonResponse({ ok: true, path: targetPath });
      } catch (err) {
        return jsonResponse({ error: err.message || '圖片上傳失敗' }, 500);
      }
    }

    // Static assets fallback
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  }
};
