const API_BASE = (typeof location !== 'undefined' && location.pathname.indexOf('/admin') !== -1) ? '../api' : 'api';

const STORAGE_KEYS = {
  siteData: 'huiyinSiteData',
  token: 'huiyinToken',
};

function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseTime(timeStr) {
  const parts = (timeStr || '00:00').split(':').map(Number);
  return (parts[0] || 0) * 60 + (parts[1] || 0);
}

class ApiClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  getToken() {
    return localStorage.getItem(STORAGE_KEYS.token);
  }

  setToken(token) {
    if (token) localStorage.setItem(STORAGE_KEYS.token, token);
    else localStorage.removeItem(STORAGE_KEYS.token);
  }

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const config = {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    };
    if (options.body) config.body = JSON.stringify(options.body);
    try {
      const response = await fetch(`${this.baseUrl}/${endpoint}`, config);
      const data = await response.json();
      if (response.status === 401) {
        this.setToken(null);
        return { success: false, message: '会话已过期，请重新登录' };
      }
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      return { success: false, message: '网络请求失败' };
    }
  }

  get(endpoint) {
    return this.request(endpoint);
  }

  post(endpoint, body) {
    return this.request(endpoint, { method: 'POST', body });
  }
}

const api = new ApiClient(API_BASE);

class DataManager {
  constructor() {
    this.storageKey = STORAGE_KEYS.siteData;
    this.cache = null;
    this.sessionUsername = null;
    this.init();
  }

  async init() {
    const cached = localStorage.getItem(this.storageKey);
    if (cached) {
      try {
        this.cache = JSON.parse(cached);
      } catch {
        this.cache = null;
      }
    }
  }

  async login(username, password) {
    const result = await api.post('auth.php?action=login', { username, password });
    if (result.success && result.data?.token) api.setToken(result.data.token);
    return result;
  }

  async checkSession() {
    if (!api.getToken()) return { success: false };
    return await api.get('auth.php?action=check');
  }

  isLoggedIn() {
    return !!api.getToken();
  }

  async logout() {
    await api.post('auth.php?action=logout', {});
    api.setToken(null);
  }

  async updateAuth(newUsername, newPassword, currentPassword) {
    return await api.post('auth.php?action=update', { newUsername, newPassword, currentPassword });
  }

  getCurrentUsername() {
    return this.sessionUsername || 'huiyin';
  }

  setCurrentUsername(username) {
    this.sessionUsername = username;
  }

  async fetchData() {
    const result = await api.get('data.php?action=get');
    if (result.success && result.data) {
      this.cache = result.data;
      localStorage.setItem(this.storageKey, JSON.stringify(result.data));
    }
    return result;
  }

  getAll() {
    return this.cache || this.getDefaultData();
  }

  get(key) {
    return this.getAll()[key] || null;
  }

  async save(section, data) {
    if (!this.cache) this.cache = this.getDefaultData();
    this.cache[section] = data;
    localStorage.setItem(this.storageKey, JSON.stringify(this.cache));
    return await api.post('data.php?action=save', { section, data });
  }

  updateLocal(key, value) {
    if (!this.cache) this.cache = this.getDefaultData();
    this.cache[key] = value;
    localStorage.setItem(this.storageKey, JSON.stringify(this.cache));
  }

  getHero() { return this.get('hero'); }
  async updateHero(hero) { return await this.save('hero', hero); }

  getIntro() { return this.get('intro'); }
  async updateIntro(intro) { return await this.save('intro', intro); }

  getPlayers() { return this.get('players') || []; }
  async updatePlayers(players) { return await this.save('players', players); }

  getMedia() { return this.get('media') || { photos: [], videos: [] }; }
  async updateMedia(media) { return await this.save('media', media); }

  getProjects() { return this.get('projects') || []; }
  async updateProjects(projects) { return await this.save('projects', projects); }

  getSettings() {
    return this.get('settings') || {
      theme: 'dark',
      accent: 'emerald',
      autoThemeLight: '06:00',
      autoThemeDark: '18:00',
      motion: true,
    };
  }

  async updateSettings(settings) {
    return await this.save('settings', settings);
  }

  getMessages() { return this.get('messages') || []; }

  async submitMessage(payload) {
    return await api.post('message.php?action=submit', payload);
  }

  async fetchMessages() {
    const result = await api.get('message.php?action=list');
    if (result.success && result.data) this.updateLocal('messages', result.data.messages || []);
    return result;
  }

  async markMessageRead(id) {
    return await api.post('message.php?action=read', { id });
  }

  async deleteMessage(id) {
    return await api.post('message.php?action=delete', { id });
  }

  async exportData() {
    const result = await api.get('data.php?action=export');
    if (result.success && result.data) {
      const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `huiyin-minecraft-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    return result;
  }

  async importData(jsonString) {
    try {
      const data = JSON.parse(jsonString);
      const result = await api.post('data.php?action=import', { data });
      if (result.success) {
        this.cache = data;
        localStorage.setItem(this.storageKey, JSON.stringify(data));
      }
      return result;
    } catch {
      return { success: false, message: '数据格式错误' };
    }
  }

  async resetAll() {
    const result = await api.post('data.php?action=reset', {});
    if (result.success) {
      this.cache = null;
      localStorage.removeItem(this.storageKey);
      await this.fetchData();
    }
    return result;
  }

  async nukeSite(password) {
    return await api.post('nuke.php', { password });
  }

  getDefaultData() {
    return {
      hero: {
        title: 'Huiyin Minecraft Server',
        subtitle: '生存、建筑、冒险，围绕社区一起生长的服务器。',
        description: '这里是给朋友、建筑党和冒险党准备的 Minecraft 社区服务器。我们保留原版生存的节奏，也欢迎大规模建造、活动服和作品展示。',
        stats: [
          { label: '版本', value: '1.21.x' },
          { label: '模式', value: 'Survival / Community' },
          { label: '在线', value: '24/7' },
        ],
        bannerImage: 'https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg',
      },
      intro: {
        title: '服务器介绍',
        paragraphs: [
          '我们希望它像一个长期经营的小世界，而不是一次性开荒服。',
          '玩家可以自由建造、组队探索、参与活动，也可以把自己的作品放到展示区。',
          '如果你喜欢稳定、慢节奏、能一直回来看看变化的 Minecraft 社区，这里就是。',
        ],
        details: [
          { label: '服务器名', value: 'Huiyin' },
          { label: '开放方向', value: '生存 / 建筑 / 活动' },
          { label: '访问地址', value: 'play.huiyin.fun' },
          { label: '语音/群组', value: '由管理后台配置' },
        ],
      },
      players: [
        {
          name: 'Huiyin',
          role: '服主',
          bio: '负责规则、活动和整体方向。',
          skin: 'Huiyin',
          badge: 'Owner',
        },
        {
          name: 'Aster',
          role: '建筑师',
          bio: '主理公共建筑和场景设计。',
          skin: 'Aster',
          badge: 'Builder',
        },
        {
          name: 'Nora',
          role: '探险家',
          bio: '负责远征、地形发现和资源路线。',
          skin: 'Nora',
          badge: 'Explorer',
        },
      ],
      media: {
        photos: [
          { title: '主城夜景', caption: '灯光与街区会随着活动持续更新。', src: 'https://img.youtube.com/vi/Rla3FUlxJdE/hqdefault.jpg' },
          { title: '出生点广场', caption: '新人落地就能看到的第一个区域。', src: 'https://img.youtube.com/vi/jLuJbSjo7NA/hqdefault.jpg' },
          { title: '远征地图', caption: '每次开荒都会留下新的地形故事。', src: 'https://img.youtube.com/vi/wJO_vIDZn-I/hqdefault.jpg' },
          { title: '活动现场', caption: '社区活动和合作建造会放进相册。', src: 'https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg' },
        ],
        videos: [
          { title: '官方预告', src: 'https://www.youtube.com/embed/MmB9b5njVbA', poster: 'https://img.youtube.com/vi/MmB9b5njVbA/hqdefault.jpg' },
          { title: '电影预告', src: 'https://www.youtube.com/embed/wJO_vIDZn-I', poster: 'https://img.youtube.com/vi/wJO_vIDZn-I/hqdefault.jpg' },
        ],
      },
      messages: [],
      projects: [
        {
          name: '地图插件仓库',
          description: '服务器地图、标记和传送组件的开源仓库。',
          repoUrl: 'https://github.com/',
          demoUrl: '#',
          tags: ['Map', 'Plugin', 'Open Source'],
        },
        {
          name: '活动脚本集合',
          description: '活动、签到、抽奖与公告脚本的整理仓库。',
          repoUrl: 'https://github.com/',
          demoUrl: '#',
          tags: ['Events', 'Scripts'],
        },
        {
          name: '资源包项目',
          description: '给服务器统一风格用的轻量资源包。',
          repoUrl: 'https://github.com/',
          demoUrl: '#',
          tags: ['Resource Pack', 'Art'],
        },
      ],
      settings: {
        theme: 'dark',
        accent: 'emerald',
        autoThemeLight: '06:00',
        autoThemeDark: '18:00',
        motion: true,
      },
    };
  }
}

const dataManager = new DataManager();

if (typeof window !== 'undefined') {
  window.escapeHtml = escapeHtml;
  window.parseTime = parseTime;
  window.dataManager = dataManager;
}
