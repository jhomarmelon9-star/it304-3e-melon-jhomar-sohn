-- RutaDocs: Office Document Routing (IT304 final project)
-- Tables: offices, users, documents, routing_logs, login_attempts.
-- Tenant-safe: no CREATE DATABASE, no DROP DATABASE, no USE, no views or triggers.
-- Import into the (empty) database you were given. In phpMyAdmin: click your
-- database first, then Import.
-- Safe to import more than once: it drops and recreates only its own tables.
-- All names, numbers and passwords below are FAKE sample data.

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS routing_logs;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS offices;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------
-- Offices
-- ---------------------------------------------------------------
CREATE TABLE offices (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  office_name    VARCHAR(100) NOT NULL,
  location       VARCHAR(150) NOT NULL DEFAULT '',
  contact_number VARCHAR(30)  NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  UNIQUE KEY uq_offices_name (office_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- Users. The role is checked in PHP on every endpoint.
-- ---------------------------------------------------------------
CREATE TABLE users (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name  VARCHAR(100) NOT NULL,
  username   VARCHAR(50)  NOT NULL,
  password   VARCHAR(255) NOT NULL,
  role       ENUM('records_officer','office_staff') NOT NULL DEFAULT 'office_staff',
  office_id  INT UNSIGNED NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  KEY idx_users_office (office_id),
  CONSTRAINT fk_users_office FOREIGN KEY (office_id) REFERENCES offices (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- Documents. current_office_id is the office the document is assigned to.
-- status: pending    = registered at the Records office, not yet forwarded
--         in_transit = forwarded, waiting for current_office_id to receive it
--         received   = received by current_office_id, who may forward it
-- ---------------------------------------------------------------
CREATE TABLE documents (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tracking_number   VARCHAR(30)  NOT NULL,
  title             VARCHAR(200) NOT NULL,
  sender            VARCHAR(120) NOT NULL,
  received_date     DATE         NOT NULL,
  current_office_id INT UNSIGNED NOT NULL,
  status            ENUM('pending','in_transit','received') NOT NULL DEFAULT 'pending',
  created_by        INT UNSIGNED NOT NULL,
  created_at        TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_documents_tracking (tracking_number),
  KEY idx_documents_status (status),
  KEY idx_documents_current_office (current_office_id),
  KEY idx_documents_title (title),
  CONSTRAINT fk_documents_office FOREIGN KEY (current_office_id) REFERENCES offices (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_documents_creator FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- Routing logs: one row per movement of a document.
-- from_office_id : office that forwarded it (NULL = registered at the hall)
-- forwarded_at   : when it left from_office_id
-- received_at    : when to_office_id received it (NULL = still waiting)
-- Days in an office = received_at until the next row's forwarded_at,
-- or until now if the document is still there.
-- ---------------------------------------------------------------
CREATE TABLE routing_logs (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  document_id    INT UNSIGNED NOT NULL,
  from_office_id INT UNSIGNED DEFAULT NULL,
  to_office_id   INT UNSIGNED NOT NULL,
  received_at    DATETIME     DEFAULT NULL,
  forwarded_at   DATETIME     DEFAULT NULL,
  remarks        VARCHAR(255) DEFAULT NULL,
  processed_by   INT UNSIGNED DEFAULT NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_logs_document (document_id, id),
  KEY idx_logs_to_office (to_office_id),
  KEY idx_logs_from_office (from_office_id),
  CONSTRAINT fk_logs_document FOREIGN KEY (document_id) REFERENCES documents (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_logs_from FOREIGN KEY (from_office_id) REFERENCES offices (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_logs_to FOREIGN KEY (to_office_id) REFERENCES offices (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_logs_user FOREIGN KEY (processed_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- Failed login attempts (5 failures in 10 minutes blocks that username)
-- ---------------------------------------------------------------
CREATE TABLE login_attempts (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username     VARCHAR(50)  NOT NULL,
  ip_address   VARCHAR(45)  NOT NULL DEFAULT '',
  attempted_at DATETIME     NOT NULL,
  PRIMARY KEY (id),
  KEY idx_attempts_lookup (username, ip_address, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------
-- Sample data
-- ---------------------------------------------------------------
INSERT INTO offices (id, office_name, location, contact_number) VALUES
  (1, 'Records Section',     'Ground Floor, Records Window', '555-0101'),
  (2, 'Office of the Mayor', 'Second Floor, Room 201',       '555-0102'),
  (3, 'Treasurer''s Office', 'Ground Floor, Room 105',       '555-0103'),
  (4, 'Engineering Office',  'Second Floor, Room 210',       '555-0104'),
  (5, 'Civil Registrar',     'Ground Floor, Room 108',       '555-0105');

-- Test accounts, one per role (fake people). Each has its own password,
-- stored below as a bcrypt hash. Plain passwords, for testing and the demo:
--   records1        / Records-Demo-26   (records_officer, Records Section)
--   mayor_staff     / Mayor-Demo-26     (office_staff, Office of the Mayor)
--   treasury_staff  / Treasury-Demo-26  (office_staff, Treasurer's Office)
--   eng_staff       / Engineer-Demo-26  (office_staff, Engineering Office)
--   civil_staff     / Civil-Demo-26     (office_staff, Civil Registrar)
INSERT INTO users (id, full_name, username, password, role, office_id) VALUES
  (1, 'Maria Dela Cruz', 'records1', '$2b$10$r/sgxkXMOinnAlNVM9l1AOj/JOaMbBgrLitMVVl.fvpfTNQY7zmPi', 'records_officer', 1),
  (2, 'Joel Santos', 'mayor_staff', '$2b$10$GCOqGVA/EUh7csEd.CIzcOUCs5OoXopn0lO6MLgOKS8afZ4t0W9JS', 'office_staff', 2),
  (3, 'Ana Flores', 'treasury_staff', '$2b$10$w2.2qfFJwrgwo3tnseerYuXaZdIUxQsBVCteEaoKNHtJ7z7iFTLfW', 'office_staff', 3),
  (4, 'Ben Castillo', 'eng_staff', '$2b$10$6nLxKMIBk16NmAV7J1gMcuiSFWpXmLyYkgKY9ontHKqDV/pwZku52', 'office_staff', 4),
  (5, 'Grace Ramos', 'civil_staff', '$2b$10$pwbc/n0ODrhsS2SPcwOcFuLWgHUGptWvt1OVWywcyv.dNPdh4I/Cy', 'office_staff', 5);

INSERT INTO documents
  (id, tracking_number, title, sender, received_date, current_office_id, status, created_by, created_at)
VALUES
  (1, 'RD-2026-0001', 'Request for Barangay Road Repair',           'Brgy. Captain of San Isidro', '2026-11-02', 4, 'received',   1, '2026-11-02 09:00:00'),
  (2, 'RD-2026-0002', 'Business Permit Renewal - Aling Nena Store', 'Nena Lopez',                  '2026-11-03', 2, 'received',   1, '2026-11-03 10:15:00'),
  (3, 'RD-2026-0003', 'Late Birth Registration Endorsement',        'Pedro Garcia',                '2026-11-09', 5, 'in_transit', 1, '2026-11-09 08:30:00'),
  (4, 'RD-2026-0004', 'Request for Medical Mission Support',        'Rotary Club of Sta. Lumina',  '2026-11-12', 3, 'received',   1, '2026-11-12 13:45:00'),
  (5, 'RD-2026-0005', 'Request for Street Light Repair',            'Brgy. Captain of Poblacion',  '2026-11-18', 1, 'pending',    1, '2026-11-18 09:30:00');

INSERT INTO routing_logs
  (document_id, from_office_id, to_office_id, received_at, forwarded_at, remarks, processed_by, created_at)
VALUES
  -- Document 1: Records -> Mayor -> Engineering (now at Engineering)
  (1, NULL, 1, '2026-11-02 09:00:00', '2026-11-02 09:00:00', 'Document registered',   1, '2026-11-02 09:00:00'),
  (1, 1,    2, '2026-11-03 08:30:00', '2026-11-02 11:00:00', 'For mayor''s endorsement', 2, '2026-11-02 11:00:00'),
  (1, 2,    4, '2026-11-06 09:00:00', '2026-11-05 14:00:00', 'For technical assessment', 4, '2026-11-05 14:00:00'),
  -- Document 2: Records -> Treasurer -> Mayor (now at Mayor)
  (2, NULL, 1, '2026-11-03 10:15:00', '2026-11-03 10:15:00', 'Document registered',   1, '2026-11-03 10:15:00'),
  (2, 1,    3, '2026-11-03 13:00:00', '2026-11-03 11:00:00', 'For fee assessment',    3, '2026-11-03 11:00:00'),
  (2, 3,    2, '2026-11-06 10:30:00', '2026-11-06 09:30:00', 'Paid, for signature',   2, '2026-11-06 09:30:00'),
  -- Document 3: Records -> Civil Registrar (forwarded, NOT yet received)
  (3, NULL, 1, '2026-11-09 08:30:00', '2026-11-09 08:30:00', 'Document registered',   1, '2026-11-09 08:30:00'),
  (3, 1,    5, NULL,                  '2026-11-09 10:00:00', 'For verification',      NULL, '2026-11-09 10:00:00'),
  -- Document 4: Records -> Mayor -> Treasurer (now at Treasurer)
  (4, NULL, 1, '2026-11-12 13:45:00', '2026-11-12 13:45:00', 'Document registered',   1, '2026-11-12 13:45:00'),
  (4, 1,    2, '2026-11-13 08:15:00', '2026-11-12 15:00:00', 'For approval',          2, '2026-11-12 15:00:00'),
  (4, 2,    3, '2026-11-16 11:30:00', '2026-11-16 10:00:00', 'Approved, for budget',  3, '2026-11-16 10:00:00'),
  -- Document 5: registered at Records, not yet forwarded (status pending)
  (5, NULL, 1, '2026-11-18 09:30:00', '2026-11-18 09:30:00', 'Document registered',   1, '2026-11-18 09:30:00');
