/**
 * Chris Lin — Multi-Page Nordic Lifestyle Blog App
 */
(function () {
  'use strict';

  const data = window.CHRIS_DATA;
  if (!data) return;

  const admin = window.CHRIS_ADMIN || null;
  const page = document.body.dataset.page || 'home';

  function isAdmin() {
    return Boolean(admin && admin.isAdminLoggedIn());
  }

  async function adminDeleteItem(kind, id, title, onDone) {
    if (!isAdmin()) {
      showToast('僅限管理者登入後操作');
      return;
    }
    if (!window.confirm(`確定要永久刪除「${title}」並同步至 GitHub 嗎？`)) return;

    const mapKey = { photo: 'photos', video: 'videos', food: 'foodSpots', post: 'posts' }[kind];
    if (!mapKey || !Array.isArray(data[mapKey])) return;

    const prevList = data[mapKey].slice();
    const idx = data[mapKey].findIndex((item) => item.id === id);
    if (idx < 0) return;

    data[mapKey].splice(idx, 1);
    showToast('正在同步刪除至 GitHub…');

    try {
      await admin.saveDataToGitHub(data, `Admin delete ${kind}: ${title}`);
      showToast('✓ 已永久刪除並推送至 GitHub（約 1 分鐘生效）');
      if (typeof onDone === 'function') onDone();
    } catch (err) {
      data[mapKey] = prevList;
      showToast(`刪除失敗：${err.message}`);
    }
  }

  function bindAdminDeleteButtons(root, onDone) {
    if (!isAdmin()) return;
    qsa('[data-admin-del-id]', root).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        adminDeleteItem(
          btn.dataset.adminDelKind,
          btn.dataset.adminDelId,
          btn.dataset.adminDelTitle || btn.dataset.adminDelId,
          onDone
        );
      });
    });
    qsa('[data-admin-edit-id]', root).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAdminEditModal(btn.dataset.adminEditKind, btn.dataset.adminEditId, onDone);
      });
    });
  }

  let adminEditModalEl = null;
  function ensureAdminEditModal() {
    if (adminEditModalEl) return adminEditModalEl;
    adminEditModalEl = document.createElement('div');
    adminEditModalEl.id = 'adminEditModal';
    adminEditModalEl.className = 'modal-backdrop';
    adminEditModalEl.setAttribute('aria-hidden', 'true');
    adminEditModalEl.setAttribute('role', 'dialog');
    adminEditModalEl.setAttribute('aria-modal', 'true');
    adminEditModalEl.setAttribute('aria-label', '編輯內容');
    adminEditModalEl.innerHTML = `
      <div class="modal-dialog admin-edit-dialog">
        <button type="button" class="modal-close" aria-label="關閉">✕</button>
        <span class="eyebrow" style="margin-bottom:6px;">ADMIN EDIT</span>
        <h3 id="adminEditHeading" style="margin:0 0 18px;font-family:var(--font-serif);font-size:1.5rem;">編輯內容</h3>
        <form id="adminEditForm" class="admin-form-grid"></form>
      </div>
    `;
    document.body.appendChild(adminEditModalEl);
    bindModalClose(adminEditModalEl);
    return adminEditModalEl;
  }

  function closeAdminEditModal() {
    if (!adminEditModalEl) return;
    adminEditModalEl.classList.remove('open');
    adminEditModalEl.setAttribute('aria-hidden', 'true');
    if (!qs('.modal-backdrop.open')) {
      document.body.style.overflow = '';
    }
  }

  function openAdminEditModal(kind, id, onDone) {
    if (!isAdmin()) {
      showToast('僅限管理者登入後編輯');
      return;
    }
    const mapKey = { photo: 'photos', video: 'videos', food: 'foodSpots', post: 'posts' }[kind];
    if (!mapKey || !Array.isArray(data[mapKey])) return;
    const item = data[mapKey].find((x) => x.id === id);
    if (!item) return;

    const modal = ensureAdminEditModal();
    const heading = qs('#adminEditHeading', modal);
    const form = qs('#adminEditForm', modal);

    if (kind === 'photo') {
      const albums = Array.isArray(data.albums) ? data.albums.filter((a) => a.category !== '全部') : [];
      const albumOptions = albums
        .map(
          (a) =>
            `<option value="${escapeHtml(a.category)}" ${a.category === item.category ? 'selected' : ''}>${escapeHtml(a.title)}</option>`
        )
        .join('');
      const hasCustomCat = !albums.some((a) => a.category === item.category);
      heading.textContent = '編輯照片資訊與內文';
      form.innerHTML = `
        <div class="form-row form-row-full">
          <label for="editTitle">照片標題 *</label>
          <input type="text" id="editTitle" class="admin-input" value="${escapeHtml(item.title)}" required />
        </div>
        <div class="form-row">
          <label for="editCategory">相簿 / 分類</label>
          <select id="editCategory" class="admin-input">
            ${albumOptions}
            ${hasCustomCat ? `<option value="${escapeHtml(item.category)}" selected>${escapeHtml(item.category)}</option>` : ''}
          </select>
        </div>
        <div class="form-row">
          <label for="editDate">拍攝日期</label>
          <input type="text" id="editDate" class="admin-input" value="${escapeHtml(item.date)}" />
        </div>
        <div class="form-row">
          <label for="editLocation">拍攝地點</label>
          <input type="text" id="editLocation" class="admin-input" value="${escapeHtml(item.location)}" />
        </div>
        <div class="form-row">
          <label for="editCamera">相機 / 參數</label>
          <input type="text" id="editCamera" class="admin-input" value="${escapeHtml(item.camera || '')}" />
        </div>
        <div class="form-row form-row-full">
          <label for="editCaption">照片內文 / 說明 *</label>
          <textarea id="editCaption" class="admin-input" rows="4" required>${escapeHtml(item.caption)}</textarea>
        </div>
        <div class="form-row form-row-full">
          <label for="editPhotoReplaceFile">替換這張照片（選填，留空保留原圖）</label>
          <input type="file" id="editPhotoReplaceFile" class="admin-input" accept="image/*" />
        </div>
        <div class="form-row-full modal-meta-actions">
          <button type="submit" class="btn btn-primary" id="adminEditSaveBtn">儲存變更並同步至 GitHub</button>
          <span class="admin-feedback" id="adminEditMsg"></span>
        </div>
      `;
    } else if (kind === 'video') {
      heading.textContent = '編輯影片資訊與內文';
      form.innerHTML = `
        <div class="form-row form-row-full">
          <label for="editTitle">影片標題 *</label>
          <input type="text" id="editTitle" class="admin-input" value="${escapeHtml(item.title)}" required />
        </div>
        <div class="form-row">
          <label for="editCategory">分類</label>
          <input type="text" id="editCategory" class="admin-input" value="${escapeHtml(item.category)}" />
        </div>
        <div class="form-row">
          <label for="editLocation">頻道 / 地點</label>
          <input type="text" id="editLocation" class="admin-input" value="${escapeHtml(item.location)}" />
        </div>
        <div class="form-row">
          <label for="editDate">日期</label>
          <input type="text" id="editDate" class="admin-input" value="${escapeHtml(item.date)}" />
        </div>
        <div class="form-row">
          <label for="editYtUrl">YouTube 網址或 ID</label>
          <input type="text" id="editYtUrl" class="admin-input" value="${escapeHtml(item.youtubeId || '')}" placeholder="貼上網址或 11 碼 ID" />
        </div>
        <div class="form-row form-row-full">
          <label for="editDesc">影片內文 / 簡介 *</label>
          <textarea id="editDesc" class="admin-input" rows="4" required>${escapeHtml(item.description)}</textarea>
        </div>
        <div class="form-row-full modal-meta-actions">
          <button type="submit" class="btn btn-primary" id="adminEditSaveBtn">儲存變更並同步至 GitHub</button>
          <span class="admin-feedback" id="adminEditMsg"></span>
        </div>
      `;
    } else if (kind === 'food') {
      const workingPhotos = (Array.isArray(item.photos) && item.photos.length
        ? item.photos
        : [{ src: item.photo, caption: item.name }]
      ).map((p) => (typeof p === 'string' ? { src: p, caption: item.name } : { ...p }));

      heading.textContent = '編輯美食店家資訊與照片';
      form.innerHTML = `
        <div class="form-row">
          <label for="editName">店家名稱 *</label>
          <input type="text" id="editName" class="admin-input" value="${escapeHtml(item.name)}" required />
        </div>
        <div class="form-row">
          <label for="editCategory">料理分類</label>
          <input type="text" id="editCategory" class="admin-input" value="${escapeHtml(item.category)}" />
        </div>
        <div class="form-row">
          <label for="editCity">城市</label>
          <input type="text" id="editCity" class="admin-input" value="${escapeHtml(item.city)}" />
        </div>
        <div class="form-row">
          <label for="editArea">區域</label>
          <input type="text" id="editArea" class="admin-input" value="${escapeHtml(item.area)}" />
        </div>
        <div class="form-row">
          <label for="editPrice">價位</label>
          <input type="text" id="editPrice" class="admin-input" value="${escapeHtml(item.price || '')}" />
        </div>
        <div class="form-row">
          <label for="editHours">營業時間</label>
          <input type="text" id="editHours" class="admin-input" value="${escapeHtml(item.hours || '')}" />
        </div>
        <div class="form-row">
          <label for="editAddress">完整地址</label>
          <input type="text" id="editAddress" class="admin-input" value="${escapeHtml(item.address || '')}" />
        </div>
        <div class="form-row">
          <label for="editTransport">交通與停車</label>
          <input type="text" id="editTransport" class="admin-input" value="${escapeHtml(item.transport || '')}" />
        </div>
        <div class="form-row">
          <label for="editMustOrder">必點推薦</label>
          <input type="text" id="editMustOrder" class="admin-input" value="${escapeHtml(item.mustOrder || '')}" />
        </div>
        <div class="form-row">
          <label for="editMapsUrl">Google Maps 連結</label>
          <input type="url" id="editMapsUrl" class="admin-input" value="${escapeHtml(item.googleMapsUrl || '')}" />
        </div>
        <div class="form-row form-row-full">
          <label for="editNote">個人食記心得 *</label>
          <textarea id="editNote" class="admin-input" rows="3" required>${escapeHtml(item.note)}</textarea>
        </div>
        <div class="form-row form-row-full">
          <label for="editTips">造訪小撇步</label>
          <textarea id="editTips" class="admin-input" rows="2">${escapeHtml(item.tips || '')}</textarea>
        </div>
        <div class="form-row form-row-full">
          <label>目前照片（可改圖說、移除舊照，第 1 張為主圖）</label>
          <div class="edit-photo-list" id="editFoodPhotosWrap"></div>
          <label for="editFoodNewPhotos" style="margin-top:4px;">＋ 新增圖片（可一次多選上傳，會自動加入這家店相片列）</label>
          <input type="file" id="editFoodNewPhotos" class="admin-input" accept="image/*" multiple />
        </div>
        <div class="form-row-full modal-meta-actions">
          <button type="submit" class="btn btn-primary" id="adminEditSaveBtn">儲存變更並同步至 GitHub</button>
          <span class="admin-feedback" id="adminEditMsg"></span>
        </div>
      `;

      const photosWrap = qs('#editFoodPhotosWrap', form);
      function renderFoodEditPhotos() {
        if (!photosWrap) return;
        if (!workingPhotos.length) {
          photosWrap.innerHTML = `<div style="grid-column:1/-1;font-size:0.8rem;color:var(--ink-muted);">目前沒有照片，請從下方選擇新圖片上傳。</div>`;
          return;
        }
        photosWrap.innerHTML = workingPhotos
          .map(
            (p, idx) => `
            <div class="edit-photo-card" data-edit-photo-idx="${idx}">
              <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.caption || '')}" />
              <button type="button" class="edit-photo-remove" data-remove-food-photo="${idx}" title="移除這張照片" aria-label="移除照片">✕</button>
              <input type="text" class="admin-input" data-food-photo-cap="${idx}" value="${escapeHtml(p.caption || '')}" placeholder="照片說明" />
              ${
                idx === 0
                  ? `<span style="font-size:0.72rem;color:var(--accent);font-weight:600;text-align:center;">★ 目前主圖</span>`
                  : `<button type="button" class="share-trigger" style="justify-content:center;font-size:0.72rem;padding:3px 8px;" data-promote-food-photo="${idx}">設為主圖</button>`
              }
            </div>
          `
          )
          .join('');

        qsa('[data-food-photo-cap]', photosWrap).forEach((inp) => {
          inp.addEventListener('input', () => {
            const i = Number(inp.dataset.foodPhotoCap);
            if (workingPhotos[i]) workingPhotos[i].caption = inp.value;
          });
        });
        qsa('[data-remove-food-photo]', photosWrap).forEach((btn) => {
          btn.addEventListener('click', () => {
            const i = Number(btn.dataset.removeFoodPhoto);
            workingPhotos.splice(i, 1);
            renderFoodEditPhotos();
          });
        });
        qsa('[data-promote-food-photo]', photosWrap).forEach((btn) => {
          btn.addEventListener('click', () => {
            const i = Number(btn.dataset.promoteFoodPhoto);
            if (i > 0 && workingPhotos[i]) {
              const [picked] = workingPhotos.splice(i, 1);
              workingPhotos.unshift(picked);
              renderFoodEditPhotos();
            }
          });
        });
      }
      renderFoodEditPhotos();
      form._workingFoodPhotos = workingPhotos;
    } else if (kind === 'post') {
      heading.textContent = '編輯生活隨筆';
      form.innerHTML = `
        <div class="form-row">
          <label for="editTitle">文章標題 *</label>
          <input type="text" id="editTitle" class="admin-input" value="${escapeHtml(item.title)}" required />
        </div>
        <div class="form-row">
          <label for="editCategory">文章分類</label>
          <input type="text" id="editCategory" class="admin-input" value="${escapeHtml(item.category)}" />
        </div>
        <div class="form-row form-row-full">
          <label for="editExcerpt">摘要 *</label>
          <input type="text" id="editExcerpt" class="admin-input" value="${escapeHtml(item.excerpt)}" required />
        </div>
        <div class="form-row form-row-full">
          <label for="editPostCoverFile">更換封面圖片（選填）</label>
          <input type="file" id="editPostCoverFile" class="admin-input" accept="image/*" />
        </div>
        <div class="form-row form-row-full">
          <label for="editContent">文章內文（換行分段）*</label>
          <textarea id="editContent" class="admin-input" rows="6" required>${escapeHtml((item.content || []).join('\n\n'))}</textarea>
        </div>
        <div class="form-row-full modal-meta-actions">
          <button type="submit" class="btn btn-primary" id="adminEditSaveBtn">儲存變更並同步至 GitHub</button>
          <span class="admin-feedback" id="adminEditMsg"></span>
        </div>
      `;
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      const saveBtn = qs('#adminEditSaveBtn', form);
      const msgEl = qs('#adminEditMsg', form);
      const snapshot = JSON.parse(JSON.stringify(item));

      saveBtn.disabled = true;
      if (msgEl) {
        msgEl.classList.remove('error');
        msgEl.textContent = '正在處理並同步至 GitHub…';
      }

      try {
        if (kind === 'photo') {
          const replaceInput = qs('#editPhotoReplaceFile', form);
          const replaceFile = replaceInput && replaceInput.files && replaceInput.files[0];
          if (replaceFile) {
            if (msgEl) msgEl.textContent = '正在上傳新照片…';
            const path = `assets/images/uploads/${admin.sanitizeFilename(replaceFile.name)}`;
            await admin.uploadImageToGitHub(replaceFile, path, `Replace photo: ${item.title}`);
            item.src = path;
          }
          item.title = qs('#editTitle', form).value.trim() || item.title;
          item.category = qs('#editCategory', form).value.trim() || item.category;
          const matchedAlbum = (data.albums || []).find((a) => a.category === item.category);
          if (matchedAlbum) item.albumId = matchedAlbum.id;
          item.date = qs('#editDate', form).value.trim() || item.date;
          item.location = qs('#editLocation', form).value.trim() || item.location;
          item.camera = qs('#editCamera', form).value.trim();
          item.caption = qs('#editCaption', form).value.trim();
        } else if (kind === 'video') {
          item.title = qs('#editTitle', form).value.trim() || item.title;
          item.category = qs('#editCategory', form).value.trim() || item.category;
          item.location = qs('#editLocation', form).value.trim() || item.location;
          item.date = qs('#editDate', form).value.trim() || item.date;
          const rawYt = qs('#editYtUrl', form).value.trim();
          if (rawYt) {
            const parsedId = admin.extractYouTubeId(rawYt);
            if (parsedId) {
              item.youtubeId = parsedId;
              item.thumbnail = `https://i.ytimg.com/vi/${parsedId}/hqdefault.jpg`;
            }
          }
          item.description = qs('#editDesc', form).value.trim();
        } else if (kind === 'food') {
          item.name = qs('#editName', form).value.trim() || item.name;
          item.category = qs('#editCategory', form).value.trim() || item.category;
          item.city = qs('#editCity', form).value.trim() || item.city;
          item.area = qs('#editArea', form).value.trim() || item.area;
          item.price = qs('#editPrice', form).value.trim();
          item.hours = qs('#editHours', form).value.trim();
          item.address = qs('#editAddress', form).value.trim();
          item.transport = qs('#editTransport', form).value.trim();
          item.mustOrder = qs('#editMustOrder', form).value.trim();
          const mapsUrlVal = qs('#editMapsUrl', form).value.trim();
          if (mapsUrlVal) item.googleMapsUrl = mapsUrlVal;
          item.note = qs('#editNote', form).value.trim();
          item.tips = qs('#editTips', form).value.trim();

          const currentPhotos = Array.isArray(form._workingFoodPhotos) ? form._workingFoodPhotos.slice() : [];
          const newFilesInput = qs('#editFoodNewPhotos', form);
          const newFiles = newFilesInput && newFilesInput.files ? Array.from(newFilesInput.files) : [];
          if (newFiles.length) {
            for (let i = 0; i < newFiles.length; i++) {
              if (msgEl) msgEl.textContent = `正在上傳第 ${i + 1} / ${newFiles.length} 張新照片…`;
              const path = `assets/images/uploads/${admin.sanitizeFilename(newFiles[i].name)}`;
              await admin.uploadImageToGitHub(newFiles[i], path, `Upload food photo for ${item.name}`);
              currentPhotos.push({ src: path, caption: item.name });
            }
          }
          if (currentPhotos.length) {
            item.photos = currentPhotos;
            item.photo = currentPhotos[0].src;
          }
        } else if (kind === 'post') {
          const coverInput = qs('#editPostCoverFile', form);
          const coverFile = coverInput && coverInput.files && coverInput.files[0];
          if (coverFile) {
            if (msgEl) msgEl.textContent = '正在上傳新封面圖…';
            const path = `assets/images/uploads/${admin.sanitizeFilename(coverFile.name)}`;
            await admin.uploadImageToGitHub(coverFile, path, `Upload post cover: ${item.title}`);
            item.cover = path;
          }
          item.title = qs('#editTitle', form).value.trim() || item.title;
          item.category = qs('#editCategory', form).value.trim() || item.category;
          item.excerpt = qs('#editExcerpt', form).value.trim();
          const paras = qs('#editContent', form)
            .value.split(/\n+/)
            .map((s) => s.trim())
            .filter(Boolean);
          if (paras.length) item.content = paras;
        }

        if (msgEl) msgEl.textContent = '正在儲存資料並推送至 GitHub…';
        const label = item.title || item.name || item.id;
        await admin.saveDataToGitHub(data, `Admin edit ${kind}: ${label}`);
        closeAdminEditModal();
        showToast('✓ 已儲存並同步至 GitHub（約 1 分鐘全站生效）');
        if (typeof onDone === 'function') onDone();
      } catch (err) {
        Object.assign(item, snapshot);
        if (msgEl) {
          msgEl.classList.add('error');
          msgEl.textContent = `儲存失敗：${err.message}`;
        }
      } finally {
        saveBtn.disabled = false;
      }
    };

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function initAdminFloatingRibbon() {
    if (page === 'admin' || !isAdmin()) return;
    const ribbon = document.createElement('div');
    ribbon.className = 'admin-floating-ribbon';
    ribbon.innerHTML = `
      <span class="admin-ribbon-dot" aria-hidden="true"></span>
      <span>管理模式（${escapeHtml(admin.getSavedUser() || 'Admin')}）</span>
      <a href="admin.html" class="read-link">後台新增</a>
      <button type="button" class="btn-danger-sm" id="ribbonLogoutBtn" style="padding:3px 10px;">登出</button>
    `;
    document.body.appendChild(ribbon);
    const logoutBtn = qs('#ribbonLogoutBtn', ribbon);
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await admin.clearSession();
        window.location.reload();
      });
    }
  }

  /* ---------- Utilities ---------- */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function qs(sel, root = document) {
    return root.querySelector(sel);
  }

  function qsa(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  /* ---------- Theme Toggle ---------- */
  function initTheme() {
    const toggle = qs('#themeToggle');
    const html = document.documentElement;

    function updateLabel(theme) {
      if (!toggle) return;
      const isDark = theme === 'dark';
      toggle.setAttribute('aria-pressed', String(isDark));
      toggle.setAttribute('aria-label', isDark ? '切換為淺色模式' : '切換為深色模式');
      const icon = qs('.theme-icon', toggle);
      const label = qs('.theme-label', toggle);
      if (icon) icon.textContent = isDark ? '☀' : '☾';
      if (label) label.textContent = isDark ? '淺色' : '夜間';
    }

    const current = html.getAttribute('data-theme') || 'light';
    updateLabel(current);

    if (toggle) {
      toggle.addEventListener('click', () => {
        const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        html.setAttribute('data-theme', next);
        try {
          localStorage.setItem('chris-theme', next);
        } catch (e) {}
        updateLabel(next);
      });
    }
  }

  /* ---------- Mobile Menu ---------- */
  function initMobileMenu() {
    const btn = qs('#menuToggle');
    const nav = qs('#navLinks');
    if (!btn || !nav) return;

    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? '✕' : '☰';
    });

    qsa('a', nav).forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.textContent = '☰';
      });
    });
  }

  /* ---------- Reveal on Scroll ---------- */
  function initReveal() {
    const targets = qsa('.reveal');
    if (!targets.length) return;
    if (!('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    targets.forEach((el) => observer.observe(el));
  }

  /* ---------- Shared Modals ---------- */
  function bindModalClose(backdrop, onClose) {
    if (!backdrop) return;
    const closeBtn = qs('.modal-close', backdrop);
    function close() {
      backdrop.classList.remove('open');
      backdrop.setAttribute('aria-hidden', 'true');
      if (!qs('.modal-backdrop.open')) {
        document.body.style.overflow = '';
      }
      if (typeof onClose === 'function') onClose();
    }
    if (closeBtn) closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && backdrop.classList.contains('open')) close();
    });
    return close;
  }

  /* ---------- Article Modal ---------- */
  function createArticleReader() {
    const modal = qs('#articleModal');
    if (!modal) return null;
    bindModalClose(modal);

    function openPost(postId) {
      const post = data.posts.find((p) => p.id === postId);
      if (!post) return;
      qs('#articleCover', modal).src = post.cover;
      qs('#articleCover', modal).alt = post.title;
      qs('#articleMeta', modal).innerHTML = `
        <span class="post-cat">${escapeHtml(post.category)}</span>
        <span>·</span>
        <span>${escapeHtml(post.date)}</span>
        <span>·</span>
        <span>${escapeHtml(post.readTime)}</span>
      `;
      qs('#articleTitle', modal).textContent = post.title;
      qs('#articleContent', modal).innerHTML = post.content
        .map((para) => `<p>${escapeHtml(para)}</p>`)
        .join('');
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    return { openPost };
  }

  /* ---------- Toast & Nordic Share Sheet ---------- */
  let toastTimer = null;
  function showToast(message) {
    let toast = qs('#nordicToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'nordicToast';
      toast.className = 'nordic-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  function buildShareUrl(pathWithHash) {
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (isHttp) {
      return new URL(pathWithHash, window.location.href).href;
    }
    return `https://enzoroom.com/${pathWithHash}`;
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {}
    document.body.removeChild(ta);
  }

  let shareModalEl = null;
  let currentSharePayload = null;

  function ensureShareModal() {
    if (shareModalEl) return shareModalEl;
    shareModalEl = document.createElement('div');
    shareModalEl.id = 'shareModal';
    shareModalEl.className = 'modal-backdrop';
    shareModalEl.setAttribute('aria-hidden', 'true');
    shareModalEl.setAttribute('role', 'dialog');
    shareModalEl.setAttribute('aria-modal', 'true');
    shareModalEl.setAttribute('aria-label', '分享內容選項');
    shareModalEl.innerHTML = `
      <div class="modal-dialog share-dialog">
        <button type="button" class="modal-close" aria-label="關閉">✕</button>
        <span class="eyebrow" style="margin-bottom:6px;">SHARE</span>
        <h3 style="margin:0;font-family:var(--font-serif);font-size:1.45rem;">分享這段生活紀錄</h3>
        <div class="share-preview">
          <img id="sharePreviewThumb" class="share-preview-thumb" src="" alt="" />
          <div>
            <div id="sharePreviewType" class="share-preview-type"></div>
            <div id="sharePreviewTitle" class="share-preview-title"></div>
          </div>
        </div>
        <div class="share-url-box">
          <input type="text" id="shareUrlInput" class="share-url-input" readonly aria-label="分享網址" />
          <button type="button" id="shareCopyBtn" class="share-copy-btn">複製連結</button>
        </div>
        <div class="share-options-grid" id="shareOptionsGrid"></div>
      </div>
    `;
    document.body.appendChild(shareModalEl);
    bindModalClose(shareModalEl);

    const copyBtn = qs('#shareCopyBtn', shareModalEl);
    const urlInput = qs('#shareUrlInput', shareModalEl);
    if (copyBtn && urlInput) {
      copyBtn.addEventListener('click', () => {
        copyToClipboard(urlInput.value).then(() => {
          showToast('✓ 已複製分享連結');
        });
      });
    }
    return shareModalEl;
  }

  function openShareSheet(payload) {
    const modal = ensureShareModal();
    currentSharePayload = payload;

    const thumbEl = qs('#sharePreviewThumb', modal);
    const typeEl = qs('#sharePreviewType', modal);
    const titleEl = qs('#sharePreviewTitle', modal);
    const urlInput = qs('#shareUrlInput', modal);
    const grid = qs('#shareOptionsGrid', modal);

    thumbEl.src = payload.thumb || 'assets/images/hero-lifestyle.jpg';
    thumbEl.alt = payload.title;
    typeEl.textContent = payload.typeLabel || 'CHRIS LIN';
    titleEl.textContent = payload.title;
    urlInput.value = payload.url;

    const shareText = `${payload.title}｜Chris Lin`;
    const encUrl = encodeURIComponent(payload.url);
    const encText = encodeURIComponent(shareText);
    const encThreads = encodeURIComponent(`${shareText}\n${payload.url}`);

    const options = [];
    if (typeof navigator.share === 'function') {
      options.push(
        `<button type="button" class="share-option-btn share-option-wide" id="shareNativeBtn">↗ 透過手機 / 系統原生分享</button>`
      );
    }

    options.push(
      `<a class="share-option-btn" href="https://social-plugins.line.me/lineit/share?url=${encUrl}&text=${encText}" target="_blank" rel="noopener">LINE 分享</a>`,
      `<a class="share-option-btn" href="https://www.facebook.com/sharer/sharer.php?u=${encUrl}" target="_blank" rel="noopener">Facebook</a>`,
      `<a class="share-option-btn" href="https://www.threads.net/intent/post?text=${encThreads}" target="_blank" rel="noopener">Threads</a>`,
      `<a class="share-option-btn" href="mailto:?subject=${encText}&body=${encThreads}">Email 寄送</a>`
    );

    if (payload.youtubeUrl) {
      options.push(
        `<a class="share-option-btn share-option-wide" href="${escapeHtml(payload.youtubeUrl)}" target="_blank" rel="noopener">▶ 前往 YouTube 原片</a>`
      );
    }

    grid.innerHTML = options.join('');

    const nativeBtn = qs('#shareNativeBtn', grid);
    if (nativeBtn) {
      nativeBtn.addEventListener('click', () => {
        navigator
          .share({
            title: shareText,
            text: payload.description || shareText,
            url: payload.url
          })
          .catch(() => {});
      });
    }

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function sharePhotoById(photoId) {
    const item = data.photos.find((p) => p.id === photoId);
    if (!item) return;
    openShareSheet({
      typeLabel: `PHOTO · ${item.category}`,
      title: item.title,
      description: item.caption,
      thumb: item.src,
      url: buildShareUrl(`photos.html#photo-${item.id}`)
    });
  }

  function shareVideoById(videoId) {
    const item = data.videos.find((v) => v.id === videoId);
    if (!item) return;
    openShareSheet({
      typeLabel: `VIDEO · ${item.category}`,
      title: item.title,
      description: item.description,
      thumb: item.thumbnail,
      url: buildShareUrl(`videos.html#video-${item.id}`),
      youtubeUrl: item.youtubeId ? `https://www.youtube.com/watch?v=${encodeURIComponent(item.youtubeId)}` : ''
    });
  }

  function shareFoodSpotById(spotId) {
    const spot = data.foodSpots.find((s) => s.id === spotId);
    if (!spot) return;
    openShareSheet({
      typeLabel: `FOOD MAP · ${spot.city} ${spot.area}`,
      title: spot.name,
      description: `${spot.mustOrder}｜${spot.note}`,
      thumb: spot.photo,
      url: buildShareUrl(`food-map.html#${spot.id}`)
    });
  }

  /* ---------- Photo Lightbox ---------- */
  function createPhotoLightbox() {
    const modal = qs('#lightboxModal');
    if (!modal) return null;
    bindModalClose(modal);

    let list = data.photos;
    let index = 0;

    function render() {
      const item = list[index];
      if (!item) return;
      const img = qs('#lightboxImg', modal);
      img.src = item.src;
      img.alt = item.title;
      qs('#lightboxTitle', modal).textContent = item.title;
      qs('#lightboxCaption', modal).textContent = item.caption;
      qs('#lightboxExif', modal).innerHTML = `
        <div>${escapeHtml(item.location)} · ${escapeHtml(item.date)}</div>
        <div>${escapeHtml(item.camera)}</div>
        <div style="margin-top:10px;">
          <button type="button" class="share-trigger" id="lightboxShareBtn">↗ 分享這張照片</button>
        </div>
      `;
      const shareBtn = qs('#lightboxShareBtn', modal);
      if (shareBtn) {
        shareBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          sharePhotoById(item.id);
        });
      }
    }

    function open(photoId, currentList) {
      list = currentList && currentList.length ? currentList : data.photos;
      const found = list.findIndex((p) => p.id === photoId);
      index = found >= 0 ? found : 0;
      render();
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    function step(delta) {
      if (!list.length) return;
      index = (index + delta + list.length) % list.length;
      render();
    }

    const prevBtn = qs('#lightboxPrev', modal);
    const nextBtn = qs('#lightboxNext', modal);
    if (prevBtn) prevBtn.addEventListener('click', () => step(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => step(1));

    document.addEventListener('keydown', (e) => {
      if (!modal.classList.contains('open')) return;
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });

    return { open };
  }

  /* ---------- Video Modal ---------- */
  function createVideoPlayer() {
    const modal = qs('#videoModal');
    if (!modal) return null;
    const stage = qs('#videoStage', modal);

    bindModalClose(modal, () => {
      if (stage) stage.innerHTML = '';
      window.dispatchEvent(new CustomEvent('chris-video-state', { detail: { playing: false } }));
    });

    function openVideo(videoId) {
      const item = data.videos.find((v) => v.id === videoId);
      if (!item) return;

      window.dispatchEvent(new CustomEvent('chris-video-state', { detail: { playing: true } }));

      if (item.youtubeId) {
        stage.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(
          item.youtubeId
        )}?autoplay=1&rel=0" title="${escapeHtml(
          item.title
        )}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      } else if (item.videoUrl) {
        stage.innerHTML = `<video src="${escapeHtml(item.videoUrl)}" controls autoplay playsinline></video>`;
      } else {
        stage.innerHTML = `
          <div class="video-placeholder">
            <img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" />
            <div class="video-placeholder-msg">
              <strong>範例影音預覽位</strong>
              <p>打開 <code>assets/js/data.js</code>，在對應影片填入 <code>youtubeId</code> 或本機 <code>videoUrl</code> 路徑，即可在此直接播放你的日常 Vlog。</p>
            </div>
          </div>
        `;
      }

      const infoBox = qs('.video-modal-info', modal);
      if (infoBox) {
        infoBox.innerHTML = `
          <div class="video-modal-head">
            <h3 id="videoModalTitle">${escapeHtml(item.title)}</h3>
            <button type="button" class="share-trigger" id="videoModalShareBtn">↗ 分享影片</button>
          </div>
          <p id="videoModalDesc">${escapeHtml(`${item.location} · ${item.date} · ${item.description}`)}</p>
        `;
        const shareBtn = qs('#videoModalShareBtn', infoBox);
        if (shareBtn) {
          shareBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            shareVideoById(item.id);
          });
        }
      }
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    return { openVideo };
  }

  /* ---------- Card Builders ---------- */
  function postCardHtml(post, linkToPage) {
    const attrs = linkToPage
      ? `data-href="journal.html#${escapeHtml(post.id)}"`
      : `data-post-id="${escapeHtml(post.id)}"`;
    return `
      <article class="post-card" ${attrs} tabindex="0" role="button">
        <div class="post-thumb">
          <img src="${escapeHtml(post.cover)}" alt="${escapeHtml(post.title)}" loading="lazy" />
        </div>
        <div>
          <div class="post-meta">
            <span class="post-cat">${escapeHtml(post.category)}</span>
            <span>·</span>
            <span>${escapeHtml(post.date)}</span>
            <span>·</span>
            <span>${escapeHtml(post.readTime)}</span>
          </div>
          <h3 class="post-title">${escapeHtml(post.title)}</h3>
          <p class="post-excerpt">${escapeHtml(post.excerpt)}</p>
          <div class="card-share-row" style="margin-top:8px;padding-top:8px;">
            <span class="read-link">閱讀全文 →</span>
            ${
              !linkToPage && isAdmin()
                ? `<div class="spot-action-group">
                    <button type="button" class="btn-edit-sm" data-admin-edit-kind="post" data-admin-edit-id="${escapeHtml(post.id)}">編輯</button>
                    <button type="button" class="btn-danger-sm" data-admin-del-kind="post" data-admin-del-id="${escapeHtml(post.id)}" data-admin-del-title="${escapeHtml(post.title)}">刪除</button>
                  </div>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
  }

  function photoCardHtml(photo) {
    return `
      <figure class="photo-card" data-photo-id="${escapeHtml(photo.id)}" tabindex="0" role="button">
        <div class="photo-frame">
          <img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.title)}" loading="lazy" />
        </div>
        <figcaption class="photo-info">
          <div class="photo-top">
            <h3 class="photo-title">${escapeHtml(photo.title)}</h3>
            <span class="photo-date">${escapeHtml(photo.date)}</span>
          </div>
          <div class="card-share-row">
            <span class="photo-loc">${escapeHtml(photo.location)}</span>
            <div class="spot-action-group">
              <button type="button" class="share-trigger" data-share-photo="${escapeHtml(photo.id)}" aria-label="分享 ${escapeHtml(photo.title)}">↗ 分享</button>
              ${
                isAdmin()
                  ? `<button type="button" class="btn-edit-sm" data-admin-edit-kind="photo" data-admin-edit-id="${escapeHtml(photo.id)}">編輯</button>
                     <button type="button" class="btn-danger-sm" data-admin-del-kind="photo" data-admin-del-id="${escapeHtml(photo.id)}" data-admin-del-title="${escapeHtml(photo.title)}">刪除</button>`
                  : ''
              }
            </div>
          </div>
        </figcaption>
      </figure>
    `;
  }

  function videoCardHtml(video) {
    return `
      <article class="video-card" data-video-id="${escapeHtml(video.id)}" tabindex="0" role="button">
        <div class="video-thumb">
          <img src="${escapeHtml(video.thumbnail)}" alt="${escapeHtml(video.title)}" loading="lazy" />
          <div class="video-play-badge"><span class="play-circle" aria-hidden="true">▶</span></div>
          <span class="video-duration">${escapeHtml(video.duration)}</span>
        </div>
        <div class="video-body">
          <div class="video-meta">
            <span class="video-cat">${escapeHtml(video.category)}</span>
            <span>${escapeHtml(video.date)}</span>
          </div>
          <h3 class="video-title">${escapeHtml(video.title)}</h3>
          <p class="video-desc">${escapeHtml(video.description)}</p>
          <div class="card-share-row">
            <span class="photo-loc">${escapeHtml(video.location)}</span>
            <div class="spot-action-group">
              <button type="button" class="share-trigger" data-share-video="${escapeHtml(video.id)}" aria-label="分享 ${escapeHtml(video.title)}">↗ 分享</button>
              ${
                isAdmin()
                  ? `<button type="button" class="btn-edit-sm" data-admin-edit-kind="video" data-admin-edit-id="${escapeHtml(video.id)}">編輯</button>
                     <button type="button" class="btn-danger-sm" data-admin-del-kind="video" data-admin-del-id="${escapeHtml(video.id)}" data-admin-del-title="${escapeHtml(video.title)}">刪除</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardShareButtons(root = document) {
    qsa('[data-share-photo]', root).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sharePhotoById(btn.dataset.sharePhoto);
      });
    });
    qsa('[data-share-video]', root).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        shareVideoById(btn.dataset.shareVideo);
      });
    });
  }

  /* ---------- Page: Home ---------- */
  function initHome() {
    const statPhotos = qs('#statPhotos');
    const statVideos = qs('#statVideos');
    const statSpots = qs('#statSpots');
    if (statPhotos) statPhotos.textContent = String(data.photos.length).padStart(2, '0');
    if (statVideos) statVideos.textContent = String(data.videos.length).padStart(2, '0');
    if (statSpots) statSpots.textContent = String(data.foodSpots.length).padStart(2, '0');

    const journalWrap = qs('#homeJournalGrid');
    if (journalWrap) {
      journalWrap.innerHTML = data.posts.slice(0, 2).map((p) => postCardHtml(p, true)).join('');
      qsa('[data-href]', journalWrap).forEach((card) => {
        const go = () => {
          window.location.href = card.dataset.href;
        };
        card.addEventListener('click', go);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        });
      });
    }

    const lightbox = createPhotoLightbox();
    const photoWrap = qs('#homePhotoGrid');
    if (photoWrap) {
      const previewPhotos = data.photos.slice(0, 3);
      photoWrap.innerHTML = previewPhotos.map(photoCardHtml).join('');
      bindCardShareButtons(photoWrap);
      bindAdminDeleteButtons(photoWrap, () => initHome());
      qsa('[data-photo-id]', photoWrap).forEach((card) => {
        const open = () => lightbox && lightbox.open(card.dataset.photoId, previewPhotos);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      });
    }

    const videoPlayer = createVideoPlayer();
    const videoWrap = qs('#homeVideoGrid');
    if (videoWrap) {
      videoWrap.innerHTML = data.videos.slice(0, 3).map(videoCardHtml).join('');
      bindCardShareButtons(videoWrap);
      bindAdminDeleteButtons(videoWrap, () => initHome());
      qsa('[data-video-id]', videoWrap).forEach((card) => {
        const open = () => videoPlayer && videoPlayer.openVideo(card.dataset.videoId);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      });
    }

    const foodWrap = qs('#homeFoodGrid');
    if (foodWrap) {
      foodWrap.innerHTML = data.foodSpots
        .slice(0, 3)
        .map(
          (spot) => `
          <a class="food-preview-card" href="food-map.html#${escapeHtml(spot.id)}">
            <div class="food-preview-thumb">
              <img src="${escapeHtml(spot.photo)}" alt="${escapeHtml(spot.name)}" loading="lazy" />
            </div>
            <div class="food-preview-body">
              <div class="spot-header">
                <h3 class="spot-name">${escapeHtml(spot.name)}</h3>
                <span class="spot-rating">★ ${spot.rating.toFixed(1)}</span>
              </div>
              <div class="spot-tags">
                <span class="spot-tag spot-tag-accent">${escapeHtml(spot.category)}</span>
                <span class="spot-tag">${escapeHtml(spot.city)} · ${escapeHtml(spot.area)}</span>
              </div>
              <p class="spot-note">${escapeHtml(spot.note)}</p>
              <span class="read-link" style="margin-top:auto;">在地圖上查看 →</span>
            </div>
          </a>
        `
        )
        .join('');
    }
  }

  /* ---------- Page: Journal ---------- */
  function initJournal() {
    const grid = qs('#journalGrid');
    const filterBar = qs('#journalFilters');
    const searchInput = qs('#journalSearch');
    const counter = qs('#journalCounter');
    const reader = createArticleReader();
    if (!grid) return;

    const categories = ['全部', ...new Set(data.posts.map((p) => p.category))];
    let activeCat = '全部';
    let keyword = '';

    if (filterBar) {
      filterBar.innerHTML = categories
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${c === '全部' ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join('');
      qsa('.filter-pill', filterBar).forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.dataset.cat;
          qsa('.filter-pill', filterBar).forEach((b) => b.classList.toggle('active', b === btn));
          render();
        });
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        keyword = e.target.value.trim().toLowerCase();
        render();
      });
    }

    function render() {
      const filtered = data.posts.filter((p) => {
        const matchCat = activeCat === '全部' || p.category === activeCat;
        const matchKey =
          !keyword ||
          p.title.toLowerCase().includes(keyword) ||
          p.excerpt.toLowerCase().includes(keyword) ||
          p.category.toLowerCase().includes(keyword);
        return matchCat && matchKey;
      });

      if (counter) counter.textContent = `共 ${filtered.length} 篇隨筆`;
      if (!filtered.length) {
        grid.innerHTML = `<div class="empty-state">找不到符合條件的文章，換個關鍵字試試看。</div>`;
        return;
      }

      grid.innerHTML = filtered.map((p) => postCardHtml(p, false)).join('');
      bindAdminDeleteButtons(grid, () => render());
      qsa('[data-post-id]', grid).forEach((card) => {
        const open = () => reader && reader.openPost(card.dataset.postId);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      });
    }

    render();

    const hashId = window.location.hash.replace('#', '');
    if (hashId && reader && data.posts.some((p) => p.id === hashId)) {
      reader.openPost(hashId);
    }
  }

  /* ---------- Page: Photos ---------- */
  function initPhotos() {
    const grid = qs('#photoGrid');
    const albumsGrid = qs('#albumsGrid');
    const filterBar = qs('#photoFilters');
    const counter = qs('#photoCounter');
    const lightbox = createPhotoLightbox();
    if (!grid) return;

    const categories = ['全部', ...new Set(data.photos.map((p) => p.category))];
    let activeCat = '全部';

    function setCategory(cat) {
      activeCat = cat;
      if (filterBar) {
        qsa('.filter-pill', filterBar).forEach((b) => b.classList.toggle('active', b.dataset.cat === activeCat));
      }
      if (albumsGrid) {
        qsa('.album-card', albumsGrid).forEach((c) => c.classList.toggle('active', c.dataset.cat === activeCat));
      }
      render();
    }

    if (albumsGrid && Array.isArray(data.albums) && data.albums.length) {
      albumsGrid.innerHTML = data.albums
        .map((album) => {
          const count =
            album.category === '全部'
              ? data.photos.length
              : data.photos.filter((p) => p.category === album.category).length;
          return `
            <article class="album-card ${album.category === activeCat ? 'active' : ''}" data-album-id="${escapeHtml(album.id)}" data-cat="${escapeHtml(album.category)}" tabindex="0" role="button">
              <div class="album-cover">
                <img src="${escapeHtml(album.cover)}" alt="${escapeHtml(album.title)}" loading="lazy" />
              </div>
              <div>
                <div class="album-badge">ALBUM · ${escapeHtml(album.location)}</div>
                <h2 class="album-title">${escapeHtml(album.title)}</h2>
                <p class="album-desc">${escapeHtml(album.description)}</p>
                <div class="album-meta">
                  <span>${count} 張相片</span>
                  <span class="read-link">檢視相簿 →</span>
                </div>
              </div>
            </article>
          `;
        })
        .join('');

      qsa('.album-card', albumsGrid).forEach((card) => {
        const activate = () => {
          setCategory(card.dataset.cat);
          grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        card.addEventListener('click', activate);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            activate();
          }
        });
      });
    }

    if (filterBar) {
      filterBar.innerHTML = categories
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${c === '全部' ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join('');
      qsa('.filter-pill', filterBar).forEach((btn) => {
        btn.addEventListener('click', () => setCategory(btn.dataset.cat));
      });
    }

    function render() {
      const filtered =
        activeCat === '全部' ? data.photos : data.photos.filter((p) => p.category === activeCat);
      if (counter) {
        counter.textContent =
          activeCat === '全部'
            ? `共 ${filtered.length} 張攝影紀錄`
            : `${activeCat} · ${filtered.length} 張相片`;
      }
      grid.innerHTML = filtered.map(photoCardHtml).join('');
      bindCardShareButtons(grid);
      bindAdminDeleteButtons(grid, () => render());
      qsa('[data-photo-id]', grid).forEach((card) => {
        const open = () => lightbox && lightbox.open(card.dataset.photoId, filtered);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      });
    }

    const hashId = window.location.hash.replace('#', '');
    let openPhotoId = null;
    if (hashId.startsWith('photo-')) {
      const pid = hashId.slice('photo-'.length);
      const targetPhoto = data.photos.find((p) => p.id === pid);
      if (targetPhoto) {
        activeCat = targetPhoto.category;
        openPhotoId = targetPhoto.id;
      }
    } else if (hashId && Array.isArray(data.albums)) {
      const targetAlbum = data.albums.find((a) => a.id === hashId);
      if (targetAlbum) activeCat = targetAlbum.category;
    }

    setCategory(activeCat);

    if (openPhotoId && lightbox) {
      const filtered = activeCat === '全部' ? data.photos : data.photos.filter((p) => p.category === activeCat);
      lightbox.open(openPhotoId, filtered);
    }
  }

  /* ---------- Page: Videos ---------- */
  function initVideos() {
    const featuredWrap = qs('#featuredVideo');
    const grid = qs('#videoGrid');
    const filterBar = qs('#videoFilters');
    const counter = qs('#videoCounter');
    const player = createVideoPlayer();
    if (!grid) return;

    if (featuredWrap && data.videos.length) {
      const top = data.videos[0];
      featuredWrap.innerHTML = `
        <div class="video-thumb">
          <img src="${escapeHtml(top.thumbnail)}" alt="${escapeHtml(top.title)}" />
          <div class="video-play-badge"><span class="play-circle" aria-hidden="true">▶</span></div>
          <span class="video-duration">${escapeHtml(top.duration)}</span>
        </div>
        <div>
          <span class="eyebrow">LATEST VLOG</span>
          <h2>${escapeHtml(top.title)}</h2>
          <p class="page-desc" style="margin-bottom:20px;">${escapeHtml(top.description)}</p>
          <div class="post-meta" style="margin-bottom:22px;">
            <span class="post-cat">${escapeHtml(top.category)}</span>
            <span>·</span>
            <span>${escapeHtml(top.location)}</span>
            <span>·</span>
            <span>${escapeHtml(top.date)}</span>
          </div>
          <div class="modal-meta-actions">
            <span class="btn btn-primary">播放這支影片 ▶</span>
            <button type="button" class="btn btn-ghost" data-share-video="${escapeHtml(top.id)}">↗ 分享影片</button>
          </div>
        </div>
      `;
      bindCardShareButtons(featuredWrap);
      featuredWrap.addEventListener('click', () => player && player.openVideo(top.id));
    }

    const categories = ['全部', ...new Set(data.videos.map((v) => v.category))];
    let activeCat = '全部';

    if (filterBar) {
      filterBar.innerHTML = categories
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${c === '全部' ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join('');
      qsa('.filter-pill', filterBar).forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.dataset.cat;
          qsa('.filter-pill', filterBar).forEach((b) => b.classList.toggle('active', b === btn));
          render();
        });
      });
    }

    function render() {
      const filtered =
        activeCat === '全部' ? data.videos : data.videos.filter((v) => v.category === activeCat);
      if (counter) counter.textContent = `共 ${filtered.length} 支影音紀錄`;
      grid.innerHTML = filtered.map(videoCardHtml).join('');
      bindCardShareButtons(grid);
      bindAdminDeleteButtons(grid, () => render());
      qsa('[data-video-id]', grid).forEach((card) => {
        const open = () => player && player.openVideo(card.dataset.videoId);
        card.addEventListener('click', open);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      });
    }

    render();

    const hashId = window.location.hash.replace('#', '');
    if (hashId.startsWith('video-') && player) {
      const vid = hashId.slice('video-'.length);
      if (data.videos.some((v) => v.id === vid)) {
        player.openVideo(vid);
      }
    }
  }

  /* ---------- Page: Food Map ---------- */
  function initFoodMap() {
    const listWrap = qs('#foodList');
    const catBar = qs('#foodCatFilters');
    const cityBar = qs('#foodCityFilters');
    const counter = qs('#foodCounter');
    const mapEl = qs('#foodMap');
    const googleWrap = qs('#googleMapWrap');
    const googleFrame = qs('#googleMapFrame');
    const openGoogleBtn = qs('#mapOpenGoogleBtn');
    const modeGoogleBtn = qs('#modeGoogleBtn');
    const modeOverviewBtn = qs('#modeOverviewBtn');
    if (!listWrap || !mapEl) return;

    const categories = ['全部', ...new Set(data.foodSpots.map((s) => s.category))];
    const cities = ['全部城市', ...new Set(data.foodSpots.map((s) => s.city))];
    let activeCat = '全部';
    let activeCity = '全部城市';
    let selectedId = data.foodSpots[0] ? data.foodSpots[0].id : null;
    let mapMode = 'google';

    let map = null;
    let markerLayer = null;
    const markersById = new Map();

    function ensureLeafletMap() {
      if (map || typeof window.L === 'undefined') return;
      map = window.L.map(mapEl, { scrollWheelZoom: false }).setView([24.25, 121.05], 7);
      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
      }).addTo(map);
      markerLayer = window.L.layerGroup().addTo(map);
    }

    function buildPinIcon(isActive) {
      return window.L.divIcon({
        className: 'nordic-pin-wrapper',
        html: `<div class="nordic-pin ${isActive ? 'active' : ''}"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
        popupAnchor: [0, -28]
      });
    }

    function getFiltered() {
      return data.foodSpots.filter((s) => {
        const okCat = activeCat === '全部' || s.category === activeCat;
        const okCity = activeCity === '全部城市' || s.city === activeCity;
        return okCat && okCity;
      });
    }

    function updateGoogleMap(spot) {
      if (!spot || !googleFrame) return;
      const embedUrl = `https://maps.google.com/maps?q=${spot.lat},${spot.lng}&hl=zh-TW&z=16&output=embed`;
      if (googleFrame.src !== embedUrl) {
        googleFrame.src = embedUrl;
      }
      if (openGoogleBtn) {
        openGoogleBtn.href = spot.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
        openGoogleBtn.textContent = `開啟「${spot.name}」Google Maps ↗`;
      }
    }

    function setMapMode(nextMode) {
      mapMode = nextMode;
      const isGoogle = mapMode === 'google';
      if (modeGoogleBtn) modeGoogleBtn.classList.toggle('active', isGoogle);
      if (modeOverviewBtn) modeOverviewBtn.classList.toggle('active', !isGoogle);
      if (googleWrap) googleWrap.classList.toggle('hidden', !isGoogle);
      mapEl.classList.toggle('hidden', isGoogle);

      if (!isGoogle) {
        ensureLeafletMap();
        renderMarkers(getFiltered(), true);
        if (map) {
          setTimeout(() => {
            map.invalidateSize();
            fitAllMarkers(getFiltered());
          }, 60);
        }
      }
    }

    function selectSpot(spotId, panMap = true) {
      selectedId = spotId;
      const target = data.foodSpots.find((s) => s.id === spotId);
      qsa('.spot-card', listWrap).forEach((card) => {
        const isMatch = card.dataset.spotId === spotId;
        card.classList.toggle('active', isMatch);
        if (isMatch && !panMap) {
          card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });

      if (target) {
        updateGoogleMap(target);
      }

      if (map) {
        markersById.forEach((marker, id) => {
          marker.setIcon(buildPinIcon(id === spotId));
        });
        const marker = markersById.get(spotId);
        if (target && marker && panMap && mapMode === 'overview') {
          map.flyTo([target.lat, target.lng], 14, { duration: 0.7 });
          marker.openPopup();
        }
      }
    }

    function fitAllMarkers(spots) {
      if (!map || !spots.length) return;
      if (spots.length === 1) {
        map.setView([spots[0].lat, spots[0].lng], 14);
        return;
      }
      const bounds = window.L.latLngBounds(spots.map((s) => [s.lat, s.lng]));
      map.fitBounds(bounds, { padding: [46, 46] });
    }

    function renderMarkers(spots, shouldFit) {
      if (!map || !markerLayer) return;
      markerLayer.clearLayers();
      markersById.clear();

      spots.forEach((spot) => {
        const marker = window.L.marker([spot.lat, spot.lng], {
          icon: buildPinIcon(spot.id === selectedId)
        });
        marker.bindPopup(`
          <div class="popup-box">
            <strong>${escapeHtml(spot.name)}</strong>
            <p>${escapeHtml(spot.city)} ${escapeHtml(spot.area)} · ★ ${spot.rating.toFixed(1)}<br/>必點：${escapeHtml(spot.mustOrder)}</p>
            <a href="${escapeHtml(spot.googleMapsUrl)}" target="_blank" rel="noopener">開啟 Google Maps 導航 ↗</a>
          </div>
        `);
        marker.on('click', () => selectSpot(spot.id, false));
        marker.addTo(markerLayer);
        markersById.set(spot.id, marker);
      });

      if (shouldFit) fitAllMarkers(spots);
    }

    function getSpotPhotos(spot) {
      if (Array.isArray(spot.photos) && spot.photos.length) {
        return spot.photos.map((item) =>
          typeof item === 'string' ? { src: item, caption: spot.name } : item
        );
      }
      return [{ src: spot.photo, caption: spot.name }];
    }

    // Rich Food Detail Modal Controller
    const detailModal = qs('#foodDetailModal');
    let detailSpot = null;
    let detailPhotoIdx = 0;

    if (detailModal) {
      bindModalClose(detailModal);
      const prevBtn = qs('#foodGalleryPrev', detailModal);
      const nextBtn = qs('#foodGalleryNext', detailModal);
      if (prevBtn) prevBtn.addEventListener('click', () => stepDetailPhoto(-1));
      if (nextBtn) nextBtn.addEventListener('click', () => stepDetailPhoto(1));
      document.addEventListener('keydown', (e) => {
        if (!detailModal.classList.contains('open')) return;
        if (e.key === 'ArrowLeft') stepDetailPhoto(-1);
        if (e.key === 'ArrowRight') stepDetailPhoto(1);
      });
    }

    function renderDetailGallery() {
      if (!detailModal || !detailSpot) return;
      const photos = getSpotPhotos(detailSpot);
      const current = photos[detailPhotoIdx] || photos[0];
      const mainImg = qs('#foodDetailMainImg', detailModal);
      const captionEl = qs('#foodDetailCaption', detailModal);
      const thumbsEl = qs('#foodDetailThumbs', detailModal);

      if (mainImg) {
        mainImg.src = current.src;
        mainImg.alt = current.caption || detailSpot.name;
      }
      if (captionEl) {
        captionEl.textContent = `${detailPhotoIdx + 1} / ${photos.length} · ${current.caption || detailSpot.name}`;
      }
      if (thumbsEl) {
        thumbsEl.innerHTML = photos
          .map(
            (p, idx) => `
            <button type="button" class="food-detail-thumb ${idx === detailPhotoIdx ? 'active' : ''}" data-thumb-idx="${idx}" aria-label="切換第 ${idx + 1} 張照片">
              <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.caption || detailSpot.name)}" />
            </button>
          `
          )
          .join('');
        qsa('[data-thumb-idx]', thumbsEl).forEach((btn) => {
          btn.addEventListener('click', () => {
            detailPhotoIdx = Number(btn.dataset.thumbIdx);
            renderDetailGallery();
          });
        });
      }
    }

    function stepDetailPhoto(delta) {
      if (!detailSpot) return;
      const photos = getSpotPhotos(detailSpot);
      detailPhotoIdx = (detailPhotoIdx + delta + photos.length) % photos.length;
      renderDetailGallery();
    }

    function openFoodDetail(spotId, startIdx = 0) {
      const spot = data.foodSpots.find((s) => s.id === spotId);
      if (!spot || !detailModal) return;
      detailSpot = spot;
      detailPhotoIdx = startIdx;
      renderDetailGallery();

      const body = qs('#foodDetailBody', detailModal);
      const highlightsHtml = Array.isArray(spot.highlights)
        ? `<div class="spot-highlights">${spot.highlights
            .map((h) => `<span class="spot-highlight-chip">✦ ${escapeHtml(h)}</span>`)
            .join('')}</div>`
        : '';

      body.innerHTML = `
        <div class="spot-header" style="margin-bottom:8px;">
          <div>
            <span class="eyebrow" style="margin-bottom:6px;">${escapeHtml(spot.city)} · ${escapeHtml(spot.area)}</span>
            <h3 style="margin:0;font-family:var(--font-serif);font-size:1.65rem;">${escapeHtml(spot.name)}</h3>
          </div>
          <span class="spot-rating" style="font-size:1rem;">★ ${spot.rating.toFixed(1)}</span>
        </div>
        <div class="spot-tags" style="margin-bottom:14px;">
          <span class="spot-tag spot-tag-accent">${escapeHtml(spot.category)}</span>
          <span class="spot-tag">${escapeHtml(spot.price)}</span>
          <span class="spot-tag">造訪：${escapeHtml(spot.visitedDate)}</span>
        </div>
        ${highlightsHtml}
        <p style="margin:0 0 12px;color:var(--ink-secondary);font-size:0.95rem;line-height:1.85;">${escapeHtml(spot.note)}</p>
        ${
          spot.tips
            ? `<div class="food-tip-box"><strong>小撇步：</strong>${escapeHtml(spot.tips)}</div>`
            : ''
        }
        <div class="food-detail-info-grid">
          <div class="food-info-box"><span>地址 Address</span><strong>${escapeHtml(spot.address || '詳見 Google Maps')}</strong></div>
          <div class="food-info-box"><span>營業時間 Hours</span><strong>${escapeHtml(spot.hours || '依現場公告為準')}</strong></div>
          <div class="food-info-box"><span>必點推薦 Must Order</span><strong>${escapeHtml(spot.mustOrder)}</strong></div>
          <div class="food-info-box"><span>交通與停車 Access</span><strong>${escapeHtml(spot.transport || '點擊下方導航查看路線')}</strong></div>
        </div>
        <div class="modal-meta-actions">
          <a class="btn btn-primary" href="${escapeHtml(spot.googleMapsUrl)}" target="_blank" rel="noopener">開啟 Google Maps 導航 ↗</a>
          <button type="button" class="btn btn-ghost" id="foodDetailShareBtn">↗ 分享這家店</button>
        </div>
      `;

      const shareBtn = qs('#foodDetailShareBtn', body);
      if (shareBtn) {
        shareBtn.addEventListener('click', () => shareFoodSpotById(spot.id));
      }

      detailModal.classList.add('open');
      detailModal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }

    function render(shouldFit = true) {
      const spots = getFiltered();
      if (counter) counter.textContent = `收錄 ${spots.length} 間私藏好店`;

      if (spots.length && !spots.some((s) => s.id === selectedId)) {
        selectedId = spots[0].id;
      }

      if (!spots.length) {
        listWrap.innerHTML = `<div class="empty-state">這個分類目前還沒有收錄店家。</div>`;
      } else {
        listWrap.innerHTML = spots
          .map((spot) => {
            const photos = getSpotPhotos(spot).slice(0, 3);
            const stripHtml = photos
              .map(
                (p, idx) => `
                <div class="spot-photo-item" data-open-detail="${escapeHtml(spot.id)}" data-photo-idx="${idx}" title="${escapeHtml(p.caption || spot.name)}">
                  <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.caption || spot.name)}" loading="lazy" />
                </div>
              `
              )
              .join('');

            const highlightsHtml = Array.isArray(spot.highlights)
              ? `<div class="spot-highlights">${spot.highlights
                  .map((h) => `<span class="spot-highlight-chip">✦ ${escapeHtml(h)}</span>`)
                  .join('')}</div>`
              : '';

            return `
              <article class="spot-card ${spot.id === selectedId ? 'active' : ''}" data-spot-id="${escapeHtml(spot.id)}">
                <div class="spot-photo-strip">${stripHtml}</div>
                <div>
                  <div class="spot-header">
                    <h3 class="spot-name">${escapeHtml(spot.name)}</h3>
                    <span class="spot-rating">★ ${spot.rating.toFixed(1)}</span>
                  </div>
                  <div class="spot-tags">
                    <span class="spot-tag spot-tag-accent">${escapeHtml(spot.category)}</span>
                    <span class="spot-tag">${escapeHtml(spot.city)} · ${escapeHtml(spot.area)}</span>
                    <span class="spot-tag">${escapeHtml(spot.price)}</span>
                  </div>
                  ${highlightsHtml}
                  <p class="spot-note">${escapeHtml(spot.note)}</p>
                  <div class="spot-details-meta">
                    <div class="spot-meta-line"><span class="spot-meta-key">必點</span><span>${escapeHtml(spot.mustOrder)}</span></div>
                    ${spot.address ? `<div class="spot-meta-line"><span class="spot-meta-key">地址</span><span>${escapeHtml(spot.address)}</span></div>` : ''}
                    ${spot.hours ? `<div class="spot-meta-line"><span class="spot-meta-key">時間</span><span>${escapeHtml(spot.hours)}</span></div>` : ''}
                    ${spot.transport ? `<div class="spot-meta-line"><span class="spot-meta-key">交通</span><span>${escapeHtml(spot.transport)}</span></div>` : ''}
                  </div>
                  <div class="spot-actions-bar">
                    <div class="spot-action-group">
                      <button type="button" class="spot-detail-btn" data-open-detail="${escapeHtml(spot.id)}" data-photo-idx="0">完整資訊與 ${photos.length} 張照</button>
                      <button type="button" class="share-trigger" data-share-food="${escapeHtml(spot.id)}">↗ 分享</button>
                      ${
                        isAdmin()
                          ? `<button type="button" class="btn-edit-sm" data-admin-edit-kind="food" data-admin-edit-id="${escapeHtml(spot.id)}">編輯</button>
                             <button type="button" class="btn-danger-sm" data-admin-del-kind="food" data-admin-del-id="${escapeHtml(spot.id)}" data-admin-del-title="${escapeHtml(spot.name)}">刪除</button>`
                          : ''
                      }
                    </div>
                    <a class="spot-map-link" href="${escapeHtml(spot.googleMapsUrl)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Google Maps ↗</a>
                  </div>
                </div>
              </article>
            `;
          })
          .join('');

        qsa('.spot-card', listWrap).forEach((card) => {
          card.addEventListener('click', () => selectSpot(card.dataset.spotId, true));
        });
        qsa('[data-open-detail]', listWrap).forEach((el) => {
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            selectSpot(el.dataset.openDetail, true);
            openFoodDetail(el.dataset.openDetail, Number(el.dataset.photoIdx || 0));
          });
        });
        qsa('[data-share-food]', listWrap).forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            shareFoodSpotById(btn.dataset.shareFood);
          });
        });
        bindAdminDeleteButtons(listWrap, () => render(true));
      }

      const activeSpot = spots.find((s) => s.id === selectedId) || spots[0];
      if (activeSpot) updateGoogleMap(activeSpot);
      renderMarkers(spots, shouldFit);
    }

    if (modeGoogleBtn) modeGoogleBtn.addEventListener('click', () => setMapMode('google'));
    if (modeOverviewBtn) modeOverviewBtn.addEventListener('click', () => setMapMode('overview'));

    if (catBar) {
      catBar.innerHTML = categories
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${c === '全部' ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join('');
      qsa('.filter-pill', catBar).forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCat = btn.dataset.cat;
          qsa('.filter-pill', catBar).forEach((b) => b.classList.toggle('active', b === btn));
          render(true);
        });
      });
    }

    if (cityBar) {
      cityBar.innerHTML = cities
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${c === '全部城市' ? 'active' : ''}" data-city="${escapeHtml(c)}">${escapeHtml(c)}</button>`
        )
        .join('');
      qsa('.filter-pill', cityBar).forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCity = btn.dataset.city;
          qsa('.filter-pill', cityBar).forEach((b) => b.classList.toggle('active', b === btn));
          render(true);
        });
      });
    }

    const hashId = window.location.hash.replace('#', '');
    if (hashId && data.foodSpots.some((s) => s.id === hashId)) {
      selectedId = hashId;
    }

    render(true);
  }

  /* ---------- Page: About ---------- */
  function initAbout() {
    const counts = qs('#aboutCounts');
    if (counts) {
      counts.innerHTML = `
        <div><span class="stat-num">${String(data.posts.length).padStart(2, '0')}</span><span class="stat-label">生活隨筆</span></div>
        <div><span class="stat-num">${String(data.photos.length).padStart(2, '0')}</span><span class="stat-label">攝影相片</span></div>
        <div><span class="stat-num">${String(data.foodSpots.length).padStart(2, '0')}</span><span class="stat-label">美食地標</span></div>
      `;
    }
  }

  /* ---------- Global Floating Background Music Player (Multi-Track) ---------- */
  const DEFAULT_BGM_TRACKS = [
    {
      id: 'nordic-breeze',
      title: 'Nordic Breeze',
      subtitle: '北歐微風吉他',
      icon: '🌿',
      preset: 'nordic-breeze',
      audioUrl: '',
      enabled: true
    },
    {
      id: 'soft-piano',
      title: 'Soft Piano',
      subtitle: '靜謐北歐鋼琴',
      icon: '🎹',
      preset: 'soft-piano',
      audioUrl: '',
      enabled: true
    },
    {
      id: 'lofi-cafe',
      title: 'Lo-Fi Café',
      subtitle: '微醺咖啡館',
      icon: '☕',
      preset: 'lofi-cafe',
      audioUrl: '',
      enabled: true
    },
    {
      id: 'rain-window',
      title: 'Rain & Window',
      subtitle: '窗邊細雨氛圍',
      icon: '🌧️',
      preset: 'rain-window',
      audioUrl: '',
      enabled: true
    },
    {
      id: 'music-box',
      title: 'Music Box',
      subtitle: '溫柔八音盒',
      icon: '✨',
      preset: 'music-box',
      audioUrl: '',
      enabled: true
    }
  ];

  function ensureBgmConfig() {
    if (!data.bgm || typeof data.bgm !== 'object') {
      data.bgm = {
        title: 'Nordic Breeze',
        subtitle: '北歐微風吉他',
        audioUrl: '',
        defaultVolume: 0.35,
        defaultTrackId: 'nordic-breeze',
        tracks: DEFAULT_BGM_TRACKS.map((t) => ({ ...t }))
      };
    }
    if (!Array.isArray(data.bgm.tracks) || !data.bgm.tracks.length) {
      data.bgm.tracks = DEFAULT_BGM_TRACKS.map((t) => ({ ...t }));
      if (data.bgm.audioUrl) {
        data.bgm.tracks.unshift({
          id: 'custom-legacy',
          title: data.bgm.title || 'Custom Music',
          subtitle: data.bgm.subtitle || '自訂背景音樂',
          icon: '🎵',
          preset: 'custom',
          audioUrl: data.bgm.audioUrl,
          enabled: true
        });
        data.bgm.defaultTrackId = 'custom-legacy';
      }
    }
    if (!data.bgm.defaultTrackId) {
      const firstEnabled = data.bgm.tracks.find((t) => t.enabled !== false) || data.bgm.tracks[0];
      data.bgm.defaultTrackId = firstEnabled ? firstEnabled.id : 'nordic-breeze';
    }
    if (typeof data.bgm.defaultVolume !== 'number' || Number.isNaN(data.bgm.defaultVolume)) {
      data.bgm.defaultVolume = 0.35;
    }
    return data.bgm;
  }

  function initBgmPlayer() {
    const cfg = ensureBgmConfig();

    function getEnabledTracks() {
      const list = (cfg.tracks || []).filter((t) => t.enabled !== false);
      return list.length ? list : DEFAULT_BGM_TRACKS;
    }

    function resolveInitialTrackId() {
      const enabled = getEnabledTracks();
      let savedId = '';
      try {
        savedId = localStorage.getItem('chris-bgm-track') || '';
      } catch (e) {}
      if (savedId && enabled.some((t) => t.id === savedId)) return savedId;
      if (cfg.defaultTrackId && enabled.some((t) => t.id === cfg.defaultTrackId)) return cfg.defaultTrackId;
      return enabled[0].id;
    }

    let savedEnabled = false;
    let savedVolume = typeof cfg.defaultVolume === 'number' ? cfg.defaultVolume : 0.35;
    try {
      savedEnabled = localStorage.getItem('chris-bgm-enabled') === 'true';
      const v = parseFloat(localStorage.getItem('chris-bgm-volume'));
      if (!Number.isNaN(v) && v >= 0 && v <= 1) savedVolume = v;
    } catch (e) {}

    let currentTrackId = resolveInitialTrackId();
    function getCurrentTrack() {
      const all = cfg.tracks || DEFAULT_BGM_TRACKS;
      return all.find((t) => t.id === currentTrackId) || getEnabledTracks()[0];
    }

    const dock = document.createElement('div');
    dock.className = 'bgm-dock';
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', '背景音樂播放器');

    const initialTrack = getCurrentTrack();
    dock.innerHTML = `
      <div class="bgm-popover" id="bgmPopover" aria-hidden="true">
        <div class="bgm-popover-head">
          <span class="bgm-popover-title">背景音樂 · 挑選氛圍</span>
          <button type="button" class="bgm-popover-close" id="bgmPopoverClose" aria-label="關閉選曲選單">×</button>
        </div>
        <div class="bgm-track-list" id="bgmTrackList" role="listbox" aria-label="背景音樂曲風列表"></div>
        <div class="bgm-popover-foot">
          <span class="bgm-vol-icon" aria-hidden="true">🔊</span>
          <input type="range" class="bgm-popover-vol" id="bgmPopoverVolRange" min="0" max="1" step="0.05" value="${savedVolume}" aria-label="背景音樂音量" />
          <span class="bgm-vol-pct" id="bgmVolPct">${Math.round(savedVolume * 100)}%</span>
        </div>
      </div>
      <div class="bgm-player" id="bgmPlayerPill">
        <button type="button" class="bgm-toggle" id="bgmToggleBtn" aria-label="播放背景音樂" aria-pressed="false">▶</button>
        <div class="bgm-info" id="bgmInfoBtn" title="點擊展開曲目選單">
          <span class="bgm-title" id="bgmTitle">${escapeHtml(initialTrack.title)}</span>
          <span class="bgm-status" id="bgmStatus">${escapeHtml(initialTrack.subtitle)}</span>
        </div>
        <div class="bgm-bars" aria-hidden="true"><span></span><span></span><span></span></div>
        <button type="button" class="bgm-menu-btn" id="bgmMenuBtn" aria-label="切換背景音樂曲風" aria-expanded="false">
          <span>曲風</span><span class="bgm-menu-chevron" aria-hidden="true">▴</span>
        </button>
        <div class="bgm-vol-wrap">
          <input type="range" class="bgm-vol" id="bgmVolRange" min="0" max="1" step="0.05" value="${savedVolume}" aria-label="背景音樂音量" />
        </div>
      </div>
    `;
    document.body.appendChild(dock);

    const wrap = qs('#bgmPlayerPill', dock);
    const popover = qs('#bgmPopover', dock);
    const popoverClose = qs('#bgmPopoverClose', dock);
    const trackListEl = qs('#bgmTrackList', dock);
    const toggleBtn = qs('#bgmToggleBtn', dock);
    const infoBtn = qs('#bgmInfoBtn', dock);
    const menuBtn = qs('#bgmMenuBtn', dock);
    const titleEl = qs('#bgmTitle', dock);
    const statusEl = qs('#bgmStatus', dock);
    const volRange = qs('#bgmVolRange', dock);
    const popoverVolRange = qs('#bgmPopoverVolRange', dock);
    const volPctEl = qs('#bgmVolPct', dock);

    let isPlaying = false;
    let isPopoverOpen = false;
    let pausedByVideo = false;
    let volume = savedVolume;

    // Mode A: Custom MP3 / Audio URL player
    let audioEl = null;

    // Mode B: Multi-Style Web Audio API Synthesizer
    let ctx = null;
    let masterGain = null;
    let wetBus = null;
    let stepTimer = null;
    let stepIdx = 0;
    let ambientNodes = [];
    let pinkNoiseBuffer = null;

    function buildReverbBus(audioCtx, dest) {
      const input = audioCtx.createGain();
      const dry = audioCtx.createGain();
      dry.gain.value = 0.78;

      const delayL = audioCtx.createDelay(1.5);
      const delayR = audioCtx.createDelay(1.5);
      delayL.delayTime.value = 0.28;
      delayR.delayTime.value = 0.43;

      const dampL = audioCtx.createBiquadFilter();
      const dampR = audioCtx.createBiquadFilter();
      dampL.type = 'lowpass';
      dampR.type = 'lowpass';
      dampL.frequency.value = 1650;
      dampR.frequency.value = 1400;

      const fbL = audioCtx.createGain();
      const fbR = audioCtx.createGain();
      fbL.gain.value = 0.34;
      fbR.gain.value = 0.32;

      const wetGain = audioCtx.createGain();
      wetGain.gain.value = 0.36;

      input.connect(dry);
      dry.connect(dest);

      input.connect(delayL);
      delayL.connect(dampL);
      dampL.connect(wetGain);
      dampL.connect(fbL);
      fbL.connect(delayR);

      input.connect(delayR);
      delayR.connect(dampR);
      dampR.connect(wetGain);
      dampR.connect(fbR);
      fbR.connect(delayL);

      wetGain.connect(dest);
      return input;
    }

    function getPinkNoiseBuffer(audioCtx) {
      if (pinkNoiseBuffer && pinkNoiseBuffer.sampleRate === audioCtx.sampleRate) return pinkNoiseBuffer;
      const len = audioCtx.sampleRate * 4;
      const buffer = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
      for (let ch = 0; ch < 2; ch += 1) {
        const out = buffer.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
      }
      pinkNoiseBuffer = buffer;
      return buffer;
    }

    function stopAmbientNodes() {
      ambientNodes.forEach((n) => {
        try {
          if (typeof n.stop === 'function') n.stop();
        } catch (e) {}
        try {
          n.disconnect();
        } catch (e) {}
      });
      ambientNodes = [];
    }

    function startRainBed(audioCtx, dest, gainLevel) {
      const src = audioCtx.createBufferSource();
      src.buffer = getPinkNoiseBuffer(audioCtx);
      src.loop = true;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 320;

      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1850;

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 360;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      const bedGain = audioCtx.createGain();
      bedGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      bedGain.gain.linearRampToValueAtTime(gainLevel, audioCtx.currentTime + 1.4);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(bedGain);
      bedGain.connect(dest);

      src.start();
      lfo.start();
      ambientNodes.push(src, lfo, hp, lp, lfoGain, bedGain);
    }

    function startVinylWarmth(audioCtx, dest) {
      const src = audioCtx.createBufferSource();
      src.buffer = getPinkNoiseBuffer(audioCtx);
      src.loop = true;

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900;
      bp.Q.value = 0.7;

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.linearRampToValueAtTime(0.06, audioCtx.currentTime + 1.0);

      src.connect(bp);
      bp.connect(g);
      g.connect(dest);

      src.start();
      ambientNodes.push(src, bp, g);
    }

    function triggerAcousticPluck(freq, startTime, duration, level) {
      if (!ctx || !wetBus) return;
      const osc = ctx.createOscillator();
      const body = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const bodyGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      body.type = 'sine';
      body.frequency.setValueAtTime(freq, startTime);
      bodyGain.gain.setValueAtTime(0.65, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450, startTime);
      filter.frequency.exponentialRampToValueAtTime(420, startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(level, startTime + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      body.connect(bodyGain);
      bodyGain.connect(filter);
      filter.connect(gain);
      gain.connect(wetBus);

      osc.start(startTime);
      body.start(startTime);
      osc.stop(startTime + duration + 0.08);
      body.stop(startTime + duration + 0.08);
    }

    function triggerSoftWarmth(freq, startTime, duration, level, cutoff = 520) {
      if (!ctx || !wetBus) return;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(level, startTime + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(wetBus);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.1);
    }

    function triggerFeltPiano(freq, startTime, duration, level) {
      if (!ctx || !wetBus) return;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const o2Gain = ctx.createGain();
      const ovGain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.0012, startTime);
      o2Gain.gain.setValueAtTime(0.28, startTime);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, startTime);
      ovGain.gain.setValueAtTime(0.09, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, startTime);
      filter.frequency.exponentialRampToValueAtTime(340, startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(level, startTime + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc1.connect(filter);
      osc2.connect(o2Gain);
      o2Gain.connect(filter);
      overtone.connect(ovGain);
      ovGain.connect(filter);
      filter.connect(gain);
      gain.connect(wetBus);

      osc1.start(startTime);
      osc2.start(startTime);
      overtone.start(startTime);
      osc1.stop(startTime + duration + 0.1);
      osc2.stop(startTime + duration + 0.1);
      overtone.stop(startTime + duration + 0.1);
    }

    function triggerRhodes(freq, startTime, duration, level) {
      if (!ctx || !wetBus) return;
      const carrier = ctx.createOscillator();
      const tine = ctx.createOscillator();
      const tineGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, startTime);
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 3, startTime);
      tineGain.gain.setValueAtTime(0.11, startTime);
      tineGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1350, startTime);
      filter.frequency.exponentialRampToValueAtTime(480, startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(level, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      carrier.connect(filter);
      tine.connect(tineGain);
      tineGain.connect(filter);
      filter.connect(gain);
      gain.connect(wetBus);

      carrier.start(startTime);
      tine.start(startTime);
      carrier.stop(startTime + duration + 0.08);
      tine.stop(startTime + duration + 0.08);
    }

    function triggerMusicBoxBell(freq, startTime, duration, level) {
      if (!ctx || !wetBus) return;
      const fund = ctx.createOscillator();
      const shimmer = ctx.createOscillator();
      const shGain = ctx.createGain();
      const gain = ctx.createGain();

      fund.type = 'sine';
      fund.frequency.setValueAtTime(freq, startTime);
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(freq * 2.0, startTime);
      shGain.gain.setValueAtTime(0.14, startTime);
      shGain.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.min(0.65, duration));

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(level, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      fund.connect(gain);
      shimmer.connect(shGain);
      shGain.connect(gain);
      gain.connect(wetBus);

      fund.start(startTime);
      shimmer.start(startTime);
      fund.stop(startTime + duration + 0.08);
      shimmer.stop(startTime + duration + 0.08);
    }

    // 5 Distinct Musical Preset Engines
    const PRESET_ENGINES = {
      'nordic-breeze': {
        interval: 3720,
        playBar(idx) {
          const chords = [
            { bass: 130.81, arp: [261.63, 329.63, 392.0, 587.33, 523.25, 392.0], chime: 659.25 },
            { bass: 98.0,   arp: [246.94, 293.66, 369.99, 493.88, 392.0, 293.66], chime: 587.33 },
            { bass: 110.0,  arp: [261.63, 329.63, 392.0, 523.25, 440.0, 329.63], chime: 659.25 },
            { bass: 174.61, arp: [220.0, 261.63, 329.63, 440.0, 392.0, 329.63], chime: 523.25 }
          ];
          const now = ctx.currentTime + 0.05;
          const chord = chords[idx % chords.length];
          triggerSoftWarmth(chord.bass, now, 3.8, 0.14);
          triggerSoftWarmth(chord.arp[0], now + 0.08, 3.6, 0.055);
          triggerSoftWarmth(chord.arp[1], now + 0.08, 3.6, 0.05);
          const beat = 0.62;
          chord.arp.forEach((note, i) => {
            const swing = i % 2 === 1 ? 0.03 : 0;
            triggerAcousticPluck(note, now + i * beat + swing, 1.85, i === 0 ? 0.11 : 0.085);
          });
          if (idx % 2 === 0) {
            triggerSoftWarmth(chord.chime, now + beat * 3.5, 2.2, 0.055);
          } else {
            triggerSoftWarmth(chord.chime * 1.5, now + beat * 4.5, 1.9, 0.038);
          }
        }
      },
      'soft-piano': {
        interval: 4400,
        playBar(idx) {
          // Contemplative Nordic felt piano (Fmaj7 -> Em7 -> Dm9 -> Cmaj9)
          const chords = [
            { bass: 87.31, pad: [220.0, 261.63, 329.63], melody: [523.25, 659.25, 587.33] },
            { bass: 82.41, pad: [196.0, 246.94, 293.66], melody: [493.88, 587.33, 440.0] },
            { bass: 73.42, pad: [220.0, 261.63, 329.63], melody: [440.0, 523.25, 493.88] },
            { bass: 130.81, pad: [196.0, 246.94, 293.66], melody: [392.0, 493.88, 523.25] }
          ];
          const now = ctx.currentTime + 0.05;
          const c = chords[idx % chords.length];
          triggerFeltPiano(c.bass, now, 4.3, 0.16);
          c.pad.forEach((n, i) => {
            triggerFeltPiano(n, now + 0.18 + i * 0.16, 3.8, 0.085);
          });
          // Delicate sparse right-hand notes
          triggerFeltPiano(c.melody[0], now + 1.15, 2.9, 0.1);
          triggerFeltPiano(c.melody[1], now + 2.35, 2.5, 0.085);
          if (idx % 2 === 1) {
            triggerFeltPiano(c.melody[2], now + 3.4, 2.2, 0.075);
          }
        }
      },
      'lofi-cafe': {
        interval: 3600,
        onStart() {
          startVinylWarmth(ctx, masterGain);
        },
        playBar(idx) {
          // Jazzy Rhodes café progression (Dm9 -> G13 -> Cmaj9 -> A7alt)
          const chords = [
            { bass: 146.83, notes: [261.63, 329.63, 349.23, 440.0], lick: [523.25, 587.33] },
            { bass: 98.0,   notes: [246.94, 329.63, 349.23, 440.0], lick: [493.88, 440.0] },
            { bass: 130.81, notes: [246.94, 293.66, 329.63, 392.0], lick: [493.88, 523.25] },
            { bass: 110.0,  notes: [261.63, 311.13, 392.0, 466.16], lick: [523.25, 440.0] }
          ];
          const now = ctx.currentTime + 0.05;
          const c = chords[idx % chords.length];
          // Warm bass pulse on beats 1 and 3
          triggerSoftWarmth(c.bass, now, 1.75, 0.15, 380);
          triggerSoftWarmth(c.bass * 1.0, now + 1.8, 1.65, 0.12, 360);
          // Swung Rhodes chord stabs
          c.notes.forEach((n, i) => {
            triggerRhodes(n, now + 0.06 + i * 0.025, 1.6, 0.068);
            triggerRhodes(n, now + 1.92 + i * 0.02, 1.5, 0.055);
          });
          // Gentle coffeehouse electric piano accent
          triggerRhodes(c.lick[0], now + 0.95, 1.2, 0.065);
          triggerRhodes(c.lick[1], now + 2.75, 1.3, 0.06);
        }
      },
      'rain-window': {
        interval: 5600,
        onStart() {
          startRainBed(ctx, masterGain, 0.42);
        },
        playBar(idx) {
          // Distant misty ambient chords floating gently behind window rain
          const chords = [
            [130.81, 196.0, 246.94, 329.63],
            [110.0, 164.81, 246.94, 329.63],
            [174.61, 220.0, 261.63, 392.0],
            [146.83, 220.0, 261.63, 329.63]
          ];
          const now = ctx.currentTime + 0.08;
          const c = chords[idx % chords.length];
          c.forEach((n, i) => {
            triggerSoftWarmth(n, now + i * 0.45, 5.4, i === 0 ? 0.095 : 0.05, 620);
          });
          if (idx % 2 === 0) {
            triggerFeltPiano(c[3] * 2, now + 2.6, 3.2, 0.035);
          }
        }
      },
      'music-box': {
        interval: 3200,
        playBar(idx) {
          // Sweet lullaby music box (Gmaj7 -> D/F# -> Em7 -> Cadd9)
          const bars = [
            { bass: 196.0, notes: [392.0, 493.88, 587.33, 739.99, 587.33, 493.88] },
            { bass: 185.0, notes: [369.99, 440.0, 587.33, 659.25, 587.33, 440.0] },
            { bass: 164.81, notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88] },
            { bass: 130.81, notes: [392.0, 440.0, 523.25, 587.33, 523.25, 392.0] }
          ];
          const now = ctx.currentTime + 0.05;
          const bar = bars[idx % bars.length];
          triggerSoftWarmth(bar.bass, now, 3.1, 0.08, 480);
          const step = 0.52;
          bar.notes.forEach((n, i) => {
            triggerMusicBoxBell(n, now + i * step, 1.9, i === 0 || i === 3 ? 0.082 : 0.062);
          });
        }
      }
    };

    function syncVolumeInputs() {
      volRange.value = String(volume);
      popoverVolRange.value = String(volume);
      if (volPctEl) volPctEl.textContent = `${Math.round(volume * 100)}%`;
    }

    function renderTrackList() {
      const enabled = getEnabledTracks();
      if (!trackListEl) return;
      trackListEl.innerHTML = enabled
        .map((t) => {
          const active = t.id === currentTrackId;
          const badge = active ? (isPlaying ? '播放中' : '目前曲目') : '';
          return `
            <button type="button" class="bgm-track-item${active ? ' active' : ''}" data-track-id="${escapeHtml(t.id)}" role="option" aria-selected="${active ? 'true' : 'false'}">
              <span class="bgm-track-icon" aria-hidden="true">${escapeHtml(t.icon || '🎵')}</span>
              <span class="bgm-track-meta">
                <span class="bgm-track-name">${escapeHtml(t.title)}</span>
                <span class="bgm-track-sub">${escapeHtml(t.subtitle || '')}</span>
              </span>
              ${badge ? `<span class="bgm-track-badge">${badge}</span>` : ''}
            </button>
          `;
        })
        .join('');

      qsa('.bgm-track-item', trackListEl).forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const nextId = btn.dataset.trackId;
          if (!nextId) return;
          selectTrack(nextId, true, true);
        });
      });
    }

    function setPopoverOpen(open) {
      isPopoverOpen = Boolean(open);
      dock.classList.toggle('open', isPopoverOpen);
      popover.setAttribute('aria-hidden', String(!isPopoverOpen));
      menuBtn.setAttribute('aria-expanded', String(isPopoverOpen));
      if (isPopoverOpen) renderTrackList();
    }

    function updateUi(playing, customText) {
      const track = getCurrentTrack();
      wrap.classList.toggle('playing', playing);
      toggleBtn.textContent = playing ? '❚❚' : '▶';
      toggleBtn.setAttribute('aria-pressed', String(playing));
      toggleBtn.setAttribute('aria-label', playing ? '暫停背景音樂' : '播放背景音樂');
      titleEl.textContent = track.title;
      statusEl.textContent = customText || (playing ? '播放中 · ' + track.subtitle : track.subtitle);
      renderTrackList();
    }

    function teardownPlayback() {
      clearInterval(stepTimer);
      stepTimer = null;
      stopAmbientNodes();
      if (audioEl) {
        try {
          audioEl.pause();
        } catch (e) {}
        audioEl = null;
      }
      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.32);
      }
    }

    function startMusic(persist = true) {
      const track = getCurrentTrack();
      if (isPlaying) return;

      // Mode A: Custom MP3 / Audio URL
      if (track.audioUrl) {
        teardownPlayback();
        audioEl = new Audio(track.audioUrl);
        audioEl.loop = true;
        audioEl.volume = volume;
        audioEl
          .play()
          .then(() => {
            isPlaying = true;
            updateUi(true);
            if (persist) {
              try {
                localStorage.setItem('chris-bgm-enabled', 'true');
              } catch (e) {}
            }
          })
          .catch(() => {
            updateUi(false, '無法載入音訊或需點擊播放');
          });
        return;
      }

      // Mode B: Web Audio Preset Engine
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        masterGain.connect(ctx.destination);
        wetBus = buildReverbBus(ctx, masterGain);
      }

      const presetKey = PRESET_ENGINES[track.preset] ? track.preset : 'nordic-breeze';
      const engine = PRESET_ENGINES[presetKey];

      ctx.resume().then(() => {
        if (ctx.state !== 'running') {
          updateUi(false, '點擊任意處繼續播放');
          return;
        }
        clearInterval(stepTimer);
        stopAmbientNodes();
        isPlaying = true;
        stepIdx = 0;

        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(Math.max(0.0001, volume * 0.72), now + 0.7);

        if (typeof engine.onStart === 'function') engine.onStart();
        const runBar = () => {
          if (!ctx || !isPlaying) return;
          engine.playBar(stepIdx);
          stepIdx += 1;
        };
        runBar();
        stepTimer = setInterval(runBar, engine.interval);
        updateUi(true);
        if (persist) {
          try {
            localStorage.setItem('chris-bgm-enabled', 'true');
          } catch (e) {}
        }
      });
    }

    function stopMusic(persist = true) {
      isPlaying = false;
      teardownPlayback();
      updateUi(false);
      if (persist) {
        try {
          localStorage.setItem('chris-bgm-enabled', 'false');
        } catch (e) {}
      }
    }

    function selectTrack(nextId, autoPlay = true, persistChoice = true) {
      const wasPlaying = isPlaying;
      currentTrackId = nextId;
      if (persistChoice) {
        try {
          localStorage.setItem('chris-bgm-track', nextId);
        } catch (e) {}
      }
      if (wasPlaying || autoPlay) {
        isPlaying = false;
        teardownPlayback();
        pausedByVideo = false;
        startMusic(persistChoice);
      } else {
        updateUi(false);
      }
    }

    function applyVolume(nextVol) {
      volume = Math.max(0, Math.min(1, nextVol));
      syncVolumeInputs();
      try {
        localStorage.setItem('chris-bgm-volume', String(volume));
      } catch (err) {}
      if (audioEl) {
        audioEl.volume = volume;
      } else if (ctx && masterGain && isPlaying) {
        masterGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.72), ctx.currentTime, 0.08);
      }
    }

    function handleToggle() {
      pausedByVideo = false;
      if (isPlaying) stopMusic(true);
      else startMusic(true);
    }

    toggleBtn.addEventListener('click', handleToggle);
    infoBtn.addEventListener('click', () => setPopoverOpen(!isPopoverOpen));
    menuBtn.addEventListener('click', () => setPopoverOpen(!isPopoverOpen));
    popoverClose.addEventListener('click', () => setPopoverOpen(false));

    document.addEventListener('click', (e) => {
      if (isPopoverOpen && !dock.contains(e.target)) {
        setPopoverOpen(false);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isPopoverOpen) {
        setPopoverOpen(false);
      }
    });

    volRange.addEventListener('input', (e) => applyVolume(parseFloat(e.target.value)));
    popoverVolRange.addEventListener('input', (e) => applyVolume(parseFloat(e.target.value)));

    // Auto-pause BGM while watching Vlog videos, then resume cleanly
    window.addEventListener('chris-video-state', (e) => {
      const videoOpen = Boolean(e.detail && e.detail.playing);
      if (videoOpen && isPlaying) {
        pausedByVideo = true;
        stopMusic(false);
        updateUi(false, '觀看影片中（已暫停）');
      } else if (!videoOpen && pausedByVideo) {
        pausedByVideo = false;
        startMusic(false);
      }
    });

    // Expose live BGM controller for Admin Console preview & config sync
    window.CHRIS_BGM = {
      refresh() {
        const enabled = getEnabledTracks();
        if (!enabled.some((t) => t.id === currentTrackId)) {
          const fallbackId =
            cfg.defaultTrackId && enabled.some((t) => t.id === cfg.defaultTrackId)
              ? cfg.defaultTrackId
              : enabled[0].id;
          selectTrack(fallbackId, isPlaying, false);
        } else {
          updateUi(isPlaying);
        }
      },
      previewTrack(trackId) {
        if (isPlaying && currentTrackId === trackId) {
          stopMusic(false);
          return false;
        }
        selectTrack(trackId, true, false);
        return true;
      },
      stop() {
        stopMusic(false);
      },
      getState() {
        return { isPlaying, currentTrackId, volume };
      }
    };

    renderTrackList();
    syncVolumeInputs();

    // Resume seamlessly across pages if user previously enabled BGM
    if (savedEnabled) {
      const unlockOnce = () => {
        if (!isPlaying && !pausedByVideo) startMusic(false);
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce, { once: true });
      window.addEventListener('keydown', unlockOnce, { once: true });
      updateUi(false, '點擊任意處繼續播放');
    }
  }

  /* ---------- Page: Admin Console (admin.html) ---------- */
  function initAdminPage() {
    if (!admin) return;

    const loginCard = qs('#adminLoginCard');
    const dashboard = qs('#adminDashboard');
    const statusBadge = qs('#adminStatusBadge');
    const welcomeText = qs('#adminWelcomeText');
    const passwordForm = qs('#adminPasswordForm');
    const passwordInput = qs('#adminPasswordInput');
    const passwordBtn = qs('#adminPasswordBtn');
    const passwordMsg = qs('#adminPasswordMsg');
    const workerNotice = qs('#workerStatusNotice');
    const loginForm = qs('#adminLoginForm');
    const tokenInput = qs('#adminTokenInput');
    const rememberCheck = qs('#adminRememberCheck');
    const loginBtn = qs('#adminLoginBtn');
    const loginMsg = qs('#adminLoginMsg');
    const logoutBtn = qs('#adminLogoutBtn');
    const toggleTokenBtn = qs('#toggleTokenFallbackBtn');
    const tokenFallbackBox = qs('#tokenFallbackBox');

    if (toggleTokenBtn && tokenFallbackBox) {
      toggleTokenBtn.addEventListener('click', () => {
        const isHidden = tokenFallbackBox.classList.toggle('hidden');
        toggleTokenBtn.textContent = isHidden ? 'Token 備援登入' : '收起 Token 登入';
      });
    }

    function setMsg(el, text, isError = false) {
      if (!el) return;
      el.textContent = text;
      el.classList.toggle('error', isError);
    }

    function refreshAlbumOptions() {
      const select = qs('#photoAlbumSelect');
      if (!select) return;
      const albums = Array.isArray(data.albums) ? data.albums.filter((a) => a.category !== '全部') : [];
      select.innerHTML = albums
        .map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.title)}</option>`)
        .join('');
    }

    function renderAdminLists() {
      refreshAlbumOptions();

      const photosList = qs('#adminPhotosList');
      if (photosList) {
        photosList.innerHTML = data.photos
          .map(
            (p) => `
            <div class="admin-item-row">
              <div class="admin-item-left">
                <img class="admin-item-thumb" src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title)}" />
                <div>
                  <div class="admin-item-title">${escapeHtml(p.title)}</div>
                  <div class="admin-item-meta">${escapeHtml(p.category)} · ${escapeHtml(p.location)} · ${escapeHtml(p.date)}</div>
                </div>
              </div>
              <div class="spot-action-group">
                <button type="button" class="btn-edit-sm" data-admin-edit-kind="photo" data-admin-edit-id="${escapeHtml(p.id)}">編輯內文</button>
                <button type="button" class="btn-danger-sm" data-admin-del-kind="photo" data-admin-del-id="${escapeHtml(p.id)}" data-admin-del-title="${escapeHtml(p.title)}">刪除照片</button>
              </div>
            </div>
          `
          )
          .join('');
        bindAdminDeleteButtons(photosList, renderAdminLists);
      }

      const videosList = qs('#adminVideosList');
      if (videosList) {
        videosList.innerHTML = data.videos
          .map(
            (v) => `
            <div class="admin-item-row">
              <div class="admin-item-left">
                <img class="admin-item-thumb" src="${escapeHtml(v.thumbnail)}" alt="${escapeHtml(v.title)}" />
                <div>
                  <div class="admin-item-title">${escapeHtml(v.title)}</div>
                  <div class="admin-item-meta">${escapeHtml(v.category)} · ${escapeHtml(v.location)} · ${escapeHtml(v.youtubeId || '範例')}</div>
                </div>
              </div>
              <div class="spot-action-group">
                <button type="button" class="btn-edit-sm" data-admin-edit-kind="video" data-admin-edit-id="${escapeHtml(v.id)}">編輯內文</button>
                <button type="button" class="btn-danger-sm" data-admin-del-kind="video" data-admin-del-id="${escapeHtml(v.id)}" data-admin-del-title="${escapeHtml(v.title)}">刪除影片</button>
              </div>
            </div>
          `
          )
          .join('');
        bindAdminDeleteButtons(videosList, renderAdminLists);
      }

      const foodList = qs('#adminFoodList');
      if (foodList) {
        foodList.innerHTML = data.foodSpots
          .map(
            (s) => `
            <div class="admin-item-row">
              <div class="admin-item-left">
                <img class="admin-item-thumb" src="${escapeHtml(s.photo)}" alt="${escapeHtml(s.name)}" />
                <div>
                  <div class="admin-item-title">${escapeHtml(s.name)}</div>
                  <div class="admin-item-meta">${escapeHtml(s.city)} ${escapeHtml(s.area)} · ${escapeHtml(s.category)} · ★ ${s.rating.toFixed(1)}</div>
                </div>
              </div>
              <div class="spot-action-group">
                <button type="button" class="btn-edit-sm" data-admin-edit-kind="food" data-admin-edit-id="${escapeHtml(s.id)}">編輯資訊</button>
                <button type="button" class="btn-danger-sm" data-admin-del-kind="food" data-admin-del-id="${escapeHtml(s.id)}" data-admin-del-title="${escapeHtml(s.name)}">刪除店家</button>
              </div>
            </div>
          `
          )
          .join('');
        bindAdminDeleteButtons(foodList, renderAdminLists);
      }

      const postsList = qs('#adminPostsList');
      if (postsList) {
        postsList.innerHTML = data.posts
          .map(
            (p) => `
            <div class="admin-item-row">
              <div class="admin-item-left">
                <img class="admin-item-thumb" src="${escapeHtml(p.cover)}" alt="${escapeHtml(p.title)}" />
                <div>
                  <div class="admin-item-title">${escapeHtml(p.title)}</div>
                  <div class="admin-item-meta">${escapeHtml(p.category)} · ${escapeHtml(p.date)}</div>
                </div>
              </div>
              <div class="spot-action-group">
                <button type="button" class="btn-edit-sm" data-admin-edit-kind="post" data-admin-edit-id="${escapeHtml(p.id)}">編輯隨筆</button>
                <button type="button" class="btn-danger-sm" data-admin-del-kind="post" data-admin-del-id="${escapeHtml(p.id)}" data-admin-del-title="${escapeHtml(p.title)}">刪除隨筆</button>
              </div>
            </div>
          `
          )
          .join('');
        bindAdminDeleteButtons(postsList, renderAdminLists);
      }

      renderAdminBgm();
    }

    function syncLegacyBgmFields(bgmCfg) {
      const def =
        (bgmCfg.tracks || []).find((t) => t.id === bgmCfg.defaultTrackId) ||
        (bgmCfg.tracks || []).find((t) => t.enabled !== false) ||
        (bgmCfg.tracks || [])[0];
      if (def) {
        bgmCfg.title = def.title;
        bgmCfg.subtitle = def.subtitle;
        bgmCfg.audioUrl = def.audioUrl || '';
      }
    }

    function renderAdminBgm() {
      const bgmCfg = ensureBgmConfig();
      const tracks = bgmCfg.tracks || [];
      const defaultSelect = qs('#bgmDefaultTrackSelect');
      const volInput = qs('#bgmDefaultVolumeInput');
      const volLabel = qs('#bgmDefaultVolumeLabel');
      const bgmList = qs('#adminBgmList');

      if (defaultSelect) {
        const enabledTracks = tracks.filter((t) => t.enabled !== false);
        const listForSelect = enabledTracks.length ? enabledTracks : tracks;
        defaultSelect.innerHTML = listForSelect
          .map(
            (t) =>
              `<option value="${escapeHtml(t.id)}"${t.id === bgmCfg.defaultTrackId ? ' selected' : ''}>${escapeHtml(t.icon || '🎵')} ${escapeHtml(t.title)} — ${escapeHtml(t.subtitle || '')}</option>`
          )
          .join('');
      }

      if (volInput && volLabel) {
        volInput.value = String(bgmCfg.defaultVolume);
        volLabel.textContent = `${Math.round(bgmCfg.defaultVolume * 100)}%`;
      }

      if (!bgmList) return;
      const bgmState = window.CHRIS_BGM ? window.CHRIS_BGM.getState() : { isPlaying: false, currentTrackId: '' };
      const builtInIds = new Set(DEFAULT_BGM_TRACKS.map((t) => t.id));

      bgmList.innerHTML = tracks
        .map((t) => {
          const isDefault = t.id === bgmCfg.defaultTrackId;
          const isEnabled = t.enabled !== false;
          const isBuiltIn = builtInIds.has(t.id);
          const isPreviewing = bgmState.isPlaying && bgmState.currentTrackId === t.id;
          const sourceText = t.audioUrl ? `自訂音訊：${t.audioUrl}` : `內建曲風引擎（${t.preset || 'nordic-breeze'}）`;
          return `
            <div class="admin-item-row">
              <div class="admin-item-left">
                <div class="bgm-track-icon" style="width:42px;height:42px;font-size:1.15rem;">${escapeHtml(t.icon || '🎵')}</div>
                <div>
                  <div class="admin-item-title">
                    ${escapeHtml(t.title)}
                    ${isDefault ? '<span class="admin-bgm-badge">全站預設</span>' : ''}
                    ${!isEnabled ? '<span class="admin-bgm-badge muted">已隱藏</span>' : ''}
                  </div>
                  <div class="admin-item-meta">${escapeHtml(t.subtitle || '')} · ${escapeHtml(sourceText)}</div>
                </div>
              </div>
              <div class="spot-action-group">
                <button type="button" class="btn-edit-sm" data-bgm-action="preview" data-bgm-id="${escapeHtml(t.id)}">${isPreviewing ? '❚❚ 停止試聽' : '▶ 試聽'}</button>
                ${
                  !isDefault && isEnabled
                    ? `<button type="button" class="btn-edit-sm" data-bgm-action="default" data-bgm-id="${escapeHtml(t.id)}">設為預設</button>`
                    : ''
                }
                <button type="button" class="btn-edit-sm" data-bgm-action="toggle" data-bgm-id="${escapeHtml(t.id)}">${isEnabled ? '隱藏' : '啟用'}</button>
                ${
                  !isBuiltIn
                    ? `<button type="button" class="btn-danger-sm" data-bgm-action="delete" data-bgm-id="${escapeHtml(t.id)}">刪除</button>`
                    : ''
                }
              </div>
            </div>
          `;
        })
        .join('');

      qsa('[data-bgm-action]', bgmList).forEach((btn) => {
        btn.addEventListener('click', async () => {
          const action = btn.dataset.bgmAction;
          const id = btn.dataset.bgmId;
          const track = tracks.find((item) => item.id === id);
          if (!track) return;

          if (action === 'preview') {
            if (window.CHRIS_BGM) {
              window.CHRIS_BGM.previewTrack(id);
              renderAdminBgm();
            }
            return;
          }

          if (action === 'default') {
            bgmCfg.defaultTrackId = id;
            syncLegacyBgmFields(bgmCfg);
            btn.disabled = true;
            try {
              await admin.saveDataToGitHub(data, `Admin set default BGM: ${track.title}`);
              if (window.CHRIS_BGM) window.CHRIS_BGM.refresh();
              renderAdminBgm();
              showToast(`✓ 已將「${track.title}」設為全站預設背景音樂`);
            } catch (err) {
              showToast(`更新失敗：${err.message}`);
            } finally {
              btn.disabled = false;
            }
            return;
          }

          if (action === 'toggle') {
            const currentlyEnabled = track.enabled !== false;
            const enabledCount = tracks.filter((item) => item.enabled !== false).length;
            if (currentlyEnabled && enabledCount <= 1) {
              showToast('至少需保留 1 首啟用中的背景音樂曲目');
              return;
            }
            track.enabled = !currentlyEnabled;
            if (!track.enabled && bgmCfg.defaultTrackId === id) {
              const fallback = tracks.find((item) => item.enabled !== false);
              if (fallback) bgmCfg.defaultTrackId = fallback.id;
            }
            syncLegacyBgmFields(bgmCfg);
            btn.disabled = true;
            try {
              await admin.saveDataToGitHub(data, `Admin ${track.enabled ? 'enable' : 'hide'} BGM track: ${track.title}`);
              if (window.CHRIS_BGM) window.CHRIS_BGM.refresh();
              renderAdminBgm();
              showToast(track.enabled ? `✓ 已啟用「${track.title}」` : `✓ 已隱藏「${track.title}」`);
            } catch (err) {
              track.enabled = currentlyEnabled;
              showToast(`更新失敗：${err.message}`);
            } finally {
              btn.disabled = false;
            }
            return;
          }

          if (action === 'delete') {
            if (!window.confirm(`確定要刪除自訂背景音樂「${track.title}」嗎？`)) return;
            const idx = tracks.findIndex((item) => item.id === id);
            if (idx === -1) return;
            const removed = tracks.splice(idx, 1)[0];
            if (bgmCfg.defaultTrackId === id) {
              const fallback = tracks.find((item) => item.enabled !== false) || tracks[0];
              if (fallback) bgmCfg.defaultTrackId = fallback.id;
            }
            syncLegacyBgmFields(bgmCfg);
            btn.disabled = true;
            try {
              await admin.saveDataToGitHub(data, `Admin delete BGM track: ${removed.title}`);
              if (window.CHRIS_BGM) window.CHRIS_BGM.refresh();
              renderAdminBgm();
              showToast(`✓ 已刪除「${removed.title}」`);
            } catch (err) {
              tracks.splice(idx, 0, removed);
              showToast(`刪除失敗：${err.message}`);
            } finally {
              btn.disabled = false;
            }
          }
        });
      });
    }

    function updateAuthView() {
      const loggedIn = isAdmin();
      if (loginCard) loginCard.classList.toggle('hidden', loggedIn);
      if (dashboard) dashboard.classList.toggle('hidden', !loggedIn);
      if (statusBadge) {
        statusBadge.textContent = loggedIn
          ? `管理者已登入：${admin.getSavedUser() || 'Chris Lin'}`
          : '未登入（唯讀狀態）';
      }
      if (loggedIn) {
        if (welcomeText) welcomeText.textContent = `已驗證管理者：${admin.getSavedUser() || 'enzo-chrislin'}`;
        renderAdminLists();
      }
    }

    if (passwordForm) {
      passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pwd = passwordInput ? passwordInput.value : '';
        if (!pwd) return;
        passwordBtn.disabled = true;
        passwordBtn.textContent = '驗證中…';
        setMsg(passwordMsg, '');
        try {
          const user = await admin.loginWithPassword(pwd);
          if (passwordInput) passwordInput.value = '';
          updateAuthView();
          showToast(`✓ 歡迎回來，${user.login}`);
        } catch (err) {
          setMsg(passwordMsg, err.message, true);
        } finally {
          passwordBtn.disabled = false;
          passwordBtn.textContent = '登入管理後台';
        }
      });
    }

    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rawToken = tokenInput ? tokenInput.value.trim() : '';
        if (!rawToken) return;
        loginBtn.disabled = true;
        setMsg(loginMsg, '正在向 GitHub 驗證管理者權限…');
        try {
          const user = await admin.verifyAdminToken(rawToken);
          admin.saveSession(rawToken, user.login, Boolean(rememberCheck && rememberCheck.checked));
          if (tokenInput) tokenInput.value = '';
          setMsg(loginMsg, '');
          updateAuthView();
          showToast(`✓ 歡迎回來，${user.login}`);
        } catch (err) {
          setMsg(loginMsg, `驗證失敗：${err.message}`, true);
        } finally {
          loginBtn.disabled = false;
        }
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await admin.clearSession();
        updateAuthView();
        showToast('已登出管理模式');
      });
    }

    // Tabs
    const tabBar = qs('#adminTabBar');
    function switchAdminTab(target) {
      if (!tabBar) return;
      qsa('[data-tab]', tabBar).forEach((b) => b.classList.toggle('active', b.dataset.tab === target));
      qsa('.admin-panel').forEach((p) => p.classList.toggle('hidden', p.id !== `panel-${target}`));
    }
    if (tabBar) {
      qsa('[data-tab]', tabBar).forEach((btn) => {
        btn.addEventListener('click', () => switchAdminTab(btn.dataset.tab));
      });
      const initialHash = window.location.hash.replace('#', '');
      if (['photos', 'videos', 'food', 'posts', 'bgm'].includes(initialHash)) {
        switchAdminTab(initialHash);
      }
    }

    // Form 1: Add Photo
    const addPhotoForm = qs('#addPhotoForm');
    if (addPhotoForm) {
      addPhotoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const file = qs('#photoFileInput').files[0];
        const title = qs('#photoTitleInput').value.trim();
        const selectedAlbumId = qs('#photoAlbumSelect').value;
        const newAlbumName = qs('#photoNewAlbumInput').value.trim();
        const location = qs('#photoLocationInput').value.trim() || '日常紀錄';
        const date = qs('#photoDateInput').value.trim() || new Date().toISOString().slice(0, 10).replace(/-/g, '.');
        const caption = qs('#photoCaptionInput').value.trim() || title;
        const msg = qs('#addPhotoMsg');
        const btn = qs('#addPhotoBtn');
        if (!file || !title) return;

        btn.disabled = true;
        setMsg(msg, '正在上傳照片至 GitHub…');
        try {
          const filename = admin.sanitizeFilename(file.name);
          const targetPath = `assets/images/uploads/${filename}`;
          await admin.uploadImageToGitHub(file, targetPath, `Upload photo: ${title}`);

          let category = '生活光影';
          let albumId = selectedAlbumId;

          if (newAlbumName) {
            albumId = `album-${Date.now().toString(36)}`;
            category = newAlbumName;
            data.albums.unshift({
              id: albumId,
              title: newAlbumName,
              category: newAlbumName,
              date: date.slice(0, 4),
              location: location,
              cover: targetPath,
              description: caption
            });
          } else {
            const matched = data.albums.find((a) => a.id === selectedAlbumId);
            if (matched) category = matched.category;
          }

          data.photos.unshift({
            id: `ph-${Date.now().toString(36)}`,
            title,
            category,
            albumId,
            src: targetPath,
            location,
            date,
            camera: 'Chris Lin',
            caption
          });

          setMsg(msg, '正在同步相簿資料…');
          await admin.saveDataToGitHub(data, `Admin add photo: ${title}`);
          addPhotoForm.reset();
          renderAdminLists();
          setMsg(msg, '✓ 照片已上傳並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          setMsg(msg, `新增失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form 2: Add Video
    const addVideoForm = qs('#addVideoForm');
    if (addVideoForm) {
      addVideoForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ytId = admin.extractYouTubeId(qs('#videoUrlInput').value);
        const title = qs('#videoTitleInput').value.trim();
        const category = qs('#videoCatInput').value.trim() || '親子日常';
        const location = qs('#videoLocInput').value.trim() || '微風中的麵波豆';
        const description = qs('#videoDescInput').value.trim() || title;
        const msg = qs('#addVideoMsg');
        const btn = qs('#addVideoBtn');
        if (!ytId) {
          setMsg(msg, '無法辨識 YouTube 影片網址或 ID，請確認格式', true);
          return;
        }

        btn.disabled = true;
        setMsg(msg, '正在新增並推送至 GitHub…');
        try {
          data.videos.unshift({
            id: `vid-${Date.now().toString(36)}`,
            title,
            category,
            duration: 'YouTube',
            date: new Date().toISOString().slice(0, 7).replace('-', '.'),
            location,
            thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
            description,
            youtubeId: ytId,
            videoUrl: ''
          });
          await admin.saveDataToGitHub(data, `Admin add video: ${title}`);
          addVideoForm.reset();
          renderAdminLists();
          setMsg(msg, '✓ 影片已新增並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          setMsg(msg, `新增失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form 3: Add Food Spot
    const addFoodForm = qs('#addFoodForm');
    if (addFoodForm) {
      addFoodForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = qs('#foodNameInput').value.trim();
        const category = qs('#foodCatInput').value;
        const city = qs('#foodCityInput').value.trim();
        const area = qs('#foodAreaInput').value.trim() || city;
        const coordParts = qs('#foodCoordInput').value.split(/[,，\s]+/).filter(Boolean);
        const lat = parseFloat(coordParts[0]);
        const lng = parseFloat(coordParts[1]);
        const mapsUrl = qs('#foodMapsUrlInput').value.trim();
        const address = qs('#foodAddressInput').value.trim() || `${city}${area}`;
        const hours = qs('#foodHoursInput').value.trim() || '依現場公告為準';
        const mustOrder = qs('#foodMustOrderInput').value.trim() || '招牌推薦餐點';
        const note = qs('#foodNoteInput').value.trim();
        const files = Array.from(qs('#foodPhotoInput').files || []).slice(0, 3);
        const msg = qs('#addFoodMsg');
        const btn = qs('#addFoodBtn');

        if (Number.isNaN(lat) || Number.isNaN(lng)) {
          setMsg(msg, '座標格式不正確，請輸入如：25.07667, 121.57630', true);
          return;
        }

        btn.disabled = true;
        setMsg(msg, files.length ? '正在上傳餐點照片…' : '正在新增店家…');
        try {
          const uploadedPhotos = [];
          for (const f of files) {
            const path = `assets/images/uploads/${admin.sanitizeFilename(f.name)}`;
            await admin.uploadImageToGitHub(f, path, `Upload food photo for ${name}`);
            uploadedPhotos.push({ src: path, caption: name });
          }

          const mainPhoto = uploadedPhotos[0] ? uploadedPhotos[0].src : 'assets/images/food-cozy-diner.jpg';
          const photoList =
            uploadedPhotos.length >= 3
              ? uploadedPhotos
              : [
                  ...uploadedPhotos,
                  { src: mainPhoto, caption: name },
                  { src: 'assets/images/food-cozy-diner.jpg', caption: '用餐空間與日常氛圍' }
                ].slice(0, 3);

          data.foodSpots.unshift({
            id: `spot-${Date.now().toString(36)}`,
            name,
            category,
            city,
            area,
            rating: 4.8,
            price: '$ · 推薦好店',
            hours,
            transport: `${city} · ${area}`,
            highlights: [category, city, 'Chris 推薦'],
            lat,
            lng,
            address,
            mustOrder,
            note,
            visitedDate: new Date().toISOString().slice(0, 7).replace('-', '.'),
            photo: mainPhoto,
            photos: photoList,
            googleMapsUrl: mapsUrl || `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
          });

          setMsg(msg, '正在同步美食地圖至 GitHub…');
          await admin.saveDataToGitHub(data, `Admin add food spot: ${name}`);
          addFoodForm.reset();
          renderAdminLists();
          setMsg(msg, '✓ 店家已新增並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          setMsg(msg, `新增失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form 4: Add Journal Post
    const addPostForm = qs('#addPostForm');
    if (addPostForm) {
      addPostForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = qs('#postTitleInput').value.trim();
        const category = qs('#postCatInput').value.trim() || '生活節奏';
        const excerpt = qs('#postExcerptInput').value.trim();
        const paragraphs = qs('#postContentInput')
          .value.split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const msg = qs('#addPostMsg');
        const btn = qs('#addPostBtn');
        if (!title || !paragraphs.length) return;

        btn.disabled = true;
        setMsg(msg, '正在發布隨筆至 GitHub…');
        try {
          data.posts.unshift({
            id: `post-${Date.now().toString(36)}`,
            title,
            category,
            date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
            readTime: `${Math.max(2, Math.ceil(paragraphs.join('').length / 220))} 分鐘閱讀`,
            cover: 'assets/images/hero-lifestyle.jpg',
            excerpt,
            content: paragraphs
          });
          await admin.saveDataToGitHub(data, `Admin add post: ${title}`);
          addPostForm.reset();
          renderAdminLists();
          setMsg(msg, '✓ 隨筆已發布並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          setMsg(msg, `發布失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form 5: Save Site-Wide Default BGM Settings
    const bgmDefaultForm = qs('#bgmDefaultForm');
    const bgmDefaultVolInput = qs('#bgmDefaultVolumeInput');
    const bgmDefaultVolLabel = qs('#bgmDefaultVolumeLabel');
    if (bgmDefaultVolInput && bgmDefaultVolLabel) {
      bgmDefaultVolInput.addEventListener('input', () => {
        bgmDefaultVolLabel.textContent = `${Math.round(parseFloat(bgmDefaultVolInput.value || '0.35') * 100)}%`;
      });
    }
    if (bgmDefaultForm) {
      bgmDefaultForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const bgmCfg = ensureBgmConfig();
        const nextDefaultId = qs('#bgmDefaultTrackSelect').value;
        const nextVol = parseFloat(qs('#bgmDefaultVolumeInput').value);
        const msg = qs('#bgmDefaultMsg');
        const btn = qs('#saveBgmDefaultBtn');

        bgmCfg.defaultTrackId = nextDefaultId;
        if (!Number.isNaN(nextVol) && nextVol >= 0 && nextVol <= 1) {
          bgmCfg.defaultVolume = Math.round(nextVol * 100) / 100;
        }
        syncLegacyBgmFields(bgmCfg);

        btn.disabled = true;
        setMsg(msg, '正在同步預設音樂設定至 GitHub…');
        try {
          await admin.saveDataToGitHub(data, `Admin update default BGM: ${bgmCfg.title}`);
          if (window.CHRIS_BGM) window.CHRIS_BGM.refresh();
          renderAdminBgm();
          setMsg(msg, '✓ 全站預設背景音樂已更新並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          setMsg(msg, `儲存失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    // Form 6: Add Custom BGM Track
    const addBgmTrackForm = qs('#addBgmTrackForm');
    const bgmTrackSourceSelect = qs('#bgmTrackSourceSelect');
    const bgmTrackUrlRow = qs('#bgmTrackUrlRow');
    if (bgmTrackSourceSelect && bgmTrackUrlRow) {
      const syncUrlVisibility = () => {
        bgmTrackUrlRow.classList.toggle('hidden', bgmTrackSourceSelect.value !== 'custom');
      };
      bgmTrackSourceSelect.addEventListener('change', syncUrlVisibility);
      syncUrlVisibility();
    }
    if (addBgmTrackForm) {
      addBgmTrackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const bgmCfg = ensureBgmConfig();
        const title = qs('#bgmTrackTitleInput').value.trim();
        const subtitle = qs('#bgmTrackSubtitleInput').value.trim();
        const source = qs('#bgmTrackSourceSelect').value;
        const icon = qs('#bgmTrackIconInput').value.trim() || '🎵';
        const audioUrl = source === 'custom' ? qs('#bgmTrackUrlInput').value.trim() : '';
        const msg = qs('#addBgmTrackMsg');
        const btn = qs('#addBgmTrackBtn');

        if (!title || !subtitle) return;
        if (source === 'custom' && !audioUrl) {
          setMsg(msg, '選擇自訂音訊時，請填寫 MP3 / 音訊連結或站內路徑', true);
          return;
        }

        const newTrack = {
          id: `bgm-${Date.now().toString(36)}`,
          title,
          subtitle,
          icon,
          preset: source === 'custom' ? 'custom' : source,
          audioUrl,
          enabled: true
        };

        bgmCfg.tracks.push(newTrack);
        btn.disabled = true;
        setMsg(msg, '正在新增曲目並同步至 GitHub…');
        try {
          await admin.saveDataToGitHub(data, `Admin add BGM track: ${title}`);
          addBgmTrackForm.reset();
          if (bgmTrackSourceSelect && bgmTrackUrlRow) {
            bgmTrackUrlRow.classList.toggle('hidden', bgmTrackSourceSelect.value !== 'custom');
          }
          if (window.CHRIS_BGM) window.CHRIS_BGM.refresh();
          renderAdminBgm();
          setMsg(msg, '✓ 曲目已新增並同步至 GitHub（約 1 分鐘生效）');
        } catch (err) {
          const idx = bgmCfg.tracks.indexOf(newTrack);
          if (idx >= 0) bgmCfg.tracks.splice(idx, 1);
          setMsg(msg, `新增失敗：${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    }

    updateAuthView();

    // 自動偵測 Cloudflare Workers 後端登入狀態（與 enzo.com.tw 一致）
    if (typeof admin.checkWorkerAuth === 'function') {
      admin.checkWorkerAuth().then((status) => {
        if (status.available) {
          if (workerNotice && status.configured && (!status.configured.adminPassword || !status.configured.githubToken)) {
            const missing = [];
            if (!status.configured.adminPassword) missing.push('ADMIN_PASSWORD');
            if (!status.configured.githubToken) missing.push('GITHUB_TOKEN');
            workerNotice.innerHTML = `<strong>尚未完成 Cloudflare Workers 變數設定</strong>：缺少 <code>${missing.join('、')}</code>，請至 Cloudflare Workers「設定 → 變數和機密」新增後儲存即可用密碼登入。`;
            workerNotice.classList.remove('hidden');
          }
          if (status.authenticated) {
            updateAuthView();
          }
        }
      });
    }
  }

  /* ---------- Boot ---------- */
  initTheme();
  initMobileMenu();
  initBgmPlayer();
  initAdminFloatingRibbon();

  if (page === 'home') initHome();
  if (page === 'journal') initJournal();
  if (page === 'photos') initPhotos();
  if (page === 'videos') initVideos();
  if (page === 'food-map') initFoodMap();
  if (page === 'about') initAbout();
  if (page === 'admin') initAdminPage();

  initReveal();
})();
