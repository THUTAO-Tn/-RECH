<?php
/**
 * 鏁版嵁 API
 * 澶勭悊缃戠珯鍐呭鏁版嵁鐨勮鍙栧拰淇濆瓨
 */

require_once 'config.php';

// 鑾峰彇鎿嶄綔绫诲瀷
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'get':
        handleGetData();
        break;
    case 'save':
        handleSaveData();
        break;
    case 'export':
        handleExportData();
        break;
    case 'import':
        handleImportData();
        break;
    case 'reset':
        handleResetData();
        break;
    default:
        jsonResponse(false, '鏃犳晥鐨勬搷浣?);
}

/**
 * 鑾峰彇缃戠珯鏁版嵁锛堝叕寮€鎺ュ彛锛? */
function handleGetData() {
    $data = readJsonFile('site_data.json');
    
    if (!$data) {
        // 杩斿洖榛樿鏁版嵁
        $data = getDefaultData();
        writeJsonFile('site_data.json', $data);
    }
    
    jsonResponse(true, '鑾峰彇鎴愬姛', $data);
}

/**
 * 淇濆瓨缃戠珯鏁版嵁锛堥渶瑕佺櫥褰曪級
function handleSaveData() {
    requireAuth();
    
    $postData = getPostData();
    $section = $postData['section'] ?? '';
    $data = $postData['data'] ?? null;
    $allowedSections = ['hero', 'intro', 'players', 'media', 'projects', 'messages', 'settings', 'profile', 'about', 'skills', 'contact', 'social'];
    $legacyMap = ['profile' => 'hero', 'about' => 'intro', 'skills' => 'players', 'contact' => 'settings', 'social' => 'settings'];
    
    if (empty($section) || $data === null) {
        jsonResponse(false, '参数错误');
    }
    
    if (!in_array($section, $allowedSections, true)) {
        jsonResponse(false, '不允许保存的模块');
    }
    
    // 读取现有数据
    $siteData = readJsonFile('site_data.json') ?: getDefaultData();
    
    // 更新指定部分
    $siteData[$section] = $data;
    if (isset($legacyMap[$section])) {
        $siteData[$legacyMap[$section]] = $data;
    }
    $siteData['updated_at'] = date('Y-m-d H:i:s');
    
    writeJsonFile('site_data.json', $siteData);
    
    jsonResponse(true, '保存成功');
}

/**
 * 瀵煎嚭鏁版嵁锛堥渶瑕佺櫥褰曪級
 */
function handleExportData() {
    requireAuth();
    
    $data = readJsonFile('site_data.json') ?: getDefaultData();
    
    jsonResponse(true, '瀵煎嚭鎴愬姛', $data);
}

/**
 * 瀵煎叆鏁版嵁锛堥渶瑕佺櫥褰曪級
 */
function handleImportData() {
    requireAuth();
    
    $postData = getPostData();
    $importData = $postData['data'] ?? null;
    
    if (!$importData || !is_array($importData)) {
        jsonResponse(false, '瀵煎叆鏁版嵁鏍煎紡閿欒');
    }
    
    $importData['updated_at'] = date('Y-m-d H:i:s');
    $importData['imported_at'] = date('Y-m-d H:i:s');
    
    writeJsonFile('site_data.json', $importData);
    
    jsonResponse(true, '瀵煎叆鎴愬姛');
}

/**
 * 閲嶇疆鏁版嵁锛堥渶瑕佺櫥褰曪級
 */
function handleResetData() {
    requireAuth();
    
    $defaultData = getDefaultData();
    $defaultData['reset_at'] = date('Y-m-d H:i:s');
    
    writeJsonFile('site_data.json', $defaultData);
    
    jsonResponse(true, '鏁版嵁宸查噸缃?);
}

/**
 * 鑾峰彇榛樿鏁版嵁
 */
function getDefaultData() {
    return [
        'profile' => [
            'name' => '灏忕嫄鐙?,
            'title' => '鍏ㄦ爤寮€鍙戣€?& 璁捐甯?,
            'description' => '鐑埍鍒涢€犵編濂界殑鏁板瓧浣撻獙锛屼笓娉ㄤ簬鐜颁唬鍖栫殑缃戦〉璁捐涓庡紑鍙?,
            'avatar' => 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
            'siteName' => '鎴戠殑涓婚〉'
        ],
        'about' => [
            'content' => [
                '鎴戞槸涓€鍚嶇儹鐖辨妧鏈笌璁捐鐨勫叏鏍堝紑鍙戣€呫€傚湪杩囧幓鐨勫嚑骞撮噷锛屾垜涓€鐩磋嚧鍔涗簬鍒涢€犳棦缇庤鍙堝疄鐢ㄧ殑鏁板瓧浜у搧銆?,
                '鎴戠浉淇″ソ鐨勮璁′笉浠呬粎鏄瑙変笂鐨勭編鎰燂紝鏇存槸鐢ㄦ埛浣撻獙鐨勫畬缇庣粨鍚堛€傛瘡涓€涓」鐩紝鎴戦兘浼氬€炬敞鍏ㄩ儴鐨勭儹鎯呭拰涓撲笟鐭ヨ瘑銆?,
                '褰撴垜涓嶅湪鍐欎唬鐮佺殑鏃跺€欙紝浣犲彲鑳戒細鍙戠幇鎴戝湪鎺㈢储鏂版妧鏈€侀槄璇绘妧鏈崥瀹紝鎴栬€呬韩鍙椾竴鏉挅鍟＄殑鏃跺厜銆?
            ],
            'stats' => [
                'projects' => 50,
                'experience' => 5,
                'clients' => 100
            ]
        ],
        'skills' => [
            ['id' => 1, 'name' => 'HTML / CSS', 'icon' => 'fab fa-html5', 'description' => '璇箟鍖?HTML5锛屽搷搴斿紡璁捐锛孋SS3 鍔ㄧ敾涓庡竷灞€', 'progress' => 95],
            ['id' => 2, 'name' => 'JavaScript', 'icon' => 'fab fa-js-square', 'description' => 'ES6+, TypeScript, 鍓嶇妗嗘灦寮€鍙?, 'progress' => 90],
            ['id' => 3, 'name' => 'React / Vue', 'icon' => 'fab fa-react', 'description' => '缁勪欢鍖栧紑鍙? 鐘舵€佺鐞? 鍗曢〉搴旂敤', 'progress' => 88],
            ['id' => 4, 'name' => 'Node.js', 'icon' => 'fab fa-node-js', 'description' => 'Express, Koa, RESTful API 寮€鍙?, 'progress' => 85],
            ['id' => 5, 'name' => 'Python', 'icon' => 'fab fa-python', 'description' => 'Django, Flask, 鏁版嵁鍒嗘瀽涓庤嚜鍔ㄥ寲', 'progress' => 82],
            ['id' => 6, 'name' => 'UI/UX 璁捐', 'icon' => 'fas fa-palette', 'description' => 'Figma, 鐢ㄦ埛浣撻獙璁捐, 鍘熷瀷鍒朵綔', 'progress' => 80]
        ],
        'projects' => [
            ['id' => 1, 'title' => '鐢靛晢骞冲彴璁捐', 'description' => '涓€涓幇浠ｅ寲鐨勭數鍟嗙綉绔欙紝鏀寔澶氱鏀粯鏂瑰紡鍜屽搷搴斿紡璁捐', 'image' => 'https://picsum.photos/seed/project1/600/400', 'tags' => ['React', 'Node.js', 'MongoDB'], 'demoUrl' => '#', 'codeUrl' => '#'],
            ['id' => 2, 'title' => '浠诲姟绠＄悊搴旂敤', 'description' => '绠€娲侀珮鏁堢殑浠诲姟绠＄悊宸ュ叿锛屾敮鎸佸洟闃熷崗浣滃拰瀹炴椂鍚屾', 'image' => 'https://picsum.photos/seed/project2/600/400', 'tags' => ['Vue.js', 'Firebase', 'Tailwind'], 'demoUrl' => '#', 'codeUrl' => '#'],
            ['id' => 3, 'title' => '绀句氦濯掍綋浠〃鐩?, 'description' => '绀句氦濯掍綋鏁版嵁鍒嗘瀽骞冲彴锛屽彲瑙嗗寲灞曠ず鍚勫钩鍙版暟鎹粺璁?, 'image' => 'https://picsum.photos/seed/project3/600/400', 'tags' => ['Python', 'D3.js', 'PostgreSQL'], 'demoUrl' => '#', 'codeUrl' => '#']
        ],
        'contact' => [
            'email' => 'hello@example.com',
            'phone' => '+86 123 4567 8900',
            'location' => '涓浗锛屽寳浜?,
            'wechat' => 'my_wechat_id'
        ],
        'social' => [
            ['id' => 1, 'platform' => 'GitHub', 'icon' => 'fab fa-github', 'url' => 'https://github.com'],
            ['id' => 2, 'platform' => '寰崥', 'icon' => 'fab fa-weibo', 'url' => 'https://weibo.com'],
            ['id' => 3, 'platform' => 'LinkedIn', 'icon' => 'fab fa-linkedin-in', 'url' => 'https://linkedin.com'],
            ['id' => 4, 'platform' => 'Twitter', 'icon' => 'fab fa-twitter', 'url' => 'https://twitter.com']
        ],
        'messages' => [],
        'settings' => [
            'theme' => 'auto',
            'autoThemeLight' => '06:00',
            'autoThemeDark' => '18:00'
        ]
    ];
}
