<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

$method = require_method('GET', 'POST', 'PUT', 'DELETE');
$user = require_login();

const DOCUMENT_SELECT =
    "SELECT
        d.id,
        d.tracking_number,
        d.title,
        d.sender,
        d.received_date,
        d.current_office_id,
        d.status,
        d.created_by,
        d.created_at,
        o.office_name AS current_office
     FROM documents d
     LEFT JOIN offices o
        ON o.id = d.current_office_id";

// Read and validate title, sender and received date from the request body.
function read_document_fields(): array
{
    $in = json_in();

    $title = trim((string)($in['title'] ?? ''));
    $sender = trim((string)($in['sender'] ?? ''));
    $receivedDate = trim((string)($in['received_date'] ?? ''));

    if ($title === '' || $sender === '' || $receivedDate === '') {
        json_out([
            'error' => 'Title, sender, and received date are required.'
        ], 400);
    }

    if (mb_strlen($title) > 200) {
        json_out(['error' => 'Title must be 200 characters or fewer.'], 400);
    }

    if (mb_strlen($sender) > 120) {
        json_out(['error' => 'Sender must be 120 characters or fewer.'], 400);
    }

    $date = DateTime::createFromFormat('!Y-m-d', $receivedDate);

    if (!$date || $date->format('Y-m-d') !== $receivedDate) {
        json_out([
            'error' => 'Please provide a valid received date in YYYY-MM-DD format.'
        ], 400);
    }

    // One day of slack so a server clock in another time zone cannot reject "today".
    if ($date->getTimestamp() > time() + 86400) {
        json_out(['error' => 'Received date cannot be in the future.'], 400);
    }

    return [$title, $sender, $receivedDate];
}

try {
    $pdo = db();

    // GET: Display documents, or one document by ID.
    // Office staff only see documents currently assigned to their office.
    if ($method === 'GET') {
        $isStaff = $user['role'] === 'office_staff';
        $documentId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);

        if ($documentId !== null) {
            if ($documentId === false || $documentId <= 0) {
                json_out(['error' => 'Invalid document ID.'], 400);
            }

            $stmt = $pdo->prepare(DOCUMENT_SELECT . ' WHERE d.id = ? LIMIT 1');
            $stmt->execute([$documentId]);
            $document = $stmt->fetch();

            if (
                !$document ||
                ($isStaff && (int)$document['current_office_id'] !== (int)$user['office_id'])
            ) {
                json_out(['error' => 'Document not found.'], 404);
            }

            json_out(['data' => $document]);
        }

        $sql = DOCUMENT_SELECT;
        $params = [];

        if ($isStaff) {
            $sql .= ' WHERE d.current_office_id = ?';
            $params[] = (int)$user['office_id'];
        }

        $sql .= ' ORDER BY d.created_at DESC, d.id DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        json_out(['data' => $stmt->fetchAll()]);
    }

    // PUT: Records Officers can correct a document's details.
    if ($method === 'PUT') {
        if ($user['role'] !== 'records_officer') {
            json_out(['error' => 'Only Records Officers can edit documents.'], 403);
        }

        $documentId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);

        if (!$documentId || $documentId <= 0) {
            json_out(['error' => 'A valid document id is required.'], 400);
        }

        [$title, $sender, $receivedDate] = read_document_fields();

        $exists = $pdo->prepare('SELECT 1 FROM documents WHERE id = ?');
        $exists->execute([$documentId]);

        if (!$exists->fetchColumn()) {
            json_out(['error' => 'Document not found.'], 404);
        }

        $stmt = $pdo->prepare(
            'UPDATE documents SET title = ?, sender = ?, received_date = ? WHERE id = ?'
        );
        $stmt->execute([$title, $sender, $receivedDate, $documentId]);

        json_out(['message' => 'Document updated successfully.']);
    }

    // DELETE: Records Officers can remove a document and its routing history.
    if ($method === 'DELETE') {
        if ($user['role'] !== 'records_officer') {
            json_out(['error' => 'Only Records Officers can delete documents.'], 403);
        }

        $documentId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);

        if (!$documentId || $documentId <= 0) {
            json_out(['error' => 'A valid document id is required.'], 400);
        }

        $pdo->beginTransaction();

        $stmt = $pdo->prepare('SELECT id FROM documents WHERE id = ? FOR UPDATE');
        $stmt->execute([$documentId]);

        if (!$stmt->fetchColumn()) {
            $pdo->rollBack();
            json_out(['error' => 'Document not found.'], 404);
        }

        $pdo->prepare('DELETE FROM routing_logs WHERE document_id = ?')->execute([$documentId]);
        $pdo->prepare('DELETE FROM documents WHERE id = ?')->execute([$documentId]);

        $pdo->commit();

        json_out(['message' => 'Document deleted successfully.']);
    }

    // POST: Only Records Officers can register documents.
    if ($user['role'] !== 'records_officer') {
        json_out([
            'error' => 'Only Records Officers can register documents.'
        ], 403);
    }

    [$title, $sender, $receivedDate] = read_document_fields();

    $officeId = (int)$user['office_id'];

    if ($officeId <= 0) {
        json_out([
            'error' => 'Your account is not assigned to an office.'
        ], 400);
    }

    $year = date('Y');
    $lockName = 'rutadocs_tracking_' . $year;

    $lockStmt = $pdo->prepare('SELECT GET_LOCK(?, 5)');
    $lockStmt->execute([$lockName]);

    if ((int)$lockStmt->fetchColumn() !== 1) {
        json_out([
            'error' => 'Could not generate a tracking number. Please try again.'
        ], 503);
    }

    $trackingNumber = '';

    try {
        $prefix = 'RD-' . $year . '-';

        $stmt = $pdo->prepare(
            "SELECT tracking_number
             FROM documents
             WHERE tracking_number LIKE ?
             ORDER BY id DESC
             LIMIT 1"
        );

        $stmt->execute([$prefix . '%']);
        $lastNumber = $stmt->fetchColumn();

        $nextNumber = 1;

        if ($lastNumber) {
            $lastSequence = (int)substr(
                (string)$lastNumber,
                strlen($prefix)
            );

            $nextNumber = $lastSequence + 1;
        }

        $trackingNumber = $prefix . str_pad(
            (string)$nextNumber,
            4,
            '0',
            STR_PAD_LEFT
        );

        $pdo->beginTransaction();

        $insert = $pdo->prepare(
            "INSERT INTO documents
                (tracking_number, title, sender, received_date,
                 current_office_id, status, created_by)
             VALUES (?, ?, ?, ?, ?, 'pending', ?)"
        );

        $insert->execute([
            $trackingNumber,
            $title,
            $sender,
            $receivedDate,
            $officeId,
            (int)$user['id']
        ]);

        $documentId = (int)$pdo->lastInsertId();

        // First entry in the routing history: the document was registered
        // and is now at the Records Officer's office.
        $log = $pdo->prepare(
            "INSERT INTO routing_logs
                (document_id, from_office_id, to_office_id,
                 received_at, forwarded_at, remarks,
                 processed_by, created_at)
             VALUES (?, NULL, ?, NOW(), NOW(), ?, ?, NOW())"
        );

        $log->execute([
            $documentId,
            $officeId,
            'Document registered',
            (int)$user['id']
        ]);

        $pdo->commit();

    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    } finally {
        $releaseStmt = $pdo->prepare('SELECT RELEASE_LOCK(?)');
        $releaseStmt->execute([$lockName]);
    }

    json_out([
        'message' => 'Document registered successfully.',
        'data' => [
            'id' => $documentId,
            'tracking_number' => $trackingNumber,
            'title' => $title,
            'sender' => $sender,
            'received_date' => $receivedDate,
            'current_office_id' => $officeId,
            'status' => 'pending'
        ]
    ], 201);

} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log($e->getMessage());

    json_out([
        'error' => 'Unable to process the document request.'
    ], 500);
}
