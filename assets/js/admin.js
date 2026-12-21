/**
 * Chris Lin — 站長管理引擎 (GitHub Authenticated Admin Engine)
 * -------------------------------------------------------------------
 * 安全性設計：
 * - 不在程式碼內硬寫任何密碼或金鑰。
 * - 透過 GitHub REST API 即時驗證輸入的 Personal Access Token (PAT)
 *   是否對 enzo-chrislin/enzoroom-linchris 具備實際寫入 (push) 權限。
 * - 只有通過驗證的管理者（Chris 本人）才能新增或刪除內容並直接同步至 GitHub。
 */
(function () {
  'use strict';

  const REPO_OWNER = 'enzo-chrislin';
  const REPO_NAME = 'enzoroom-linchris';
  const REPO_BRANCH = 'main';
  const DATA_FILE_PATH = 'assets/js/data.js';
  const STORAGE_KEY_TOKEN = 'chris-admin-gh-token';
  const STORAGE_KEY_USER = 'chris-admin-gh-user';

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

  function saveSession(token, username, rememberDevice) {
    try {
      clearSession();
      const store = rememberDevice ? localStorage : sessionStorage;
      store.setItem(STORAGE_KEY_TOKEN, token);
      store.setItem(STORAGE_KEY_USER, username);
    } catch (e) {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(STORAGE_KEY_TOKEN);
      sessionStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem(STORAGE_KEY_TOKEN);
      localStorage.removeItem(STORAGE_KEY_USER);
    } catch (e) {}
  }

  function isAdminLoggedIn() {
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

  /**
   * 驗證 Token 是否具備此 Repo 的真實寫入權限
   */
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
   * 將最新的 window.CHRIS_DATA 直接提交並同步至 GitHub
   */
  async function saveDataToGitHub(dataObj, commitMessage) {
    const token = getSavedToken();
    if (!token) throw new Error('尚未登入管理者身分，請先至站長管理頁驗證');

    // 先取得最新檔案 SHA 避免衝突
    const currentFile = await ghRequest(
      `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${DATA_FILE_PATH}?ref=${REPO_BRANCH}`,
      token
    );

    const contentBase64 = utf8ToBase64(serializeDataJs(dataObj));

    return ghRequest(`/repos/${REPO_OWNER}/${REPO_NAME}/contents/${DATA_FILE_PATH}`, token, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage || 'Update site content via Admin Console',
        content: contentBase64,
        sha: currentFile.sha,
        branch: REPO_BRANCH
      })
    });
  }

  /**
   * 上傳圖片檔至 GitHub Repo（例如 assets/images/2026-europe-honeymoon/xxx.jpg）
   */
  async function uploadImageToGitHub(file, targetPath, commitMessage) {
    const token = getSavedToken();
    if (!token) throw new Error('尚未登入管理者身分');

    const buffer = await file.arrayBuffer();
    const contentBase64 = arrayBufferToBase64(buffer);

    let existingSha = undefined;
    try {
      const existing = await ghRequest(
        `/repos/${REPO_OWNER}/${REPO_NAME}/contents/${targetPath}?ref=${REPO_BRANCH}`,
        token
      );
      existingSha = existing.sha;
    } catch (e) {
      // 新檔案不需要 sha
    }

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
    isAdminLoggedIn,
    getSavedToken,
    getSavedUser,
    saveSession,
    clearSession,
    verifyAdminToken,
    saveDataToGitHub,
    uploadImageToGitHub,
    extractYouTubeId,
    sanitizeFilename
  };
})();
