-- ============================================
-- DIGILOCKER DATABASE SCHEMA
-- Project: DigiLocker - Digital Document Vault
-- Author: Student Project
-- Date: 2026-04-16
-- ============================================

CREATE DATABASE IF NOT EXISTS digilocker_db;
USE digilocker_db;

-- ============================================
-- TABLE 1: users
-- Stores registered user information
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    user_id        INT AUTO_INCREMENT PRIMARY KEY,
    full_name      VARCHAR(150) NOT NULL,
    email          VARCHAR(150) NOT NULL UNIQUE,
    phone          VARCHAR(15) NOT NULL UNIQUE,
    aadhaar_number VARCHAR(12) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    profile_pic    VARCHAR(255) DEFAULT NULL,
    is_verified    TINYINT(1) DEFAULT 0,
    otp_code       VARCHAR(10) DEFAULT NULL,
    otp_expiry     DATETIME DEFAULT NULL,
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================
-- TABLE 2: document_categories
-- Categories of documents (Aadhaar, PAN, etc.)
-- ============================================
CREATE TABLE IF NOT EXISTS document_categories (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    icon_class    VARCHAR(100) DEFAULT 'bi-file-earmark',
    description   TEXT,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Insert default categories
INSERT INTO document_categories (category_name, icon_class, description) VALUES
('Identity Proof',     'bi-person-badge',        'Aadhaar, PAN Card, Passport, Voter ID'),
('Educational',        'bi-mortarboard',          'Degree certificates, Marksheets, Diplomas'),
('Medical',            'bi-heart-pulse',          'Health records, Prescriptions, Reports'),
('Financial',          'bi-bank',                 'Bank statements, ITR, Insurance policies'),
('Property',           'bi-house',                'Land records, Property deeds, NOC'),
('Vehicle',            'bi-car-front',            'RC, DL, PUC, Insurance'),
('Employment',         'bi-briefcase',            'Offer letters, Payslips, Experience letters'),
('Other',              'bi-folder2',              'Miscellaneous documents');

-- ============================================
-- TABLE 3: documents
-- Stores metadata of uploaded documents
-- ============================================
CREATE TABLE IF NOT EXISTS documents (
    doc_id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    category_id     INT NOT NULL,
    doc_name        VARCHAR(255) NOT NULL,
    doc_type        VARCHAR(100) NOT NULL,        -- e.g., "Aadhaar Card", "PAN Card"
    file_name       VARCHAR(255) NOT NULL,        -- stored file name on disk
    original_name   VARCHAR(255) NOT NULL,        -- original uploaded file name
    file_path       VARCHAR(500) NOT NULL,
    file_size       BIGINT DEFAULT 0,             -- size in bytes
    file_mime       VARCHAR(100) DEFAULT NULL,
    issue_date      DATE DEFAULT NULL,
    expiry_date     DATE DEFAULT NULL,
    doc_number      VARCHAR(100) DEFAULT NULL,    -- unique doc number (Aadhaar/PAN etc.)
    issuing_auth    VARCHAR(200) DEFAULT NULL,    -- issuing authority
    is_verified     TINYINT(1) DEFAULT 0,
    is_favorite     TINYINT(1) DEFAULT 0,
    tags            VARCHAR(500) DEFAULT NULL,
    status          ENUM('active','archived','deleted') DEFAULT 'active',
    uploaded_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES document_categories(category_id) ON DELETE RESTRICT
);

-- ============================================
-- TABLE 4: shared_documents
-- Tracks documents shared with others
-- ============================================
CREATE TABLE IF NOT EXISTS shared_documents (
    share_id        INT AUTO_INCREMENT PRIMARY KEY,
    doc_id          INT NOT NULL,
    shared_by       INT NOT NULL,                 -- user_id of sharer
    shared_with     VARCHAR(150) NOT NULL,        -- email of recipient
    share_token     VARCHAR(255) NOT NULL UNIQUE, -- unique access token
    access_type     ENUM('view','download') DEFAULT 'view',
    is_password_protected TINYINT(1) DEFAULT 0,
    share_password  VARCHAR(255) DEFAULT NULL,
    expires_at      DATETIME DEFAULT NULL,
    max_views       INT DEFAULT NULL,
    view_count      INT DEFAULT 0,
    is_active       TINYINT(1) DEFAULT 1,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (doc_id) REFERENCES documents(doc_id) ON DELETE CASCADE,
    FOREIGN KEY (shared_by) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- TABLE 5: document_access_log
-- Audit log for all document operations
-- ============================================
CREATE TABLE IF NOT EXISTS document_access_log (
    log_id          INT AUTO_INCREMENT PRIMARY KEY,
    doc_id          INT NOT NULL,
    user_id         INT DEFAULT NULL,
    action          ENUM('upload','view','download','share','delete','edit','archive') NOT NULL,
    ip_address      VARCHAR(45) DEFAULT NULL,
    user_agent      VARCHAR(500) DEFAULT NULL,
    accessed_at     DATETIME DEFAULT CURRENT_TIMESTAMP,
    share_id        INT DEFAULT NULL,
    notes           TEXT DEFAULT NULL,
    FOREIGN KEY (doc_id) REFERENCES documents(doc_id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

-- ============================================
-- TABLE 6: user_sessions
-- Tracks active user login sessions
-- ============================================
CREATE TABLE IF NOT EXISTS user_sessions (
    session_id      INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    session_token   VARCHAR(255) NOT NULL UNIQUE,
    ip_address      VARCHAR(45) DEFAULT NULL,
    device_info     VARCHAR(500) DEFAULT NULL,
    login_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at      DATETIME NOT NULL,
    is_active       TINYINT(1) DEFAULT 1,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- TABLE 7: notifications
-- In-app notifications for users
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
    notif_id        INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    title           VARCHAR(255) NOT NULL,
    message         TEXT NOT NULL,
    type            ENUM('info','success','warning','error') DEFAULT 'info',
    is_read         TINYINT(1) DEFAULT 0,
    doc_id          INT DEFAULT NULL,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

-- ============================================
-- INDEXES for performance
-- ============================================
CREATE INDEX idx_documents_user     ON documents(user_id);
CREATE INDEX idx_documents_category ON documents(category_id);
CREATE INDEX idx_documents_status   ON documents(status);
CREATE INDEX idx_shared_token       ON shared_documents(share_token);
CREATE INDEX idx_log_doc            ON document_access_log(doc_id);
CREATE INDEX idx_log_user           ON document_access_log(user_id);
CREATE INDEX idx_notif_user         ON notifications(user_id);

-- ============================================
-- SAMPLE DATA: Demo User
-- Password: Admin@123 (bcrypt hashed)
-- ============================================
INSERT INTO users (full_name, email, phone, aadhaar_number, password_hash, is_verified) VALUES
('Rahul Sharma', 'rahul@example.com', '9876543210', '123456789012',
 '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1),
('Priya Singh', 'priya@example.com', '9123456789', '987654321098',
 '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1);

-- ============================================
-- USEFUL QUERIES
-- ============================================

-- Get all documents for a user with category
-- SELECT d.*, dc.category_name FROM documents d
-- JOIN document_categories dc ON d.category_id = dc.category_id
-- WHERE d.user_id = 1 AND d.status = 'active';

-- Get storage usage per user
-- SELECT u.full_name, COUNT(d.doc_id) as total_docs,
--        SUM(d.file_size) as total_size_bytes
-- FROM users u LEFT JOIN documents d ON u.user_id = d.user_id
-- GROUP BY u.user_id;

-- Get shared documents (active links)
-- SELECT sd.*, d.doc_name, u.full_name as shared_by_name
-- FROM shared_documents sd
-- JOIN documents d ON sd.doc_id = d.doc_id
-- JOIN users u ON sd.shared_by = u.user_id
-- WHERE sd.is_active = 1 AND (sd.expires_at IS NULL OR sd.expires_at > NOW());

-- Get recent activity log
-- SELECT dal.*, d.doc_name, u.full_name
-- FROM document_access_log dal
-- JOIN documents d ON dal.doc_id = d.doc_id
-- LEFT JOIN users u ON dal.user_id = u.user_id
-- ORDER BY dal.accessed_at DESC LIMIT 20;
