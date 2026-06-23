import base64
import hashlib
import hmac
import json
import os
import secrets
import sys
import threading
import time
import urllib.parse
import urllib.error
import urllib.request
from http import HTTPStatus
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path

ROOT = Path(__file__).resolve().parent
API_DIR = ROOT / "api"
DATA_DIR = API_DIR / "data"
CONFIG_FILE = ROOT / "config.json"
DEFAULT_PORT = int(os.environ.get("PORT", "80"))
PORT = DEFAULT_PORT
DEFAULT_STORAGE_API_BASE_URL = ""

DEFAULT_USERNAME = "admin"
DEFAULT_PASSWORD = "123456"
SESSION_LIFETIME = 3600
AD_PROTECT_SECRET = "a7f3b2c9d1e4f5a6b7c8d9e0f1a2b3c4d5e6f7"
CANONICAL_AD_URL = "https://www.rainyun.com/freehost_"
DEFAULT_AVATAR = "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
DISABLED_FILE = DATA_DIR / ".site_disabled"
LEGACY_SECTION_ALIASES = {
    "profile": "hero",
    "about": "intro",
    "skills": "players",
    "contact": "settings",
    "social": "settings",
}

FILES = {
    "auth": DATA_DIR / "auth.json",
    "siteData": DATA_DIR / "site_data.json",
    "sessions": DATA_DIR / "sessions.json",
    "loginLogs": DATA_DIR / "login_logs.json",
    "rateLimit": DATA_DIR / "rate_limit.json",
}

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}

DEFAULT_SITE_DATA = {
    "hero": {
        "title": "Huiyin Minecraft Server",
        "subtitle": "生存、建筑、冒险、社区",
        "description": "这是一个适合长期游玩的 Minecraft 服务器，保留原版节奏，也欢迎合作建造、活动和作品展示。",
        "stats": [
            {"label": "版本", "value": "1.21.x"},
            {"label": "模式", "value": "Survival / Community"},
            {"label": "在线", "value": "24/7"},
        ],
        "bannerImage": "https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg",
    },
    "intro": {
        "title": "服务器介绍",
        "paragraphs": [
            "我们希望它像一个长期经营的小世界，而不是一次性开荒服。",
            "玩家可以自由建造、组队探索、参与活动，也可以把自己的作品放到展示区。",
            "如果你喜欢稳定、慢节奏、能一直回来看看的 Minecraft 社区，这里就是。",
        ],
        "details": [
            {"label": "服务器名", "value": "Huiyin"},
            {"label": "开放方向", "value": "生存 / 建筑 / 活动"},
            {"label": "访问地址", "value": "play.huiyin.fun"},
            {"label": "语音/群组", "value": "由管理员后台配置"},
        ],
    },
    "players": [
        {"name": "Huiyin", "role": "服主", "bio": "负责规则、活动和整体方向。", "skin": "Huiyin", "badge": "Owner"},
        {"name": "Aster", "role": "建筑师", "bio": "主理公共建筑和场景设计。", "skin": "Aster", "badge": "Builder"},
        {"name": "Nora", "role": "探险家", "bio": "负责远征、地形发现和资源路线。", "skin": "Nora", "badge": "Explorer"},
    ],
    "media": {
        "photos": [
            {"title": "主城夜景", "caption": "灯光与街区会随着活动持续更新。", "src": "https://img.youtube.com/vi/Rla3FUlxJdE/hqdefault.jpg"},
            {"title": "出生点广场", "caption": "新人落地就能看到的第一个区域。", "src": "https://img.youtube.com/vi/jLuJbSjo7NA/hqdefault.jpg"},
            {"title": "远征地图", "caption": "每次开荒都会留下新的地形故事。", "src": "https://img.youtube.com/vi/wJO_vIDZn-I/hqdefault.jpg"},
            {"title": "活动现场", "caption": "社区活动和合作建造会放进相册。", "src": "https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg"},
        ],
        "videos": [
            {"title": "官方预告", "src": "https://www.youtube.com/embed/MmB9b5njVbA", "poster": "https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg"},
            {"title": "电影预告", "src": "https://www.youtube.com/embed/wJO_vIDZn-I", "poster": "https://img.youtube.com/vi/wJO_vIDZn-I/hqdefault.jpg"},
        ],
    },
    "projects": [
        {"name": "地图插件仓库", "description": "服务器地图、标记和传送组件的开源仓库。", "repoUrl": "https://github.com/", "demoUrl": "#", "tags": ["Map", "Plugin", "Open Source"]},
        {"name": "活动脚本集合", "description": "活动、签到、抽奖与公告脚本的整理仓库。", "repoUrl": "https://github.com/", "demoUrl": "#", "tags": ["Events", "Scripts"]},
        {"name": "资源包项目", "description": "给服务器统一风格使用的轻量资源包。", "repoUrl": "https://github.com/", "demoUrl": "#", "tags": ["Resource Pack", "Art"]},
    ],
    "messages": [],
    "settings": {"theme": "dark", "accent": "emerald", "autoThemeLight": "06:00", "autoThemeDark": "18:00", "motion": True},
}

_lock = threading.RLock()


def now_string():
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime())


def ensure_dir(path: Path):
    path.mkdir(parents=True, exist_ok=True)


def clone(value):
    return json.loads(json.dumps(value))


def read_json(file: Path, fallback):
    try:
        if not file.exists():
            return fallback
        raw = file.read_text(encoding="utf-8").strip()
        if not raw:
            return fallback
        return json.loads(raw)
    except Exception:
        return fallback


def write_json(file: Path, data):
    ensure_dir(file.parent)
    file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def load_server_port():
    config = read_json(CONFIG_FILE, {})
    if not isinstance(config, dict):
        return DEFAULT_PORT
    try:
        port = int(config.get("port", DEFAULT_PORT))
    except Exception:
        return DEFAULT_PORT
    if port < 1 or port > 65535:
        return DEFAULT_PORT
    return port


def load_storage_api_base_url():
    config = read_json(CONFIG_FILE, {})
    if not isinstance(config, dict):
        return DEFAULT_STORAGE_API_BASE_URL
    return str(config.get("storageApiBaseUrl", DEFAULT_STORAGE_API_BASE_URL) or "").strip().rstrip("/")


def hex_equal(a: str, b: str) -> bool:
    try:
        return hmac.compare_digest(bytes.fromhex(a), bytes.fromhex(b))
    except Exception:
        return False


def hash_password(password: str, salt_hex: str | None = None) -> str:
    salt_hex = salt_hex or secrets.token_hex(16)
    iterations = 120000
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), iterations, dklen=32)
    return f"pbkdf2$sha256${iterations}${salt_hex}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if not isinstance(stored, str):
        return False
    parts = stored.split("$")
    if len(parts) == 5 and parts[0] == "pbkdf2":
        algo, iterations, salt_hex, expected_hex = parts[1], parts[2], parts[3], parts[4]
        if algo != "sha256":
            return False
        try:
            iterations = int(iterations)
        except Exception:
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), iterations, dklen=len(expected_hex) // 2)
        return hex_equal(dk.hex(), expected_hex)
    return False


def ensure_initial_files():
    ensure_dir(DATA_DIR)
    if not CONFIG_FILE.exists():
        write_json(CONFIG_FILE, {"port": DEFAULT_PORT})
    if not FILES["auth"].exists():
        write_json(FILES["auth"], {"username": DEFAULT_USERNAME, "password": hash_password(DEFAULT_PASSWORD), "created_at": now_string()})
    if not FILES["siteData"].exists():
        write_json(FILES["siteData"], clone(DEFAULT_SITE_DATA))
    for key in ("sessions", "loginLogs", "rateLimit"):
        if not FILES[key].exists():
            write_json(FILES[key], {} if key != "loginLogs" else [])


def get_site_data():
    data = read_json(FILES["siteData"], None)
    if isinstance(data, dict):
        return data
    fallback = clone(DEFAULT_SITE_DATA)
    write_json(FILES["siteData"], fallback)
    return fallback


def set_site_data(data):
    write_json(FILES["siteData"], data)


def get_auth_data():
    auth = read_json(FILES["auth"], None)
    if isinstance(auth, dict) and auth.get("username") and auth.get("password"):
        return auth
    fallback = {"username": DEFAULT_USERNAME, "password": hash_password(DEFAULT_PASSWORD), "created_at": now_string()}
    write_json(FILES["auth"], fallback)
    return fallback


def headers_lower(handler):
    return {k.lower(): v for k, v in handler.headers.items()}


def bearer_token(handler):
    auth = headers_lower(handler).get("authorization", "")
    return auth.replace("Bearer ", "").replace("bearer ", "").strip()


def validate_session(handler):
    token = bearer_token(handler)
    if not token:
        return None
    with _lock:
        sessions = read_json(FILES["sessions"], {})
        session = sessions.get(token)
        if not session:
            return None
        created = int(session.get("created_at", 0))
        if int(time.time()) - created < SESSION_LIFETIME:
            return {"token": token, **session}
        sessions.pop(token, None)
        write_json(FILES["sessions"], sessions)
        return None


def require_auth(handler):
    session = validate_session(handler)
    return session


def normalize_text(value):
    return str(value or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;")


def trim_trailing_slashes(value):
    return str(value or "").strip().rstrip("/")


def send_bytes(handler, status, content_type, body):
    handler.send_response(status)
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
    handler.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
    handler.send_header("Pragma", "no-cache")
    handler.send_header("Expires", "0")
    handler.send_header("Content-Type", content_type)
    handler.end_headers()
    handler.wfile.write(body)


def send_text(handler, status, text, content_type="text/plain; charset=utf-8"):
    send_bytes(handler, status, content_type, text.encode("utf-8"))


def send_json(handler, status, payload):
    send_bytes(handler, status, "application/json; charset=utf-8", json.dumps(payload, ensure_ascii=False).encode("utf-8"))


def parse_body(handler):
    length = int(handler.headers.get("Content-Length") or 0)
    raw = handler.rfile.read(length) if length > 0 else b""
    if not raw:
        return {}
    try:
        return json.loads(raw.decode("utf-8"))
    except Exception:
        return {}


def safe_resolve(url_path):
    relative = urllib.parse.unquote(url_path).lstrip("/")
    resolved = (ROOT / relative).resolve()
    try:
        resolved.relative_to(ROOT)
        return resolved
    except Exception:
        return None


def content_type_for(file_path):
    return MIME_TYPES.get(file_path.suffix.lower(), "application/octet-stream")


def serve_file(handler, file_path):
    try:
        data = file_path.read_bytes()
        send_bytes(handler, 200, content_type_for(file_path), data)
    except Exception:
        send_text(handler, 404, "Not Found")


def read_raw_body(handler):
    length = int(handler.headers.get("Content-Length") or 0)
    return handler.rfile.read(length) if length > 0 else b""


def proxy_storage_api(handler, pathname):
    base_url = load_storage_api_base_url()
    if not base_url:
        send_json(handler, 503, {"success": False, "message": "Storage API is not configured"})
        return

    upstream_path = pathname[len("/storage-api"):]
    if not upstream_path:
        upstream_path = "/"
    parsed = urllib.parse.urlparse(handler.path)
    target_url = f"{base_url}{upstream_path}"
    if parsed.query:
        target_url = f"{target_url}?{parsed.query}"

    headers = {"Accept": handler.headers.get("Accept", "application/json")}
    content_type = handler.headers.get("Content-Type")
    if content_type:
        headers["Content-Type"] = content_type
    authorization = handler.headers.get("Authorization")
    if authorization:
        headers["Authorization"] = authorization

    body = read_raw_body(handler) if handler.command in ("POST", "PUT", "PATCH") else None
    request = urllib.request.Request(target_url, data=body, headers=headers, method=handler.command)
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            response_body = response.read()
            response_type = response.headers.get("Content-Type") or "application/json; charset=utf-8"
            send_bytes(handler, response.status, response_type, response_body)
    except urllib.error.HTTPError as error:
        response_body = error.read()
        response_type = error.headers.get("Content-Type") if error.headers else None
        send_bytes(handler, error.code, response_type or "application/json; charset=utf-8", response_body)
    except Exception:
        send_json(handler, 502, {"success": False, "message": "Upstream storage service unavailable"})


def is_blocked_data_path(url_path):
    return url_path in ("/api/data", "/api/data/") or url_path.startswith("/api/data/")


def create_login_attempt(username, success, handler):
    with _lock:
        logs = read_json(FILES["loginLogs"], [])
        if isinstance(logs, list) and len(logs) >= 100:
            logs.pop(0)
        logs.append(
            {
                "username": username,
                "success": success,
                "ip": handler.client_address[0] if handler.client_address else "unknown",
                "user_agent": handler.headers.get("User-Agent", "unknown"),
                "time": now_string(),
            }
        )
        write_json(FILES["loginLogs"], logs)


def check_rate_limit(ip):
    with _lock:
        rate = read_json(FILES["rateLimit"], {})
        now = int(time.time())
        window_seconds = 60
        max_requests = 3
        for key, entry in list(rate.items()):
            if not isinstance(entry, dict) or now - int(entry.get("time", 0)) > window_seconds:
                rate.pop(key, None)
        if ip in rate:
            if int(rate[ip].get("count", 0)) >= max_requests:
                write_json(FILES["rateLimit"], rate)
                return True
            rate[ip]["count"] = int(rate[ip].get("count", 0)) + 1
        else:
            rate[ip] = {"time": now, "count": 1}
        write_json(FILES["rateLimit"], rate)
        return False


def get_site_disabled():
    return DISABLED_FILE.exists()


def delete_recursive(target: Path):
    if not target.exists():
        return
    if target.is_dir():
        for entry in target.iterdir():
            delete_recursive(entry)
        try:
            target.rmdir()
        except Exception:
            pass
    else:
        try:
            target.unlink()
        except Exception:
            pass


def safe_delete(target: Path):
    try:
        resolved = target.resolve()
        if resolved == ROOT or ROOT not in resolved.parents:
            return False
        delete_recursive(resolved)
        return True
    except Exception:
        return False


def handle_status(handler, _body):
    send_json(handler, 200, {"disabled": get_site_disabled()})


def handle_verify_ad(handler, body):
    href = trim_trailing_slashes(body.get("href", ""))
    canonical = trim_trailing_slashes(CANONICAL_AD_URL)
    send_json(handler, 200, {"valid": href != "" and href == canonical})


def handle_disable(handler, body):
    if body.get("secret", "") != AD_PROTECT_SECRET:
        send_json(handler, 403, {"success": False, "message": "Forbidden"})
        return
    DISABLED_FILE.write_text(now_string(), encoding="utf-8")
    send_json(handler, 200, {"success": True, "message": "OK"})


def handle_auth(handler, action, body):
    if action == "login":
        username = str(body.get("username", "")).strip()
        password = str(body.get("password", ""))
        if not username or not password:
            send_json(handler, 200, {"success": False, "message": "鐢ㄦ埛鍚嶅拰瀵嗙爜涓嶈兘涓虹┖"})
            return
        auth = get_auth_data()
        if username != auth.get("username") or not verify_password(password, auth.get("password", "")):
            create_login_attempt(username, False, handler)
            send_json(handler, 200, {"success": False, "message": "鐢ㄦ埛鍚嶆垨瀵嗙爜閿欒"})
            return
        token = secrets.token_hex(32)
        with _lock:
            sessions = read_json(FILES["sessions"], {})
            sessions[token] = {"username": username, "created_at": int(time.time()), "ip": handler.client_address[0] if handler.client_address else "unknown"}
            write_json(FILES["sessions"], sessions)
        create_login_attempt(username, True, handler)
        send_json(handler, 200, {"success": True, "message": "鐧诲綍鎴愬姛", "data": {"token": token, "username": username, "expires_in": SESSION_LIFETIME}})
        return

    if action == "logout":
        token = bearer_token(handler)
        if token:
            with _lock:
                sessions = read_json(FILES["sessions"], {})
                sessions.pop(token, None)
                write_json(FILES["sessions"], sessions)
        send_json(handler, 200, {"success": True, "message": "已登出"})
        return

    if action == "check":
        session = validate_session(handler)
        if session:
            send_json(handler, 200, {"success": True, "message": "浼氳瘽鏈夋晥", "data": {"username": session["username"]}})
        else:
            send_json(handler, 200, {"success": False, "message": "未登录或会话已过期"})
        return

    if action == "update":
        session = require_auth(handler)
        if not session:
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        new_username = str(body.get("newUsername", "")).strip()
        new_password = str(body.get("newPassword", ""))
        current_password = str(body.get("currentPassword", ""))
        if not current_password:
            send_json(handler, 200, {"success": False, "message": "请输入当前密码"})
            return
        if not new_username and not new_password:
            send_json(handler, 200, {"success": False, "message": "请输入新用户名或新密码"})
            return
        auth = get_auth_data()
        if not verify_password(current_password, auth.get("password", "")):
            send_json(handler, 200, {"success": False, "message": "褰撳墠瀵嗙爜閿欒"})
            return
        if new_username:
            auth["username"] = new_username
        if new_password:
            auth["password"] = hash_password(new_password)
        auth["updated_at"] = now_string()
        write_json(FILES["auth"], auth)
        if session.get("token"):
            with _lock:
                sessions = read_json(FILES["sessions"], {})
                if session["token"] in sessions:
                    sessions[session["token"]]["username"] = auth["username"]
                    write_json(FILES["sessions"], sessions)
        send_json(handler, 200, {"success": True, "message": "璐﹀彿淇℃伅鏇存柊鎴愬姛", "data": {"username": auth["username"]}})
        return

    send_json(handler, 200, {"success": False, "message": "无效的操作"})


def handle_data(handler, action, body):
    if action == "get":
        send_json(handler, 200, {"success": True, "message": "鑾峰彇鎴愬姛", "data": get_site_data()})
        return

    if action == "save":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        allowed = {"hero", "intro", "players", "media", "projects", "messages", "settings", "profile", "about", "skills", "contact", "social"}
        section = str(body.get("section", "")).strip()
        data = body.get("data")
        if not section or data is None:
            send_json(handler, 200, {"success": False, "message": "鍙傛暟閿欒"})
            return
        if section not in allowed:
            send_json(handler, 200, {"success": False, "message": "涓嶅厑璁镐繚瀛樼殑妯″潡"})
            return
        site = get_site_data()
        site[section] = data
        alias = LEGACY_SECTION_ALIASES.get(section)
        if alias:
            site[alias] = data
        site["updated_at"] = now_string()
        set_site_data(site)
        send_json(handler, 200, {"success": True, "message": "淇濆瓨鎴愬姛"})
        return

    if action == "export":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        send_json(handler, 200, {"success": True, "message": "瀵煎嚭鎴愬姛", "data": get_site_data()})
        return

    if action == "import":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        import_data = body.get("data")
        if not isinstance(import_data, dict):
            send_json(handler, 200, {"success": False, "message": "瀵煎叆鏁版嵁鏍煎紡閿欒"})
            return
        import_data["updated_at"] = now_string()
        import_data["imported_at"] = now_string()
        set_site_data(import_data)
        send_json(handler, 200, {"success": True, "message": "瀵煎叆鎴愬姛"})
        return

    if action == "reset":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        defaults = clone(DEFAULT_SITE_DATA)
        defaults["reset_at"] = now_string()
        set_site_data(defaults)
        send_json(handler, 200, {"success": True, "message": "数据已重置"})
        return

    send_json(handler, 200, {"success": False, "message": "无效的操作"})


def handle_message(handler, action, body):
    if action == "submit":
        name = str(body.get("name", "")).strip()
        email = str(body.get("email", "")).strip()
        message = str(body.get("message", "")).strip()
        if not message:
            send_json(handler, 200, {"success": False, "message": "请先输入留言内容"})
            return
        if email and not __import__("re").match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
            send_json(handler, 200, {"success": False, "message": "邮箱格式不正确"})
            return
        if len(message) > 1000:
            send_json(handler, 200, {"success": False, "message": "留言内容不能超过1000字"})
            return
        ip = handler.client_address[0] if handler.client_address else "unknown"
        if check_rate_limit(ip):
            send_json(handler, 200, {"success": False, "message": "操作过于频繁，请稍后再试"})
            return
        site = get_site_data()
        messages = site.get("messages") if isinstance(site.get("messages"), list) else []
        new_message = {
            "id": f"{int(time.time() * 1000)}{secrets.randbelow(900) + 100}",
            "name": normalize_text(name or "访客"),
            "email": normalize_text(email),
            "message": normalize_text(message),
            "ip": ip,
            "read": False,
            "date": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        }
        messages.insert(0, new_message)
        site["messages"] = messages[:200]
        set_site_data(site)
        send_json(handler, 200, {"success": True, "message": "留言提交成功，感谢您的反馈！"})
        return

    if action == "list":
        site = get_site_data()
        messages = site.get("messages") if isinstance(site.get("messages"), list) else []
        unread = len([m for m in messages if not m.get("read")])
        send_json(handler, 200, {"success": True, "message": "获取成功", "data": {"messages": messages, "total": len(messages), "unread": unread}})
        return

    if action == "read":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        msg_id = str(body.get("id", ""))
        if not msg_id:
            send_json(handler, 200, {"success": False, "message": "参数错误"})
            return
        site = get_site_data()
        messages = site.get("messages") if isinstance(site.get("messages"), list) else []
        for msg in messages:
            if str(msg.get("id")) == msg_id:
                msg["read"] = True
                site["messages"] = messages
                set_site_data(site)
                send_json(handler, 200, {"success": True, "message": "已标记为已读"})
                return
        send_json(handler, 200, {"success": False, "message": "留言不存在"})
        return

    if action == "delete":
        if not require_auth(handler):
            send_json(handler, 401, {"success": False, "message": "未登录或会话已过期"})
            return
        msg_id = str(body.get("id", ""))
        if not msg_id:
            send_json(handler, 200, {"success": False, "message": "参数错误"})
            return
        site = get_site_data()
        messages = site.get("messages") if isinstance(site.get("messages"), list) else []
        filtered = [m for m in messages if str(m.get("id")) != msg_id]
        if len(filtered) == len(messages):
            send_json(handler, 200, {"success": False, "message": "留言不存在"})
            return
        site["messages"] = filtered
        set_site_data(site)
        send_json(handler, 200, {"success": True, "message": "留言已删除"})
        return

    send_json(handler, 200, {"success": False, "message": "无效的操作"})


def handle_nuke(handler, body):
    if handler.command != "POST":
        send_json(handler, 405, {"success": False, "message": "浠呮敮鎸丳OST"})
        return
    password = str(body.get("password", ""))
    auth = get_auth_data()
    if not password or not verify_password(password, auth.get("password", "")):
        send_json(handler, 200, {"success": False, "message": "瀵嗙爜閿欒"})
        return
    (ROOT / "index.html").write_text(
        """<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>绔欓暱宸茶窇璺?/title></head><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#111827;color:#e5e7eb;font-family:system-ui,sans-serif;text-align:center;"><div><h1>绔欓暱宸茶窇璺?/h1><p>鏈珯宸插仠姝㈣繍琛岋紝鎰熻阿鏇剧粡鐨勮闂€?/p></div></body></html>""",
        encoding="utf-8",
    )
    for name in ("admin", "css", "js"):
        safe_delete(ROOT / name)
    if API_DIR.exists():
        for entry in API_DIR.iterdir():
            safe_delete(entry)
        try:
            API_DIR.rmdir()
        except Exception:
            pass
    for file_name in (".htaccess", "浼樼偣.txt"):
        safe_delete(ROOT / file_name)
    send_json(handler, 200, {"success": True, "message": "绔欑偣宸插叧闂紝浠呬繚鐣欒窇璺〉"})


def route_api(handler, pathname, body):
    parsed = urllib.parse.urlparse(handler.path)
    action = urllib.parse.parse_qs(parsed.query).get("action", [""])[0]
    file_name = Path(pathname).name
    if file_name == "status.php":
        handle_status(handler, body)
    elif file_name == "verify_ad.php":
        handle_verify_ad(handler, body)
    elif file_name == "disable.php":
        handle_disable(handler, body)
    elif file_name == "auth.php":
        handle_auth(handler, action, body)
    elif file_name == "data.php":
        handle_data(handler, action, body)
    elif file_name == "message.php":
        handle_message(handler, action, body)
    elif file_name == "nuke.php":
        handle_nuke(handler, body)
    elif pathname in ("/api/ad_protect.php", "/api/config.php", "/api/data/index.php"):
        send_text(handler, 403, "Forbidden")
    else:
        send_text(handler, 404, "Not Found")


def resolve_static_path(pathname):
    if pathname in ("", "/"):
        return ROOT / "index.html"
    if pathname in ("/admin", "/admin/"):
        return ROOT / "admin" / "index.html"
    if is_blocked_data_path(pathname):
        return None
    resolved = safe_resolve(pathname)
    return resolved


class Handler(BaseHTTPRequestHandler):
    server_version = "WebUI/1.0"

    def log_message(self, format, *args):
        sys.stdout.write("%s - - [%s] %s\n" % (self.client_address[0], self.log_date_time_string(), format % args))

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_GET(self):
        self.handle_request()

    def do_POST(self):
        self.handle_request()

    def handle_request(self):
        parsed = urllib.parse.urlparse(self.path)
        pathname = parsed.path
        if self.command == "OPTIONS":
            self.do_OPTIONS()
            return
        if pathname.startswith("/storage-api/"):
            proxy_storage_api(self, pathname)
            return
        if pathname.startswith("/api/") and pathname.endswith(".php"):
            body = parse_body(self) if self.command == "POST" else {}
            route_api(self, pathname, body)
            return
        if is_blocked_data_path(pathname):
            send_text(self, 403, "Forbidden")
            return
        file_path = resolve_static_path(pathname)
        if not file_path:
            send_text(self, 404, "Not Found")
            return
        if file_path.exists() and file_path.is_file():
            serve_file(self, file_path)
            return
        if file_path.exists() and file_path.is_dir():
            index_html = file_path / "index.html"
            if index_html.exists():
                serve_file(self, index_html)
                return
        send_text(self, 404, "Not Found")


def main():
    global PORT
    PORT = load_server_port()
    ensure_initial_files()
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Windows-compatible server running at http://127.0.0.1:{PORT}/", flush=True)
    print(f"Listening on all interfaces at http://0.0.0.0:{PORT}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

