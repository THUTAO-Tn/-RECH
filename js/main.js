const API_BASE_MAIN = (typeof location !== 'undefined' && location.pathname.indexOf('/admin') !== -1) ? '../api' : 'api';

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch(`${API_BASE_MAIN}/status.php`);
        const data = await res.json();
        if (data.disabled) {
            document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;min-height:100vh;background:#0f0f1a;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:20px;box-sizing:border-box;"><div><h1 style="font-size:1.5rem;margin-bottom:12px;">绔欑偣宸插叧闂?/h1><p style="color:#a0aec0;">鏈珯鏆傛椂鍋滄杩愯銆?/p></div></div>';
            return;
        }
    } catch (_) {}

    initTheme();
    await dataManager.fetchData();
    initNavigation();
    initScrollEffects();
    initAnimations();
    initGuestbook();
    initStorageJump();
    loadData();
    document.getElementById('currentYear').textContent = new Date().getFullYear();
});

function initTheme() {
    const settings = dataManager.getSettings();
    if (settings.theme === 'light') setTheme('light');
    else setTheme('dark');
    document.getElementById('themeToggle').addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        setTheme(next);
        const s = dataManager.getSettings();
        s.theme = next;
        dataManager.updateSettings(s);
    });
}

function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
}

function throttle(fn, delay) {
    let last = 0;
    return function (...args) {
        const now = Date.now();
        if (now - last >= delay) {
            last = now;
            fn.apply(this, args);
        }
    };
}

function initNavigation() {
    const navbar = document.querySelector('.navbar');
    const menuToggle = document.getElementById('menuToggle');
    const mobileMenu = document.getElementById('mobileMenu');
    const navLinks = document.querySelectorAll('.nav-link');
    const backToTop = document.getElementById('backToTop');

    window.addEventListener('scroll', throttle(() => {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
        backToTop.classList.toggle('visible', window.scrollY > 500);
        updateActiveNavLink();
    }, 50), { passive: true });

    menuToggle.addEventListener('click', () => {
        const open = mobileMenu.classList.toggle('active');
        menuToggle.classList.toggle('active', open);
        menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    navLinks.forEach(link => link.addEventListener('click', () => {
        menuToggle.classList.remove('active');
        mobileMenu.classList.remove('active');
        menuToggle.setAttribute('aria-expanded', 'false');
    }));

    backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

function updateActiveNavLink() {
    const sections = document.querySelectorAll('section[id]');
    const scrollPos = window.scrollY + 120;
    sections.forEach(section => {
        const top = section.offsetTop;
        const bottom = top + section.offsetHeight;
        const id = section.getAttribute('id');
        if (scrollPos >= top && scrollPos < bottom) {
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
            });
        }
    });
}

let _observer = null;
function getObserver() {
    if (_observer) return _observer;
    _observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) entry.target.classList.add('visible');
        });
    }, { threshold: 0.1 });
    return _observer;
}

function observe(container) {
    const observer = getObserver();
    (container || document).querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
}

function initScrollEffects() {
    observe(document);
}

function initAnimations() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
}

function initGuestbook() {
    const form = document.getElementById('guestbookForm');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const message = document.getElementById('guestMessage').value.trim();
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.innerHTML = '<span>提交留言</span><i class="fas fa-spinner fa-spin"></i>';
        const result = await dataManager.submitMessage({ name: '访客', message });
        if (result.success) {
            showToast(result.message || '留言成功', 'success');
            form.reset();
            await loadGuestbook();
        } else {
            showToast(result.message || '提交失败', 'error');
        }
        btn.disabled = false;
        btn.innerHTML = '<span>发送留言</span><i class="fas fa-paper-plane"></i>';
    });
}

const STORAGE_JUMP_KEY = 'storageJumpUrl';

function initStorageJump() {
    const jumpBtn = document.getElementById('storageJumpBtn');
    const hint = document.getElementById('storageJumpHint');
    const targetUrl = document.getElementById('storageTargetUrl');
    if (!jumpBtn || !hint || !targetUrl) return;

    fetch('config.json', { cache: 'no-store' })
        .then((res) => res.json())
        .then((config) => {
            const url = String(config?.[STORAGE_JUMP_KEY] || '').trim();
            const fallback = '#';
            const resolved = url || fallback;
            jumpBtn.setAttribute('href', resolved);
            hint.value = resolved === '#' ? '请在 config.json 里填写 storageJumpUrl' : '点击按钮会打开配置好的取货页面';
            targetUrl.textContent = resolved;
        })
        .catch(() => {
            jumpBtn.setAttribute('href', '#');
            hint.value = '无法读取 config.json';
            targetUrl.textContent = '-';
        });
}

function loadData() {
    const data = dataManager.getAll();
    loadHero(data.hero);
    loadIntro(data.intro);
    loadPlayers(data.players);
    loadMedia(data.media);
    loadProjects(data.projects);
    loadGuestbook();
    document.title = data.hero?.title || 'Huiyin Minecraft Server';
    document.getElementById('navName').textContent = data.hero?.title || 'Huiyin Server';
    document.getElementById('footerName').textContent = data.hero?.title || 'Huiyin Server';
}

function loadHero(hero) {
    if (!hero) return;
    document.getElementById('heroName').textContent = hero.title || '';
    document.getElementById('heroTitle').textContent = hero.subtitle || '';
    document.getElementById('heroDesc').textContent = hero.description || '';
    document.getElementById('heroBanner').src = hero.bannerImage || '';
    const stats = document.getElementById('heroStats');
    stats.innerHTML = (hero.stats || []).map(item => `<div class="hero-stat glass"><span>${escapeHtml(item.value)}</span><small>${escapeHtml(item.label)}</small></div>`).join('');
}

function loadIntro(intro) {
    if (!intro) return;
    document.getElementById('introTitle').textContent = intro.title || '服务器介绍';
    const copy = document.getElementById('introCopy');
    copy.innerHTML = `<h3>${escapeHtml(intro.title || '')}</h3>${(intro.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}`;
    const detail = document.getElementById('introDetail');
    detail.innerHTML = (intro.details || []).map(item => `<div class="detail-row"><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.value)}</span></div>`).join('');
    observe(copy.parentElement);
}

function loadPlayers(players) {
    const grid = document.getElementById('playersGrid');
    grid.innerHTML = (players || []).map(player => `
        <article class="player-card glass animate-on-scroll">
            <div class="player-skin"><div class="skin-box">${escapeHtml((player.name || '?').slice(0, 1))}</div></div>
            <div class="player-meta">
                <div class="player-top"><h3>${escapeHtml(player.name)}</h3><span>${escapeHtml(player.badge || '')}</span></div>
                <p class="player-role">${escapeHtml(player.role || '')}</p>
                <p class="player-bio">${escapeHtml(player.bio || '')}</p>
            </div>
        </article>
    `).join('');
    observe(grid);
}

function loadMedia(media) {
    const photos = document.getElementById('photoGrid');
    photos.innerHTML = (media?.photos || []).map(item => `
        <article class="media-card glass animate-on-scroll">
            <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.title)}">
            <div class="media-copy"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.caption || '')}</p></div>
        </article>
    `).join('');
    const videos = document.getElementById('videoGrid');
    videos.innerHTML = (media?.videos || []).map(item => `
        <article class="video-card glass animate-on-scroll">
            <iframe src="${escapeHtml(item.src)}" title="${escapeHtml(item.title)}" allowfullscreen loading="lazy"></iframe>
            <div class="media-copy"><h3>${escapeHtml(item.title)}</h3></div>
        </article>
    `).join('');
    observe(photos);
    observe(videos);
}

function loadProjects(projects) {
    const grid = document.getElementById('projectsGrid');
    grid.innerHTML = (projects || []).map(project => `
        <article class="project-card glass animate-on-scroll">
            <div class="project-info">
                <h3>${escapeHtml(project.name)}</h3>
                <p>${escapeHtml(project.description)}</p>
                <div class="project-tags">${(project.tags || []).map(tag => `<span class="project-tag">${escapeHtml(tag)}</span>`).join('')}</div>
                <div class="project-links">
                    <a href="${escapeHtml(project.repoUrl || '#')}" target="_blank" rel="noopener"><i class="fab fa-github"></i> 开源链接</a>
                    <a href="${escapeHtml(project.demoUrl || '#')}" target="_blank" rel="noopener"><i class="fas fa-arrow-up-right-from-square"></i> 演示</a>
                </div>
            </div>
        </article>
    `).join('');
    observe(grid);
}

async function loadGuestbook() {
    await dataManager.fetchMessages();
    const list = document.getElementById('guestbookList');
    const messages = dataManager.getMessages();
    if (!messages.length) {
        list.innerHTML = '<div class="empty-state-inline">还没有留言，来写第一条吧。</div>';
        return;
    }
    list.innerHTML = messages.slice(0, 6).map(msg => `<div class="guest-message"><p>${escapeHtml(msg.message)}</p><span>${escapeHtml(msg.date || '')}</span></div>`).join('');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}
