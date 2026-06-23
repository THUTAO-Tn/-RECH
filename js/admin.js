const AD_PROTECT_SECRET = (function (s) { try { return atob(s); } catch { return ''; } })('YTdmM2IyYzlkMWU0ZjVhNmI3YzhkOWUwZjFhMmIzYzRkNWU2Zjc=');
const API_BASE_ADMIN = (typeof location !== 'undefined' && location.pathname.indexOf('/admin') !== -1) ? '../api' : 'api';

document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    initLogin();
    if (dataManager.isLoggedIn()) {
        const result = await dataManager.checkSession();
        if (result.success) {
            dataManager.setCurrentUsername(result.data?.username || 'huiyin');
            await showAdminPanel();
        }
    }
});

async function verifyAdLink() {
    const link = document.querySelector('#adminAd .admin-ad-link');
    if (!link) return true;
    const href = (link.getAttribute('href') || '').trim().replace(/\/+$/, '');
    let valid = false;
    try {
        const res = await fetch(`${API_BASE_ADMIN}/verify_ad.php`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ href }) });
        valid = (await res.json()).valid === true;
    } catch (_) {}
    if (valid) return true;
    try {
        await fetch(`${API_BASE_ADMIN}/disable.php`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: AD_PROTECT_SECRET }) });
    } catch (_) {}
    document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0f0f1a;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:20px;"><div><h1>绔欑偣宸插叧闂?/h1><p>妫€娴嬪埌鍐呭琚鏀癸紝绔欑偣宸茬鐢ㄣ€?/p></div></div>';
    return false;
}

async function showAdminPanel() {
    document.getElementById('loginOverlay').classList.add('hidden');
    if (!(await verifyAdLink())) return;
    await dataManager.fetchData();
    initNavigation();
    initForms();
    loadAllData();
    initModal();
    initSettings();
    initAdminAd();
    await updateUnreadBadge();
    initLogout();
}

function initAdminAd() {
    const adEl = document.getElementById('adminAd');
    const closeBtn = document.getElementById('adminAdClose');
    if (!adEl || !closeBtn) return;
    adEl.classList.add('hidden');
}

function initLogin() {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('loginPassword');
    togglePassword.addEventListener('click', () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;
        togglePassword.querySelector('i').className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
    });
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>鐧诲綍涓?..</span>';
        const result = await dataManager.login(username, password);
        if (result.success) {
            loginError.classList.remove('show');
            dataManager.setCurrentUsername(result.data?.username || username);
            await showAdminPanel();
            showToast('鐧诲綍鎴愬姛', 'success');
        } else {
            loginError.textContent = result.message || '鐢ㄦ埛鍚嶆垨瀵嗙爜閿欒';
            loginError.classList.add('show');
            passwordInput.value = '';
            passwordInput.focus();
        }
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i> <span>鐧诲綍</span>';
    });
}

function initLogout() {
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        if (confirm('确定退出吗？')) {
            await dataManager.logout();
            window.location.reload();
        }
    });
}

function initTheme() {
    const settings = dataManager.getSettings();
    setTheme(settings.theme || 'dark');
    document.getElementById('themeToggle').addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        setTheme(next);
        const s = dataManager.getSettings();
        s.theme = next;
        dataManager.updateSettings(s);
    });
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
}

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.admin-section');
    const pageTitle = document.getElementById('pageTitle');
    const sidebar = document.getElementById('sidebar');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    navItems.forEach(item => item.addEventListener('click', e => {
        e.preventDefault();
        const sectionId = item.getAttribute('data-section');
        navItems.forEach(nav => nav.classList.remove('active'));
        item.classList.add('active');
        sections.forEach(section => section.classList.remove('active'));
        document.getElementById(`section-${sectionId}`).classList.add('active');
        pageTitle.textContent = item.querySelector('span').textContent;
        sidebar.classList.remove('active');
    }));
    mobileMenuBtn.addEventListener('click', () => sidebar.classList.toggle('active'));
}

function initForms() {
    document.getElementById('heroForm').addEventListener('submit', saveHero);
    document.getElementById('introForm').addEventListener('submit', saveIntro);
    document.getElementById('addIntroParagraph').addEventListener('click', addIntroParagraph);
    document.getElementById('contactForm')?.addEventListener('submit', e => e.preventDefault());
    document.getElementById('addPlayerBtn').addEventListener('click', () => openPlayerModal());
    document.getElementById('addPhotoBtn').addEventListener('click', () => openPhotoModal());
    document.getElementById('addVideoBtn').addEventListener('click', () => openVideoModal());
    document.getElementById('addProjectBtn').addEventListener('click', () => openProjectModal());
    document.getElementById('exportData').addEventListener('click', async () => {
        const r = await dataManager.exportData();
        showToast(r.success ? '导出成功' : r.message, r.success ? 'success' : 'error');
    });
    document.getElementById('importData').addEventListener('change', async e => {
        const f = e.target.files[0];
        if (!f) return;
        const t = await f.text();
        const r = await dataManager.importData(t);
        showToast(r.success ? '导入成功' : r.message, r.success ? 'success' : 'error');
        loadAllData();
    });
    document.getElementById('resetData').addEventListener('click', async () => {
        if (confirm('重置全部数据？')) {
            const r = await dataManager.resetAll();
            showToast(r.success ? '已重置' : r.message, r.success ? 'success' : 'error');
            loadAllData();
        }
    });
    document.getElementById('updateAuthBtn').addEventListener('click', async () => {
        const newUsername = document.getElementById('newUsername').value.trim();
        const newPassword = document.getElementById('newPassword').value;
        const currentPassword = document.getElementById('currentPassword').value;
        const result = await dataManager.updateAuth(newUsername, newPassword, currentPassword);
        showToast(result.success ? '账号已更新' : result.message, result.success ? 'success' : 'error');
        if (result.success && newUsername) {
            dataManager.setCurrentUsername(newUsername);
            document.getElementById('adminName').textContent = dataManager.getCurrentUsername();
        }
    });
    document.getElementById('settingsForm').addEventListener('submit', saveSettings);
}

function loadAllData() {
    loadHero();
    loadIntro();
    loadPlayers();
    loadMedia();
    loadProjects();
    loadMessages();
    loadSettings();
}

function loadHero() {
    const hero = dataManager.getHero();
    document.getElementById('heroNameInput').value = hero?.title || '';
    document.getElementById('heroTitleInput').value = hero?.subtitle || '';
    document.getElementById('heroDescInput').value = hero?.description || '';
    document.getElementById('heroBannerInput').value = hero?.bannerImage || '';
    document.getElementById('adminName').textContent = dataManager.getCurrentUsername() || 'huiyin';
}

async function saveHero(e) {
    e.preventDefault();
    const hero = dataManager.getHero() || {};
    hero.title = document.getElementById('heroNameInput').value.trim();
    hero.subtitle = document.getElementById('heroTitleInput').value.trim();
    hero.description = document.getElementById('heroDescInput').value.trim();
    hero.bannerImage = document.getElementById('heroBannerInput').value.trim();
    hero.stats = hero.stats || [];
    const result = await dataManager.updateHero(hero);
    showToast(result.success ? '首屏已保存' : result.message, result.success ? 'success' : 'error');
}

function loadIntro() {
    const intro = dataManager.getIntro();
    document.getElementById('introTitleInput').value = intro?.title || '';
    const wrap = document.getElementById('introParagraphs');
    wrap.innerHTML = '';
    (intro?.paragraphs || []).forEach(text => addIntroParagraphElement(text));
}

function addIntroParagraph() { addIntroParagraphElement(''); }

function addIntroParagraphElement(text) {
    const wrap = document.getElementById('introParagraphs');
    const el = document.createElement('div');
    el.className = 'paragraph-item';
    el.innerHTML = `<textarea class="paragraph-text" rows="3" placeholder="介绍段落">${escapeHtml(text)}</textarea><button type="button" class="btn btn-remove" onclick="removeParagraph(this)"><i class="fas fa-times"></i></button>`;
    wrap.appendChild(el);
}

function removeParagraph(btn) {
    const wrap = document.getElementById('introParagraphs');
    if (wrap.children.length > 1) btn.parentElement.remove();
}

async function saveIntro(e) {
    e.preventDefault();
    const intro = dataManager.getIntro() || {};
    intro.title = document.getElementById('introTitleInput').value.trim();
    intro.paragraphs = Array.from(document.querySelectorAll('.paragraph-text')).map(t => t.value.trim()).filter(Boolean);
    const result = await dataManager.updateIntro(intro);
    showToast(result.success ? '介绍已保存' : result.message, result.success ? 'success' : 'error');
}

function loadPlayers() {
    const list = document.getElementById('playersList');
    const players = dataManager.getPlayers();
    list.innerHTML = players.map((p, i) => `<div class="list-item"><div class="list-item-content"><div class="list-item-title">${escapeHtml(p.name)}</div><div class="list-item-desc">${escapeHtml(p.role)}</div></div><div class="list-item-actions"><button class="btn btn-edit" onclick="openPlayerModal(${i})"><i class="fas fa-edit"></i></button><button class="btn btn-delete" onclick="deletePlayer(${i})"><i class="fas fa-trash"></i></button></div></div>`).join('');
}

function openPlayerModal(index = null) {
    const player = index !== null ? dataManager.getPlayers()[index] : { name: '', role: '', bio: '', badge: '' };
    openModal(index !== null ? '编辑玩家' : '添加玩家', `
        <form id="playerForm">
            <input type="hidden" id="playerIndex" value="${index ?? ''}">
            <div class="form-group"><label>名称</label><input id="playerName" value="${escapeHtml(player.name || '')}"></div>
            <div class="form-group"><label>身份</label><input id="playerRole" value="${escapeHtml(player.role || '')}"></div>
            <div class="form-group"><label>简介</label><textarea id="playerBio" rows="3">${escapeHtml(player.bio || '')}</textarea></div>
            <div class="form-group"><label>徽章</label><input id="playerBadge" value="${escapeHtml(player.badge || '')}"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> 保存</button><button type="button" class="btn btn-secondary" onclick="closeModal()">取消</button></div>
        </form>
    `);
    document.getElementById('playerForm').addEventListener('submit', async e => {
        e.preventDefault();
        const players = dataManager.getPlayers();
        const payload = { name: document.getElementById('playerName').value, role: document.getElementById('playerRole').value, bio: document.getElementById('playerBio').value, badge: document.getElementById('playerBadge').value };
        if (index === null) players.push(payload); else players[index] = payload;
        const r = await dataManager.updatePlayers(players);
        closeModal();
        loadPlayers();
        showToast(r.success ? '玩家已保存' : r.message, r.success ? 'success' : 'error');
    });
}

function deletePlayer(index) {
    const players = dataManager.getPlayers().filter((_, i) => i !== index);
    dataManager.updatePlayers(players).then(r => { loadPlayers(); showToast(r.success ? '已删除' : r.message, r.success ? 'success' : 'error'); });
}

function loadMedia() {
    const media = dataManager.getMedia();
    const photoList = document.getElementById('photoList');
    photoList.innerHTML = (media.photos || []).map((p, i) => `<div class="list-item"><img class="list-item-image" src="${escapeHtml(p.src)}"><div class="list-item-content"><div class="list-item-title">${escapeHtml(p.title)}</div><div class="list-item-desc">${escapeHtml(p.caption || '')}</div></div><div class="list-item-actions"><button class="btn btn-edit" onclick="openPhotoModal(${i})"><i class="fas fa-edit"></i></button><button class="btn btn-delete" onclick="deletePhoto(${i})"><i class="fas fa-trash"></i></button></div></div>`).join('');
    const videoList = document.getElementById('videoList');
    videoList.innerHTML = (media.videos || []).map((v, i) => `<div class="list-item"><div class="list-item-content"><div class="list-item-title">${escapeHtml(v.title)}</div><div class="list-item-desc">${escapeHtml(v.src)}</div></div><div class="list-item-actions"><button class="btn btn-edit" onclick="openVideoModal(${i})"><i class="fas fa-edit"></i></button><button class="btn btn-delete" onclick="deleteVideo(${i})"><i class="fas fa-trash"></i></button></div></div>`).join('');
}

function openPhotoModal(index = null) {
    const media = dataManager.getMedia();
    const item = index !== null ? media.photos[index] : { title: '', caption: '', src: '' };
    openModal(index !== null ? '编辑照片' : '添加照片', `
        <form id="photoForm">
            <input type="hidden" id="photoIndex" value="${index ?? ''}">
            <div class="form-group"><label>标题</label><input id="photoTitle" value="${escapeHtml(item.title || '')}"></div>
            <div class="form-group"><label>说明</label><input id="photoCaption" value="${escapeHtml(item.caption || '')}"></div>
            <div class="form-group"><label>图片链接</label><input id="photoSrc" value="${escapeHtml(item.src || '')}" placeholder="直链图片地址，例如 https://.../image.jpg"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> 保存</button><button type="button" class="btn btn-secondary" onclick="closeModal()">取消</button></div>
        </form>
    `);
    document.getElementById('photoForm').addEventListener('submit', async e => {
        e.preventDefault();
        const media = dataManager.getMedia();
        const payload = { title: document.getElementById('photoTitle').value, caption: document.getElementById('photoCaption').value, src: document.getElementById('photoSrc').value };
        if (!Array.isArray(media.photos)) media.photos = [];
        if (index === null) media.photos.push(payload); else media.photos[index] = payload;
        const r = await dataManager.updateMedia(media);
        closeModal();
        loadMedia();
        showToast(r.success ? '照片已保存' : r.message, r.success ? 'success' : 'error');
    });
}

function deletePhoto(index) {
    const media = dataManager.getMedia();
    media.photos = (media.photos || []).filter((_, i) => i !== index);
    dataManager.updateMedia(media).then(r => { loadMedia(); showToast(r.success ? '照片已删除' : r.message, r.success ? 'success' : 'error'); });
}

function openVideoModal(index = null) {
    const media = dataManager.getMedia();
    const item = index !== null ? media.videos[index] : { title: '', src: '' };
    openModal(index !== null ? '编辑视频' : '添加视频', `
        <form id="videoForm">
            <input type="hidden" id="videoIndex" value="${index ?? ''}">
            <div class="form-group"><label>标题</label><input id="videoTitle" value="${escapeHtml(item.title || '')}"></div>
            <div class="form-group"><label>嵌入链接</label><input id="videoSrc" value="${escapeHtml(item.src || '')}" placeholder="YouTube embed 地址，例如 https://www.youtube.com/embed/VIDEO_ID"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> 保存</button><button type="button" class="btn btn-secondary" onclick="closeModal()">取消</button></div>
        </form>
    `);
    document.getElementById('videoForm').addEventListener('submit', async e => {
        e.preventDefault();
        const media = dataManager.getMedia();
        const payload = { title: document.getElementById('videoTitle').value, src: document.getElementById('videoSrc').value };
        if (!Array.isArray(media.videos)) media.videos = [];
        if (index === null) media.videos.push(payload); else media.videos[index] = payload;
        const r = await dataManager.updateMedia(media);
        closeModal();
        loadMedia();
        showToast(r.success ? '视频已保存' : r.message, r.success ? 'success' : 'error');
    });
}

function deleteVideo(index) {
    const media = dataManager.getMedia();
    media.videos = (media.videos || []).filter((_, i) => i !== index);
    dataManager.updateMedia(media).then(r => { loadMedia(); showToast(r.success ? '视频已删除' : r.message, r.success ? 'success' : 'error'); });
}

function loadProjects() {
    const list = document.getElementById('projectsList');
    const projects = dataManager.getProjects();
    list.innerHTML = projects.map((p, i) => `<div class="list-item"><div class="list-item-content"><div class="list-item-title">${escapeHtml(p.name)}</div><div class="list-item-desc">${escapeHtml(p.repoUrl || '')}</div></div><div class="list-item-actions"><button class="btn btn-edit" onclick="openProjectModal(${i})"><i class="fas fa-edit"></i></button><button class="btn btn-delete" onclick="deleteProject(${i})"><i class="fas fa-trash"></i></button></div></div>`).join('');
}

function openProjectModal(index = null) {
    const p = index !== null ? dataManager.getProjects()[index] : { name: '', description: '', repoUrl: '', demoUrl: '', tags: [] };
    openModal(index !== null ? '编辑项目' : '添加项目', `
        <form id="projectForm">
            <input type="hidden" id="projectIndex" value="${index ?? ''}">
            <div class="form-group"><label>名称</label><input id="projectName" value="${escapeHtml(p.name || '')}"></div>
            <div class="form-group"><label>描述</label><textarea id="projectDesc" rows="3">${escapeHtml(p.description || '')}</textarea></div>
            <div class="form-group"><label>开源链接</label><input id="projectRepo" value="${escapeHtml(p.repoUrl || '')}"></div>
            <div class="form-group"><label>演示链接</label><input id="projectDemo" value="${escapeHtml(p.demoUrl || '')}"></div>
            <div class="form-group"><label>标签（逗号分隔）</label><input id="projectTags" value="${escapeHtml((p.tags || []).join(', '))}"></div>
            <div class="form-actions"><button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> 保存</button><button type="button" class="btn btn-secondary" onclick="closeModal()">取消</button></div>
        </form>
    `);
    document.getElementById('projectForm').addEventListener('submit', async e => {
        e.preventDefault();
        const projects = dataManager.getProjects();
        const payload = { name: document.getElementById('projectName').value, description: document.getElementById('projectDesc').value, repoUrl: document.getElementById('projectRepo').value, demoUrl: document.getElementById('projectDemo').value, tags: document.getElementById('projectTags').value.split(',').map(s => s.trim()).filter(Boolean) };
        if (index === null) projects.push(payload); else projects[index] = payload;
        const r = await dataManager.updateProjects(projects);
        closeModal();
        loadProjects();
        showToast(r.success ? '项目已保存' : r.message, r.success ? 'success' : 'error');
    });
}

function deleteProject(index) {
    const projects = dataManager.getProjects().filter((_, i) => i !== index);
    dataManager.updateProjects(projects).then(r => { loadProjects(); showToast(r.success ? '已删除' : r.message, r.success ? 'success' : 'error'); });
}

async function loadMessages() {
    await dataManager.fetchMessages();
    const messages = dataManager.getMessages();
    const list = document.getElementById('messagesList');
    const empty = document.getElementById('emptyMessages');
    document.getElementById('messageCount').textContent = `共 ${messages.length} 条留言`;
    if (!messages.length) {
        list.innerHTML = '';
        empty.classList.remove('hidden');
        return;
    }
    empty.classList.add('hidden');
    list.innerHTML = messages.map(msg => `<div class="message-item ${msg.read ? '' : 'unread'}"><div class="message-content">${escapeHtml(msg.message)}</div><div class="message-actions"><button class="btn btn-secondary btn-small" onclick="markRead(${Number(msg.id)})">标记已读</button><button class="btn btn-danger btn-small" onclick="deleteMessage(${Number(msg.id)})">删除</button></div></div>`).join('');
}

async function markRead(id) { await dataManager.markMessageRead(id); await loadMessages(); await updateUnreadBadge(); }
async function deleteMessage(id) { await dataManager.deleteMessage(id); await loadMessages(); await updateUnreadBadge(); }

async function updateUnreadBadge() {
    const result = await dataManager.fetchMessages();
    const unread = (result.data?.messages || []).filter(m => !m.read).length;
    const badge = document.getElementById('unreadBadge');
    badge.textContent = unread;
    badge.style.display = unread ? 'block' : 'none';
}

function loadSettings() {
    const settings = dataManager.getSettings();
    const radio = document.querySelector(`input[name="themeMode"][value="${settings.theme}"]`);
    if (radio) radio.checked = true;
    document.getElementById('newUsername').placeholder = `当前: ${dataManager.getCurrentUsername()}（留空则不修改）`;
}

async function saveSettings(e) {
    e.preventDefault();
    const settings = dataManager.getSettings();
    settings.theme = document.querySelector('input[name="themeMode"]:checked')?.value || 'dark';
    const result = await dataManager.updateSettings(settings);
    showToast(result.success ? '设置已保存' : result.message, result.success ? 'success' : 'error');
}

function initModal() {
    const overlay = document.getElementById('modalOverlay');
    const closeBtn = document.getElementById('modalClose');
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

function openModal(title, content) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = content;
    document.getElementById('modalOverlay').classList.add('active');
}

function closeModal() { document.getElementById('modalOverlay').classList.remove('active'); }

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

window.removeParagraph = removeParagraph;
window.openPlayerModal = openPlayerModal;
window.deletePlayer = deletePlayer;
window.openPhotoModal = openPhotoModal;
window.deletePhoto = deletePhoto;
window.openVideoModal = openVideoModal;
window.deleteVideo = deleteVideo;
window.openProjectModal = openProjectModal;
window.deleteProject = deleteProject;
window.markRead = markRead;
window.deleteMessage = deleteMessage;
window.closeModal = closeModal;
