<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

require_method('POST');
$user = require_login();

$in      = json_in();
$current = (string)($in['current_password'] ?? '');
$new     = (string)($in['new_password'] ?? '');

if ($current === '' || $new === '') {
    json_out(['error' => 'Current and new passwords are required.'], 400);
}
if (strlen($new) < 8) {
    json_out(['error' => 'New password must be at least 8 characters.'], 400);
}
if (strlen($new) > 72) {
    json_out(['error' => 'New password must be 72 characters or fewer.'], 400);
}
if ($current === $new) {
    json_out(['error' => 'New password must be different from the current one.'], 400);
}

$stmt = db()->prepare('SELECT password FROM users WHERE id = ?');
$stmt->execute([(int)$user['id']]);
$hash = $stmt->fetchColumn();

if (!$hash || !password_verify($current, (string)$hash)) {
    json_out(['error' => 'Current password is incorrect.'], 403);
}

$update = db()->prepare('UPDATE users SET password = ? WHERE id = ?');
$update->execute([password_hash($new, PASSWORD_DEFAULT), (int)$user['id']]);

json_out(['message' => 'Password changed successfully.']);
