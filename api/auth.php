<?php
// Login/role helpers. Load AFTER db.php:
//   require __DIR__ . '/db.php';
//   require __DIR__ . '/auth.php';

declare(strict_types=1);

require_once __DIR__ . '/db.php';

function start_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,      // JavaScript cannot read the session cookie
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']),
    ]);
    session_start();
}

// The session only stores the user_id. Role and office are re-read from the
// database on every request, so they can never be faked from the browser.
function current_user(): ?array {
    start_session();
    if (empty($_SESSION['user_id'])) return null;
    $stmt = db()->prepare(
        'SELECT id, full_name, username, role, office_id FROM users WHERE id = ?'
    );
    $stmt->execute([$_SESSION['user_id']]);
    return $stmt->fetch() ?: null;
}

function require_login(): array {
    $user = current_user();
    if (!$user) json_out(['error' => 'Please log in.'], 401);
    return $user;
}

function require_role(string ...$roles): array {
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) json_out(['error' => 'Not allowed.'], 403);
    return $user;
}

function require_method(string ...$methods): string {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_out(['error' => 'Method not allowed.'], 405);
    }
    return $method;
}