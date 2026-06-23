const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const ROOT = __dirname;
const API_DIR = path.join(ROOT, 'api');
const DATA_DIR = path.join(API_DIR, 'data');
const PORT = Number(process.env.PORT || 8080);

const DEFAULT_USERNAME = 'admin';
const DEFAULT_PASSWORD = '123456';
const SESSION_LIFETIME = 3600;
const AD_PROTECT_SECRET = 'a7f3b2c9d1e4f5a6b7c8d9e0f1a2b3c4d5e6f7';
const CANONICAL_AD_URL = 'https://www.rainyun.com/freehost_';
const DEFAULT_AVATAR = 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix';
const DISABLED_FILE = path.join(DATA_DIR, '.site_disabled');

const FILES = {
    auth: path.join(DATA_DIR, 'auth.json'),
    siteData: path.join(DATA_DIR, 'site_data.json'),
    sessions: path.join(DATA_DIR, 'sessions.json'),
    loginLogs: path.join(DATA_DIR, 'login_logs.json'),
    rateLimit: path.join(DATA_DIR, 'rate_limit.json'),
};

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
};

const DEFAULT_SITE_DATA = {
    profile: {
        name: '灏忕嫄鐙?,
        title: '鍏ㄦ爤寮€鍙戣€?& 璁捐甯?,
        description: '鐑埍鍒涢€犵編濂界殑鏁板瓧浣撻獙锛屼笓娉ㄤ簬鐜颁唬鍖栫殑缃戦〉璁捐涓庡紑鍙?,
        avatar: DEFAULT_AVATAR,
        siteName: '鎴戠殑涓婚〉',
    },
    about: {
        content: [
            '鎴戞槸涓€鍚嶇儹鐖辨妧鏈笌璁捐鐨勫叏鏍堝紑鍙戣€呫€傚湪杩囧幓鐨勫嚑骞撮噷锛屾垜涓€鐩磋嚧鍔涗簬鍒涢€犳棦缇庤鍙堝疄鐢ㄧ殑鏁板瓧浜у搧銆?,
            '鎴戠浉淇″ソ鐨勮璁′笉浠呬粎鏄瑙変笂鐨勭編鎰燂紝鏇存槸鐢ㄦ埛浣撻獙鐨勫畬缇庣粨鍚堛€傛瘡涓€涓」鐩紝鎴戦兘浼氬€炬敞鍏ㄩ儴鐨勭儹鎯呭拰涓撲笟鐭ヨ瘑銆?,
            '褰撴垜涓嶅湪鍐欎唬鐮佺殑鏃跺€欙紝浣犲彲鑳戒細鍙戠幇鎴戝湪鎺㈢储鏂版妧鏈€侀槄璇绘妧鏈崥瀹紝鎴栬€呬韩鍙椾竴鏉挅鍟＄殑鏃跺厜銆?,
        ],
        stats: { projects: 50, experience: 5, clients: 100 },
    },
    skills: [
        { id: 1, name: 'HTML / CSS', icon: 'fab fa-html5', description: '璇箟鍖?HTML5锛屽搷搴斿紡璁捐锛孋SS3 鍔ㄧ敾涓庡竷灞€', progress: 95 },
        { id: 2, name: 'JavaScript', icon: 'fab fa-js-square', description: 'ES6+, TypeScript, 鍓嶇妗嗘灦寮€鍙?, progress: 90 },
        { id: 3, name: 'React / Vue', icon: 'fab fa-react', description: '缁勪欢鍖栧紑鍙戯紝鐘舵€佺鐞嗭紝鍗曢〉搴旂敤', progress: 88 },
        { id: 4, name: 'Node.js', icon: 'fab fa-node-js', description: 'Express, Koa, RESTful API 寮€鍙?, progress: 85 },
        { id: 5, name: 'Python', icon: 'fab fa-python', description: 'Django, Flask, 鏁版嵁鍒嗘瀽涓庤嚜鍔ㄥ寲', progress: 82 },
        { id: 6, name: 'UI/UX 璁捐', icon: 'fas fa-palette', description: 'Figma, 鐢ㄦ埛浣撻獙璁捐, 鍘熷瀷鍒朵綔', progress: 80 },
    ],
    projects: [
        {
            id: 1,
            title: '鐢靛晢骞冲彴璁捐',
            description: '涓€涓幇浠ｅ寲鐨勭數鍟嗙綉绔欙紝鏀寔澶氱鏀粯鏂瑰紡鍜屽搷搴斿紡璁捐',
            image: 'https://picsum.photos/seed/project1/600/400',
            tags: ['React', 'Node.js', 'MongoDB'],
            demoUrl: '#',
            codeUrl: '#',
        },
        {
            id: 2,
            title: '浠诲姟绠＄悊搴旂敤',
            description: '绠€娲侀珮鏁堢殑浠诲姟绠＄悊宸ュ叿锛屾敮鎸佸洟闃熷崗浣滃拰瀹炴椂鍚屾',
            image: 'https://picsum.photos/seed/project2/600/400',
            tags: ['Vue.js', 'Firebase', 'Tailwind'],
            demoUrl: '#',
            codeUrl: '#',
        },
        {
            id: 3,
            title: '绀句氦濯掍綋浠〃鐩?,
            description: '绀句氦濯掍綋鏁版嵁鍒嗘瀽骞冲彴锛屽彲瑙嗗寲灞曠ず鍚勫钩鍙版暟鎹粺璁?,
            image: 'https://picsum.photos/seed/project3/600/400',
            tags: ['Python', 'D3.js', 'PostgreSQL'],
            demoUrl: '#',
            codeUrl: '#',
        },
    ],
    contact: {
        email: 'hello@example.com',
        phone: '+86 123 4567 8900',
        location: '涓浗锛屽寳浜?,
        wechat: 'my_wechat_id',
    },
    social: [
        { id: 1, platform: 'GitHub', icon: 'fab fa-github', url: 'https://github.com' },
        { id: 2, platform: '寰崥', icon: 'fab fa-weibo', url: 'https://weibo.com' },
        { id: 3, platform: 'LinkedIn', icon: 'fab fa-linkedin-in', url: 'https://linkedin.com' },
        { id: 4, platform: 'Twitter', icon: 'fab fa-twitter', url: 'https://twitter.com' },
    ],
    messages: [],
    settings: {
        theme: 'auto',
        autoThemeLight: '06:00',
        autoThemeDark: '18:00',
        personalizedAd: true,
    },
};

function ensureDir(dir) {
    fs.mkdirSync(dir, { recursive: true });
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function nowString() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function hexEqual(a, b) {
    try {
        const left = Buffer.from(a, 'hex');
        const right = Buffer.from(b, 'hex');
        return left.length === right.length && crypto.timingSafeEqual(left, right);
    } catch {
        return false;
    }
}

function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
    const iterations = 120000;
    const hash = crypto.pbkdf2Sync(String(password), Buffer.from(saltHex, 'hex'), iterations, 32, 'sha256').toString('hex');
    return `pbkdf2$sha256$${iterations}$${saltHex}$${hash}`;
}

function verifyPassword(password, stored) {
    if (typeof stored !== 'string') return false;
    const parts = stored.split('$');
    if (parts.length === 5 && parts[0] === 'pbkdf2') {
        const algo = parts[1];
        const iterations = Number(parts[2]);
        const saltHex = parts[3];
        const expectedHex = parts[4];
        if (algo !== 'sha256' || !Number.isFinite(iterations) || !saltHex || !expectedHex) {
            return false;
        }
        const derived = crypto.pbkdf2Sync(String(password), Buffer.from(saltHex, 'hex'), iterations, expectedHex.length / 2, 'sha256').toString('hex');
        return hexEqual(derived, expectedHex);
    }
    return false;
}

function readJson(file, fallback) {
    try {
        if (!fs.existsSync(file)) return fallback;
        const raw = fs.readFileSync(file, 'utf8').trim();
        if (!raw) return fallback;
        return JSON.parse(raw);
    } catch {
        return fallback;
    }
}

function writeJson(file, data) {
    ensureDir(path.dirname(file));
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

function ensureInitialFiles() {
    ensureDir(DATA_DIR);

    if (!fs.existsSync(FILES.auth)) {
        writeJson(FILES.auth, {
            username: DEFAULT_USERNAME,
            password: hashPassword(DEFAULT_PASSWORD),
            created_at: nowString(),
        });
    }

    if (!fs.existsSync(FILES.siteData)) {
        writeJson(FILES.siteData, clone(DEFAULT_SITE_DATA));
    }

    if (!fs.existsSync(FILES.sessions)) writeJson(FILES.sessions, {});
    if (!fs.existsSync(FILES.loginLogs)) writeJson(FILES.loginLogs, []);
    if (!fs.existsSync(FILES.rateLimit)) writeJson(FILES.rateLimit, {});
}

function getSiteData() {
    const data = readJson(FILES.siteData, null);
    if (data && typeof data === 'object') {
        return data;
    }
    const fallback = clone(DEFAULT_SITE_DATA);
    writeJson(FILES.siteData, fallback);
    return fallback;
}

function setSiteData(data) {
    writeJson(FILES.siteData, data);
}

function getAuthData() {
    const auth = readJson(FILES.auth, null);
    if (auth && typeof auth === 'object' && auth.username && auth.password) {
        return auth;
    }
    const fallback = {
        username: DEFAULT_USERNAME,
        password: hashPassword(DEFAULT_PASSWORD),
        created_at: nowString(),
    };
    writeJson(FILES.auth, fallback);
    return fallback;
}

function getRequestHeaders(req) {
    const headers = {};
    for (const [key, value] of Object.entries(req.headers || {})) {
        headers[key.toLowerCase()] = value;
    }
    return headers;
}

function getBearerToken(req) {
    const headers = getRequestHeaders(req);
    const auth = headers.authorization || '';
    return auth.replace(/^Bearer\s+/i, '').trim();
}

function validateSession(req) {
    const token = getBearerToken(req);
    if (!token) return null;

    const sessions = readJson(FILES.sessions, {});
    const session = sessions[token];
    if (!session) return null;

    const createdAt = Number(session.created_at || 0);
    if (Date.now() / 1000 - createdAt < SESSION_LIFETIME) {
        return { token, ...session };
    }

    delete sessions[token];
    writeJson(FILES.sessions, sessions);
    return null;
}

function requireAuth(req, res) {
    const session = validateSession(req);
    if (session) return session;
    sendJson(res, 401, { success: false, message: '鏈櫥褰曟垨浼氳瘽宸茶繃鏈? });
    return null;
}

function normalizeText(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function trimTrailingSlashes(value) {
    return String(value ?? '').trim().replace(/\/+$/, '');
}

function getDefaultData() {
    return clone(DEFAULT_SITE_DATA);
}

function send(res, statusCode, headers, body) {
    res.writeHead(statusCode, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        ...headers,
    });
    res.end(body);
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
    send(res, statusCode, { 'Content-Type': contentType }, text);
}

function sendJson(res, statusCode, payload) {
    send(res, statusCode, { 'Content-Type': 'application/json; charset=utf-8' }, JSON.stringify(payload));
}

function parseBody(req) {
    return new Promise((resolve) => {
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => {
            if (!chunks.length) return resolve({});
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) return resolve({});
            try {
                resolve(JSON.parse(raw));
            } catch {
                resolve({});
            }
        });
        req.on('error', () => resolve({}));
    });
}

function safeResolve(urlPath) {
    const relative = decodeURIComponent(urlPath).replace(/^\/+/, '');
    const resolved = path.resolve(ROOT, relative || '.');
    const rootResolved = path.resolve(ROOT);
    if (resolved === rootResolved || resolved.startsWith(rootResolved + path.sep)) {
        return resolved;
    }
    return null;
}

function contentTypeFor(filePath) {
    return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function serveFile(res, filePath) {
    try {
        const data = fs.readFileSync(filePath);
        send(res, 200, { 'Content-Type': contentTypeFor(filePath) }, data);
    } catch {
        sendText(res, 404, 'Not Found');
    }
}

function isBlockedDataPath(urlPath) {
    return urlPath === '/api/data' || urlPath === '/api/data/' || urlPath.startsWith('/api/data/');
}

function createLoginAttempt(username, success, req) {
    const logs = readJson(FILES.loginLogs, []);
    if (Array.isArray(logs) && logs.length >= 100) logs.shift();
    logs.push({
        username,
        success,
        ip: req.socket.remoteAddress || 'unknown',
        user_agent: req.headers['user-agent'] || 'unknown',
        time: nowString(),
    });
    writeJson(FILES.loginLogs, logs);
}

function checkRateLimit(ip) {
    const rateLimit = readJson(FILES.rateLimit, {});
    const now = Math.floor(Date.now() / 1000);
    const windowSeconds = 60;
    const maxRequests = 3;

    for (const [key, entry] of Object.entries(rateLimit)) {
        if (!entry || now - Number(entry.time || 0) > windowSeconds) {
            delete rateLimit[key];
        }
    }

    if (rateLimit[ip]) {
        if (Number(rateLimit[ip].count || 0) >= maxRequests) {
            writeJson(FILES.rateLimit, rateLimit);
            return true;
        }
        rateLimit[ip].count = Number(rateLimit[ip].count || 0) + 1;
    } else {
        rateLimit[ip] = { time: now, count: 1 };
    }

    writeJson(FILES.rateLimit, rateLimit);
    return false;
}

function getSiteDisabled() {
    return fs.existsSync(DISABLED_FILE);
}

function deleteRecursive(target) {
    if (!target || !fs.existsSync(target)) return;
    const stat = fs.statSync(target);
    if (stat.isDirectory()) {
        for (const entry of fs.readdirSync(target)) {
            deleteRecursive(path.join(target, entry));
        }
        fs.rmdirSync(target);
    } else {
        fs.unlinkSync(target);
    }
}

function safeDelete(target) {
    const resolved = path.resolve(target);
    const rootResolved = path.resolve(ROOT);
    if (resolved === rootResolved || !resolved.startsWith(rootResolved + path.sep)) {
        return false;
    }
    deleteRecursive(resolved);
    return true;
}

function handleNukePage() {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>绔欓暱宸茶窇璺?/title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: #e2e8f0;
            font-family: "Microsoft YaHei", sans-serif;
            text-align: center;
            padding: 20px;
        }
        .box {
            max-width: 420px;
            padding: 48px 40px;
            background: rgba(255,255,255,0.06);
            border-radius: 24px;
            border: 1px solid rgba(255,255,255,0.1);
        }
        h1 { font-size: 2rem; margin-bottom: 16px; font-weight: 600; }
        p { color: #94a3b8; font-size: 1rem; line-height: 1.6; }
    </style>
</head>
<body>
    <div class="box">
        <h1>绔欓暱宸茶窇璺?/h1>
        <p>鏈珯宸插仠姝㈣繍琛岋紝鎰熻阿鏇剧粡鐨勮闂€?/p>
    </div>
</body>
</html>`;
}

async function handleStatus(req, res) {
    sendJson(res, 200, { disabled: getSiteDisabled() });
}

async function handleVerifyAd(req, res, body) {
    const href = trimTrailingSlashes(body.href || '');
    const canonical = trimTrailingSlashes(CANONICAL_AD_URL);
    sendJson(res, 200, { valid: href !== '' && href === canonical });
}

async function handleDisable(req, res, body) {
    if ((body.secret || '') !== AD_PROTECT_SECRET) {
        sendJson(res, 403, { success: false, message: 'Forbidden' });
        return;
    }
    fs.writeFileSync(DISABLED_FILE, nowString(), 'utf8');
    sendJson(res, 200, { success: true, message: 'OK' });
}

async function handleAuth(req, res, action, body) {
    switch (action) {
        case 'login': {
            const username = String(body.username || '').trim();
            const password = String(body.password || '');
            if (!username || !password) {
                sendJson(res, 200, { success: false, message: '鐢ㄦ埛鍚嶅拰瀵嗙爜涓嶈兘涓虹┖' });
                return;
            }
            const auth = getAuthData();
            if (username !== auth.username || !verifyPassword(password, auth.password)) {
                createLoginAttempt(username, false, req);
                sendJson(res, 200, { success: false, message: '鐢ㄦ埛鍚嶆垨瀵嗙爜閿欒' });
                return;
            }
            const token = crypto.randomBytes(32).toString('hex');
            const sessions = readJson(FILES.sessions, {});
            sessions[token] = {
                username,
                created_at: Math.floor(Date.now() / 1000),
                ip: req.socket.remoteAddress || 'unknown',
            };
            writeJson(FILES.sessions, sessions);
            createLoginAttempt(username, true, req);
            sendJson(res, 200, {
                success: true,
                message: '鐧诲綍鎴愬姛',
                data: {
                    token,
                    username,
                    expires_in: SESSION_LIFETIME,
                },
            });
            return;
        }
        case 'logout': {
            const token = getBearerToken(req);
            if (token) {
                const sessions = readJson(FILES.sessions, {});
                delete sessions[token];
                writeJson(FILES.sessions, sessions);
            }
            sendJson(res, 200, { success: true, message: '宸茬櫥鍑? });
            return;
        }
        case 'check': {
            const session = validateSession(req);
            if (session) {
                sendJson(res, 200, { success: true, message: '浼氳瘽鏈夋晥', data: { username: session.username } });
            } else {
                sendJson(res, 200, { success: false, message: '鏈櫥褰曟垨浼氳瘽宸茶繃鏈? });
            }
            return;
        }
        case 'update': {
            const session = requireAuth(req, res);
            if (!session) return;
            const newUsername = String(body.newUsername || '').trim();
            const newPassword = String(body.newPassword || '');
            const currentPassword = String(body.currentPassword || '');
            if (!currentPassword) {
                sendJson(res, 200, { success: false, message: '璇疯緭鍏ュ綋鍓嶅瘑鐮? });
                return;
            }
            if (!newUsername && !newPassword) {
                sendJson(res, 200, { success: false, message: '璇疯緭鍏ユ柊鐢ㄦ埛鍚嶆垨鏂板瘑鐮? });
                return;
            }
            const auth = getAuthData();
            if (!verifyPassword(currentPassword, auth.password)) {
                sendJson(res, 200, { success: false, message: '褰撳墠瀵嗙爜閿欒' });
                return;
            }
            if (newUsername) auth.username = newUsername;
            if (newPassword) auth.password = hashPassword(newPassword);
            auth.updated_at = nowString();
            writeJson(FILES.auth, auth);

            if (session.token) {
                const sessions = readJson(FILES.sessions, {});
                if (sessions[session.token]) {
                    sessions[session.token].username = auth.username;
                    writeJson(FILES.sessions, sessions);
                }
            }

            sendJson(res, 200, {
                success: true,
                message: '璐﹀彿淇℃伅鏇存柊鎴愬姛',
                data: { username: auth.username },
            });
            return;
        }
        default:
            sendJson(res, 200, { success: false, message: '鏃犳晥鐨勬搷浣? });
    }
}

async function handleData(req, res, action, body) {
    switch (action) {
        case 'get': {
            sendJson(res, 200, { success: true, message: '鑾峰彇鎴愬姛', data: getSiteData() });
            return;
        }
        case 'save': {
            const allowedSections = ['hero', 'intro', 'players', 'media', 'projects', 'messages', 'settings', 'profile', 'about', 'skills', 'contact', 'social'];
            const allowedSections = ['profile', 'about', 'skills', 'projects', 'contact', 'social', 'settings'];
            const section = String(body.section || '').trim();
            const data = body.data;
            if (!section || data === undefined || data === null) {
                sendJson(res, 200, { success: false, message: '鍙傛暟閿欒' });
                return;
            }
            if (!allowedSections.includes(section)) {
                sendJson(res, 200, { success: false, message: '涓嶅厑璁镐繚瀛樼殑妯″潡' });
                return;
            }
            const siteData = getSiteData();
            siteData[section] = data;
            const legacyMap = { profile: "hero", about: "intro", skills: "players", contact: "settings", social: "settings" };
            siteData[section] = data;
            if (legacyMap[section]) {
                siteData[legacyMap[section]] = data;
            }
        case 'export': {
            if (!requireAuth(req, res)) return;
            sendJson(res, 200, { success: true, message: '瀵煎嚭鎴愬姛', data: getSiteData() });
            return;
        }
        case 'import': {
            if (!requireAuth(req, res)) return;
            const importData = body.data;
            if (!importData || typeof importData !== 'object' || Array.isArray(importData)) {
                sendJson(res, 200, { success: false, message: '瀵煎叆鏁版嵁鏍煎紡閿欒' });
                return;
            }
            importData.updated_at = nowString();
            importData.imported_at = nowString();
            setSiteData(importData);
            sendJson(res, 200, { success: true, message: '瀵煎叆鎴愬姛' });
            return;
        }
        case 'reset': {
            if (!requireAuth(req, res)) return;
            const defaults = getDefaultData();
            defaults.reset_at = nowString();
            setSiteData(defaults);
            sendJson(res, 200, { success: true, message: '鏁版嵁宸查噸缃? });
            return;
        }
        default:
            sendJson(res, 200, { success: false, message: '鏃犳晥鐨勬搷浣? });
    }
}

async function handleMessage(req, res, action, body) {
    switch (action) {
        case 'submit': {
            const name = String(body.name || '').trim();
            const email = String(body.email || '').trim();
            const message = String(body.message || '').trim();
            if (!name || !email || !message) {
            if (!message) {
                sendJson(res, 200, { success: false, message: "请先输入留言内容" });
                return;
            }
            if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                sendJson(res, 200, { success: false, message: "邮箱格式不正确" });
                return;
            }
                sendJson(res, 200, { success: false, message: '鐣欒█鍐呭涓嶈兘瓒呰繃1000瀛? });
                return;
            }
            const ip = req.socket.remoteAddress || 'unknown';
            const ip = req.socket.remoteAddress || "unknown";
                sendJson(res, 200, { success: false, message: '鎿嶄綔杩囦簬棰戠箒锛岃绋嶅悗鍐嶈瘯' });
                return;
            }
            const siteData = getSiteData();
            const messages = Array.isArray(siteData.messages) ? siteData.messages : [];
            const newMessage = {
                id: `${Date.now()}${Math.floor(Math.random() * 900 + 100)}`,
                name: normalizeText(name),
                name: normalizeText(name || "访客"),
                message: normalizeText(message),
                ip,
                read: false,
                date: new Date().toISOString(),
            };
            messages.unshift(newMessage);
            siteData.messages = messages.slice(0, 200);
            setSiteData(siteData);
            sendJson(res, 200, { success: true, message: '鐣欒█鎻愪氦鎴愬姛锛屾劅璋㈡偍鐨勫弽棣堬紒' });
            sendJson(res, 200, { success: true, message: "留言提交成功，感谢您的反馈！" });
        }
        case 'list': {
            if (!requireAuth(req, res)) return;
            const siteData = getSiteData();
            const messages = Array.isArray(siteData.messages) ? siteData.messages : [];
            const unread = messages.filter((m) => !m.read).length;
            sendJson(res, 200, {
                success: true,
                message: '鑾峰彇鎴愬姛',
                data: { messages, total: messages.length, unread },
            });
            return;
        }
        case 'read': {
            if (!requireAuth(req, res)) return;
            const id = String(body.id || '');
            if (!id) {
                sendJson(res, 200, { success: false, message: '鍙傛暟閿欒' });
                return;
            }
            const siteData = getSiteData();
            const messages = Array.isArray(siteData.messages) ? siteData.messages : [];
            let found = false;
            for (const msg of messages) {
                if (String(msg.id) === id) {
                    msg.read = true;
                    found = true;
                    break;
                }
            }
            if (!found) {
                sendJson(res, 200, { success: false, message: '鐣欒█涓嶅瓨鍦? });
                return;
            }
            siteData.messages = messages;
            setSiteData(siteData);
            sendJson(res, 200, { success: true, message: '宸叉爣璁颁负宸茶' });
            return;
        }
        case 'delete': {
            if (!requireAuth(req, res)) return;
            const id = String(body.id || '');
            if (!id) {
                sendJson(res, 200, { success: false, message: '鍙傛暟閿欒' });
                return;
            }
            const siteData = getSiteData();
            const messages = Array.isArray(siteData.messages) ? siteData.messages : [];
            const filtered = messages.filter((msg) => String(msg.id) !== id);
            if (filtered.length === messages.length) {
                sendJson(res, 200, { success: false, message: '鐣欒█涓嶅瓨鍦? });
                return;
            }
            siteData.messages = filtered;
            setSiteData(siteData);
            sendJson(res, 200, { success: true, message: '鐣欒█宸插垹闄? });
            return;
        }
        default:
            sendJson(res, 200, { success: false, message: '鏃犳晥鐨勬搷浣? });
    }
}

async function handleNuke(req, res, body) {
    if (req.method !== 'POST') {
        sendJson(res, 405, { success: false, message: '浠呮敮鎸?POST' });
        return;
    }
    const password = String(body.password || '');
    const auth = getAuthData();
    if (!password || !verifyPassword(password, auth.password)) {
        sendJson(res, 200, { success: false, message: '瀵嗙爜閿欒' });
        return;
    }

    const indexPath = path.join(ROOT, 'index.html');
    fs.writeFileSync(indexPath, handleNukePage(), 'utf8');

    for (const dir of ['admin', 'css', 'js']) {
        safeDelete(path.join(ROOT, dir));
    }

    if (fs.existsSync(API_DIR)) {
        for (const entry of fs.readdirSync(API_DIR)) {
            safeDelete(path.join(API_DIR, entry));
        }
        try {
            fs.rmdirSync(API_DIR);
        } catch {
            // ignore
        }
    }

    for (const file of ['.htaccess', '浼樼偣.txt']) {
        safeDelete(path.join(ROOT, file));
    }

    sendJson(res, 200, { success: true, message: '绔欑偣宸插叧闂紝浠呬繚鐣欒窇璺〉' });
}

async function routeApi(req, res, pathname, body) {
    const parsed = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    const action = parsed.searchParams.get('action') || '';
    const fileName = path.basename(pathname);

    if (fileName === 'status.php') {
        await handleStatus(req, res);
        return;
    }
    if (fileName === 'verify_ad.php') {
        await handleVerifyAd(req, res, body);
        return;
    }
    if (fileName === 'disable.php') {
        await handleDisable(req, res, body);
        return;
    }
    if (fileName === 'auth.php') {
        await handleAuth(req, res, action, body);
        return;
    }
    if (fileName === 'data.php') {
        await handleData(req, res, action, body);
        return;
    }
    if (fileName === 'message.php') {
        await handleMessage(req, res, action, body);
        return;
    }
    if (fileName === 'nuke.php') {
        await handleNuke(req, res, body);
        return;
    }

    if (pathname === '/api/ad_protect.php' || pathname === '/api/config.php' || pathname === '/api/data/index.php') {
        sendText(res, 403, 'Forbidden');
        return;
    }

    sendText(res, 404, 'Not Found');
}

function resolveStaticPath(pathname) {
    if (pathname === '/' || pathname === '') {
        return path.join(ROOT, 'index.html');
    }
    if (pathname === '/admin') {
        return path.join(ROOT, 'admin', 'index.html');
    }
    if (pathname === '/admin/') {
        return path.join(ROOT, 'admin', 'index.html');
    }
    if (isBlockedDataPath(pathname)) {
        return null;
    }

    const relative = pathname.replace(/^\/+/, '');
    const resolved = safeResolve(relative);
    if (!resolved) return null;
    return resolved;
}

async function requestHandler(req, res) {
    const parsed = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = parsed.pathname;

    if (req.method === 'OPTIONS') {
        send(res, 200, {}, '');
        return;
    }

    const isApi = pathname.startsWith('/api/');
    if (isApi && pathname.endsWith('.php')) {
        const body = req.method === 'POST' ? await parseBody(req) : {};
        await routeApi(req, res, pathname, body);
        return;
    }

    if (isBlockedDataPath(pathname)) {
        sendText(res, 403, 'Forbidden');
        return;
    }

    const filePath = resolveStaticPath(pathname);
    if (!filePath) {
        sendText(res, 404, 'Not Found');
        return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        serveFile(res, filePath);
        return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        const indexHtml = path.join(filePath, 'index.html');
        if (fs.existsSync(indexHtml)) {
            serveFile(res, indexHtml);
            return;
        }
    }

    sendText(res, 404, 'Not Found');
}

async function main() {
    ensureInitialFiles();

    const server = http.createServer((req, res) => {
        requestHandler(req, res).catch((error) => {
            console.error('Request failed:', error);
            if (!res.headersSent) {
                sendText(res, 500, 'Internal Server Error');
            } else {
                try {
                    res.end();
                } catch {
                    // ignore
                }
            }
        });
    });

    server.listen(PORT, '127.0.0.1', () => {
        console.log(`Windows-compatible server running at http://127.0.0.1:${PORT}/`);
    });

    server.on('error', (error) => {
        console.error('Server error:', error.message);
        process.exitCode = 1;
    });
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
