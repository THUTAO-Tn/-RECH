<?php
/**
 * 鐣欒█ API
 * 澶勭悊璁垮鐣欒█鐨勬彁浜ゅ拰绠＄悊
 */

require_once 'config.php';

// 鑾峰彇鎿嶄綔绫诲瀷
$action = $_GET['action'] ?? '';

switch ($action) {
    case 'submit':
        handleSubmitMessage();
        break;
    case 'list':
        handleListMessages();
        break;
    case 'read':
        handleMarkRead();
        break;
    case 'delete':
        handleDeleteMessage();
        break;
    default:
        jsonResponse(false, '鏃犳晥鐨勬搷浣?);
}

/**
 * 鎻愪氦鐣欒█锛堝叕寮€鎺ュ彛锛?
 */
function handleSubmitMessage() {
    $data = getPostData();
    
    $name = trim($data['name'] ?? '');
    $email = trim($data['email'] ?? '');
    $message = trim($data['message'] ?? '');
    
    // 验证
    if (empty($message)) {
        jsonResponse(false, '请先输入留言内容');
    }
    
    if (!empty($email) && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        jsonResponse(false, '邮箱格式不正确');
    }
    
    if (mb_strlen($message) > 1000) {
        jsonResponse(false, '留言内容不能超过1000字');
    }
    
    // 简单的防刷检测
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (checkRateLimit($ip)) {
        jsonResponse(false, '操作过于频繁，请稍后再试');
    }
    
    // 读取现有留言
    $siteData = readJsonFile('site_data.json') ?: [];
    $messages = $siteData['messages'] ?? [];
    
    // 添加新留言
    $newMessage = [
        'id' => time() . rand(100, 999),
        'name' => htmlspecialchars($name ?: '访客'),
        'email' => htmlspecialchars($email),
        'message' => htmlspecialchars($message),
        'ip' => $ip,
        'read' => false,
        'date' => date('c')
    ];
    
    array_unshift($messages, $newMessage);
    
    // 只保留最近200条留言
    $messages = array_slice($messages, 0, 200);
    
    $siteData['messages'] = $messages;
    writeJsonFile('site_data.json', $siteData);
    
    jsonResponse(true, '留言提交成功，感谢您的反馈！');
}

/**
 * 鑾峰彇鐣欒█鍒楄〃锛堥渶瑕佺櫥褰曪級
 */
function handleListMessages() {
    requireAuth();
    
    $siteData = readJsonFile('site_data.json') ?: [];
    $messages = $siteData['messages'] ?? [];
    
    // 缁熻鏈鏁伴噺
    $unreadCount = count(array_filter($messages, function($m) {
        return !$m['read'];
    }));
    
    jsonResponse(true, '鑾峰彇鎴愬姛', [
        'messages' => $messages,
        'total' => count($messages),
        'unread' => $unreadCount
    ]);
}

/**
 * 鏍囪鐣欒█涓哄凡璇伙紙闇€瑕佺櫥褰曪級
 */
function handleMarkRead() {
    requireAuth();
    
    $data = getPostData();
    $messageId = $data['id'] ?? '';
    
    if (empty($messageId)) {
        jsonResponse(false, '鍙傛暟閿欒');
    }
    
    $siteData = readJsonFile('site_data.json') ?: [];
    $messages = $siteData['messages'] ?? [];
    
    $found = false;
    foreach ($messages as &$msg) {
        if ($msg['id'] == $messageId) {
            $msg['read'] = true;
            $found = true;
            break;
        }
    }
    
    if (!$found) {
        jsonResponse(false, '鐣欒█涓嶅瓨鍦?);
    }
    
    $siteData['messages'] = $messages;
    writeJsonFile('site_data.json', $siteData);
    
    jsonResponse(true, '宸叉爣璁颁负宸茶');
}

/**
 * 鍒犻櫎鐣欒█锛堥渶瑕佺櫥褰曪級
 */
function handleDeleteMessage() {
    requireAuth();
    
    $data = getPostData();
    $messageId = $data['id'] ?? '';
    
    if (empty($messageId)) {
        jsonResponse(false, '鍙傛暟閿欒');
    }
    
    $siteData = readJsonFile('site_data.json') ?: [];
    $messages = $siteData['messages'] ?? [];
    
    $originalCount = count($messages);
    $messages = array_filter($messages, function($m) use ($messageId) {
        return $m['id'] != $messageId;
    });
    $messages = array_values($messages);
    
    if (count($messages) === $originalCount) {
        jsonResponse(false, '鐣欒█涓嶅瓨鍦?);
    }
    
    $siteData['messages'] = $messages;
    writeJsonFile('site_data.json', $siteData);
    
    jsonResponse(true, '鐣欒█宸插垹闄?);
}

/**
 * 绠€鍗曠殑棰戠巼闄愬埗妫€娴?
 */
function checkRateLimit($ip) {
    $rateLimitFile = DATA_DIR . 'rate_limit.json';
    $rateLimit = [];
    
    if (file_exists($rateLimitFile)) {
        $rateLimit = json_decode(file_get_contents($rateLimitFile), true) ?: [];
    }
    
    $now = time();
    $window = 60; // 60绉掔獥鍙?
    $maxRequests = 3; // 鏈€澶?娆¤姹?
    
    // 娓呯悊杩囨湡璁板綍
    foreach ($rateLimit as $key => $data) {
        if ($now - $data['time'] > $window) {
            unset($rateLimit[$key]);
        }
    }
    
    // 妫€鏌ュ綋鍓岻P
    if (isset($rateLimit[$ip])) {
        if ($rateLimit[$ip]['count'] >= $maxRequests) {
            return true; // 瓒呰繃闄愬埗
        }
        $rateLimit[$ip]['count']++;
    } else {
        $rateLimit[$ip] = [
            'time' => $now,
            'count' => 1
        ];
    }
    
    file_put_contents($rateLimitFile, json_encode($rateLimit));
    
    return false;
}
