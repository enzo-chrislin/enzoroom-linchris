/**
 * Chris Lin — 站長管理引擎
 * -------------------------------------------------------------------
 * 支援兩種安全模式（優先使用與 enzo.com.tw 相同的 Cloudflare Workers 純密碼模式）：
 * 1. Worker 密碼模式：輸入管理員密碼 → 由 /api/admin/login 驗證並核發 HttpOnly Cookie，
 *    所有新增、編輯、刪除、圖片上傳都由 Cloudflare Workers 端安全代為同步至 GitHub。
 * 2. GitHub Token 備援模式：若尚未部署 Cloudflare Workers（純 GitHub Pages 環境），
 *    仍可展開下方選項直接以 GitHub Personal Access Token 登入操作。
 */
(function () {
  'use strict';

  const REPO_OWNER = 'enzo-chrislin';
  const REPO_NAME = 'enzoroom-linchris';
  const REPO_BRANCH = 'main';
  const DATA_FILE_PATH = 'assets/js/data.js';
  const STORAGE_KEY_TOKEN = 'chris-admin-gh-token';
  const STORAGE_KEY_USER = 'chris-admin-gh-user';
  const STORAGE_KEY_MODE = 'chris-admin-auth-mode';

  function getAuthMode() {
    try {
      return sessionStorage.getItem(STORAGE_KEY_MODE) || localStorage.getItem(STORAGE_KEY_MODE) || '';
    } catch (e) {
      return '';
    }
  }

  function getSavedToken() {
    try {
      return sessionStorage.getItem(STORAGE_KEY_TOKEN) || localStorage.getItem(STORAGE_KEY_TOKEN) || '';
    } catch (e) {
      return '';
    }
  }

  function getSavedUser() {
    try {
      return sessionStorage.getItem(STORAGE_KEY_USER) || localStorage.getItem(STORAGE_KEY_USER) || '';
    } catch (e) {
      return '';
    }
  }

  function saveWorkerSession(username) {
    try {
      clearLocalSession();
      localStorage.setItem(STORAGE_KEY_MODE, 'worker');
      localStorage.setItem(STORAGE_KEY_USER, username || 'Chris Lin');
    } catch (e) {}
  }

  function saveSession(token, username, rememberDevice) {
    try {
      clearLocalSession();
      const store = rememberDevice ? localStorage : sessionStorage;
      store.setItem(STORAGE_KEY_MODE, 'token');
      store.setItem(STORAGE_KEY_TOKEN, token);
      store.setItem(STORAGE_KEY_USER, username);
    } catch (e) {}
  }

  function clearLocalSession() {
    try {
      [sessionStorage, localStorage].forEach((store) => {
        store.removeItem(STORAGE_KEY_MODE);
        store.removeItem(STORAGE_KEY_TOKEN);
        store.removeItem(STORAGE_KEY_USER);
      });
    } catch (e) {}
  }

  async function clearSession() {
    const mode = getAuthMode();
    clearLocalSession();
    if (mode === 'worker') {
      try {
        await fetch('/api/admin/logout', { method: 'POST' });
      } catch (e) {}
    }
  }

  function isAdminLoggedIn() {
    const mode = getAuthMode();
    if (mode === 'worker') return true;
    return Boolean(getSavedToken());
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

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function serializeDataJs(dataObj) {
    const header =
      '/**\n' +
      ' * Chris Lin 個人生活部落格 — 內容資料檔\n' +
      ' * ---------------------------------------------------------\n' +
      ' * 由站長管理後台或手動維護，更新推送至 GitHub 即可自動同步全站。\n' +
      ' */\n\n' +
      'window.CHRIS_DATA = ';
    return `${header}${JSON.stringify(dataObj, null, 2)};\n`;
  }

  /**
   * 偵測 Cloudflare Workers 後端登入狀態（與 enzo.com.tw 相同端點 /api/admin/login）
   */
  async function checkWorkerAuth() {
    try {
      const res = await fetch('/api/admin/login', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return { available: false, authenticated: false };
      }
      const payload = await res.json();
      if (payload.authenticated) {
        saveWorkerSession(payload.user || 'Chris Lin');
      } else if (getAuthMode() === 'worker') {
        clearLocalSession();
      }
      return {
        available: true,
        authenticated: Boolean(payload.authenticated),
        configured: payload.configured || { adminPassword: false, githubToken: false },
        user: payload.user || 'Chris Lin'
      };
    } catch (e) {
      return { available: false, authenticated: false };
    }
  }

  /**
   * 使用管理員密碼登入（Cloudflare Workers /api/admin/login）
   */
  async function loginWithPassword(password) {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: String(password || '') })
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('目前網站尚未部署至 Cloudflare Workers，請先連結 Cloudflare Workers（或展開下方使用 GitHub Token 備援登入）。');
    }

    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.error || '登入失敗，請確認管理員密碼');
    }

    saveWorkerSession(payload.user || 'Chris Lin');
    return { login: payload.user || 'Chris Lin' };
  }

  async function ghRequest(endpoint, token, options = {}) {
    const res = await fetch(`https://api.github.com${endpoint}`, {
      ...options,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      let msg = `GitHub API 錯誤 (${res.status})`;
      try {
        const body = await res.json();
        if (body && body.message) msg = body.message;
      } catch (e) {}
      throw new Error(msg);
    }
    return res.json();
  }

  async function verifyAdminToken(token) {
    const clean = String(token || '').trim();
    if (!clean) throw new Error('請輸入 GitHub Token');

    const [user, repo] = await Promise.all([
      ghRequest('/user', clean),
      ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}`, clean)
    ]);

    if (!repo.permissions || !repo.permissions.push) {
      throw new Error('此 Token 沒有此網站儲存庫的寫入（Contents: Read & Write）權限');
    }

    return {
      login: user.login || REPO_OWNER,
      name: user.name || user.login || 'Chris Lin'
    };
  }

  async function saveDataToGitHub(dataObj, commitMessage) {
    const jsSource = serializeDataJs(dataObj);

    if (getAuthMode() === 'worker') {
      const res = await fetch('/api/admin/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsSource,
          message: commitMessage || 'Update site content via Admin Console'
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 401) {
        clearLocalSession();
        throw new Error(payload.error || '登入已逾時，請重新輸入管理員密碼');
      }
      if (!res.ok) throw new Error(payload.error || '同步更新失敗');
      return payload;
    }

    const token = getSavedToken();
    if (!token) throw new Error('尚未登入管理者身分，請先至站長管理頁登入');

    const currentFile = await ghRequest(
      `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${DATA_FILE_PATH}?ref=${REPO_BRANCH}`,
      token
    );

    return ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}/contents/${DATA_FILE_PATH}`, token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage || 'Update site content via Admin Console',
        content: utf8ToBase64(jsSource),
        sha: currentFile.sha,
        branch: REPO_BRANCH
      })
    });
  }

  async function uploadImageToGitHub(file, targetPath, commitMessage) {
    const buffer = await file.arrayBuffer();
    const contentBase64 = arrayBufferToBase64(buffer);

    if (getAuthMode() === 'worker') {
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: targetPath,
          contentBase64,
          message: commitMessage || `Upload image ${targetPath} via Admin Console`
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (res.status === 401) {
        clearLocalSession();
        throw new Error(payload.error || '登入已逾時，請重新輸入管理員密碼');
      }
      if (!res.ok) throw new Error(payload.error || '圖片上傳失敗');
      return targetPath;
    }

    const token = getSavedToken();
    if (!token) throw new Error('尚未登入管理者身分');

    let existingSha;
    try {
      const existing = await ghRequest(
        `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${targetPath}?ref=${REPO_BRANCH}`,
        token
      );
      existingSha = existing.sha;
    } catch (e) {}

    const payload = {
      message: commitMessage || `Upload image ${targetPath} via Admin Console`,
      content: contentBase64,
      branch: REPO_BRANCH
    };
    if (existingSha) payload.sha = existingSha;

    await ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}/contents/${targetPath}`, token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    return targetPath;
  }

  function extractYouTubeId(input) {
    const raw = String(input || '').trim();
    if (!raw) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const u = new URL(raw);
      if (u.hostname.includes('youtu.be')) {
        return u.pathname.replace('/', '').slice(0, 11);
      }
      if (u.searchParams.get('v')) {
        return u.searchParams.get('v').slice(0, 11);
      }
      const m = u.pathname.match(/\/(?:embed|shorts)\/([a-zA-Z0-9_-]{11})/);
      if (m) return m[1];
    } catch (e) {}
    return '';
  }

  function sanitizeFilename(name) {
    const extMatch = String(name || '').match(/(\.[a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : '.jpg';
    const base = String(name || 'photo')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return `${base || 'img'}-${Date.now().toString(36)}${ext}`;
  }

  window.CHRIS_ADMIN = {
    REPO_OWNER,
    REPO_NAME,
    getAuthMode,
    isAdminLoggedIn,
    getSavedToken,
    getSavedUser,
    saveSession,
    clearSession,
    checkWorkerAuth,
    loginWithPassword,
    verifyAdminToken,
    saveDataToGitHub,
    uploadImageToGitHub,
    extractYouTubeId,
    sanitizeFilename
  };
})();
