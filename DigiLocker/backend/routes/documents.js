// ============================================================
// DigiLocker - Documents Routes (routes/documents.js)
// ============================================================
const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const { v4: uuidv4 } = require('uuid');
const db       = require('../db');
const authMiddleware = require('../middleware/auth');
require('dotenv').config();

// ─── MULTER SETUP ─────────────────────────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, '..', 'uploads');
        if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${uuidv4()}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF, JPG, PNG, WEBP files allowed.'), false);
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }
});

// ─── GET ALL CATEGORIES ───────────────────────────────────────
router.get('/categories', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM document_categories ORDER BY category_name');
        res.json({ success: true, categories: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── UPLOAD DOCUMENT ─────────────────────────────────────────
router.post('/upload', authMiddleware, upload.single('document'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    const { doc_name, doc_type, category_id, issue_date, expiry_date, doc_number, issuing_auth, tags } = req.body;

    if (!doc_name || !category_id) {
        // Remove uploaded file if validation fails
        fs.unlinkSync(req.file.path);
        return res.status(400).json({ success: false, message: 'Document name and category are required.' });
    }

    try {
        const [result] = await db.query(
            `INSERT INTO documents (user_id, category_id, doc_name, doc_type, file_name, original_name, file_path,
             file_size, file_mime, issue_date, expiry_date, doc_number, issuing_auth, tags)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.user_id, category_id, doc_name,
                doc_type || 'Document',
                req.file.filename,
                req.file.originalname,
                req.file.path,
                req.file.size,
                req.file.mimetype,
                issue_date || null,
                expiry_date || null,
                doc_number || null,
                issuing_auth || null,
                tags || null
            ]
        );

        // Log action
        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "upload", ?)',
            [result.insertId, req.user.user_id, req.ip]
        );

        // Notification
        await db.query(
            'INSERT INTO notifications (user_id, title, message, type, doc_id) VALUES (?, ?, ?, "success", ?)',
            [req.user.user_id, 'Document Uploaded ✅', `"${doc_name}" has been uploaded successfully.`, result.insertId]
        );

        res.status(201).json({ success: true, message: 'Document uploaded successfully!', doc_id: result.insertId });
    } catch (err) {
        console.error('Upload Error:', err);
        if (req.file) fs.unlinkSync(req.file.path);
        res.status(500).json({ success: false, message: 'Upload failed. Please try again.' });
    }
});

// ─── GET ALL DOCUMENTS (with filters) ────────────────────────
router.get('/', authMiddleware, async (req, res) => {
    try {
        const { category_id, status, search, favorite } = req.query;
        const userId = req.user.user_id;

        let query = `SELECT d.*, dc.category_name, dc.icon_class
                     FROM documents d
                     JOIN document_categories dc ON d.category_id = dc.category_id
                     WHERE d.user_id = ?`;
        const params = [userId];

        if (category_id) { query += ' AND d.category_id = ?';  params.push(category_id); }
        if (status)      { query += ' AND d.status = ?';        params.push(status); }
        else             { query += ' AND d.status = "active"'; }
        if (favorite === '1') { query += ' AND d.is_favorite = 1'; }
        if (search) {
            query += ' AND (d.doc_name LIKE ? OR d.doc_type LIKE ? OR d.doc_number LIKE ? OR d.tags LIKE ?)';
            const s = `%${search}%`;
            params.push(s, s, s, s);
        }

        query += ' ORDER BY d.uploaded_at DESC';

        const [rows] = await db.query(query, params);
        res.json({ success: true, documents: rows });
    } catch (err) {
        console.error('Get docs error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── GET SINGLE DOCUMENT ─────────────────────────────────────
router.get('/:id', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT d.*, dc.category_name, dc.icon_class
             FROM documents d
             JOIN document_categories dc ON d.category_id = dc.category_id
             WHERE d.doc_id = ? AND d.user_id = ?`,
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        // Log view
        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "view", ?)',
            [req.params.id, req.user.user_id, req.ip]
        );

        res.json({ success: true, document: rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── DOWNLOAD DOCUMENT ────────────────────────────────────────
router.get('/:id/download', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM documents WHERE doc_id = ? AND user_id = ? AND status = "active"',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        const doc = rows[0];
        const filePath = path.join(__dirname, '..', 'uploads', doc.file_name);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: 'File not found on server.' });
        }

        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "download", ?)',
            [doc.doc_id, req.user.user_id, req.ip]
        );

        res.download(filePath, doc.original_name);
    } catch (err) {
        console.error('Download error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── UPDATE DOCUMENT ─────────────────────────────────────────
router.put('/:id', authMiddleware, async (req, res) => {
    const { doc_name, doc_type, category_id, issue_date, expiry_date, doc_number, issuing_auth, tags, is_favorite } = req.body;
    try {
        const [rows] = await db.query(
            'SELECT * FROM documents WHERE doc_id = ? AND user_id = ?',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        await db.query(
            `UPDATE documents SET doc_name = ?, doc_type = ?, category_id = ?,
             issue_date = ?, expiry_date = ?, doc_number = ?, issuing_auth = ?,
             tags = ?, is_favorite = ?
             WHERE doc_id = ? AND user_id = ?`,
            [
                doc_name || rows[0].doc_name,
                doc_type || rows[0].doc_type,
                category_id || rows[0].category_id,
                issue_date || rows[0].issue_date,
                expiry_date || rows[0].expiry_date,
                doc_number || rows[0].doc_number,
                issuing_auth || rows[0].issuing_auth,
                tags || rows[0].tags,
                is_favorite !== undefined ? is_favorite : rows[0].is_favorite,
                req.params.id, req.user.user_id
            ]
        );

        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "edit", ?)',
            [req.params.id, req.user.user_id, req.ip]
        );

        res.json({ success: true, message: 'Document updated successfully!' });
    } catch (err) {
        console.error('Update error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── TOGGLE FAVORITE ─────────────────────────────────────────
router.patch('/:id/favorite', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT is_favorite FROM documents WHERE doc_id = ? AND user_id = ?',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        const newFav = rows[0].is_favorite === 1 ? 0 : 1;
        await db.query('UPDATE documents SET is_favorite = ? WHERE doc_id = ?', [newFav, req.params.id]);
        res.json({ success: true, is_favorite: newFav, message: newFav ? 'Added to favorites!' : 'Removed from favorites.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── DELETE (SOFT) DOCUMENT ───────────────────────────────────
router.delete('/:id', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM documents WHERE doc_id = ? AND user_id = ?',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        await db.query('UPDATE documents SET status = "deleted" WHERE doc_id = ?', [req.params.id]);

        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "delete", ?)',
            [req.params.id, req.user.user_id, req.ip]
        );

        await db.query(
            'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, "warning")',
            [req.user.user_id, 'Document Deleted', `"${rows[0].doc_name}" has been deleted.`]
        );

        res.json({ success: true, message: 'Document deleted successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── SHARE DOCUMENT ──────────────────────────────────────────
router.post('/:id/share', authMiddleware, async (req, res) => {
    const { shared_with, access_type, expires_at } = req.body;
    if (!shared_with) return res.status(400).json({ success: false, message: 'Recipient email required.' });

    try {
        const [rows] = await db.query(
            'SELECT * FROM documents WHERE doc_id = ? AND user_id = ?',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        const shareToken = uuidv4();
        await db.query(
            'INSERT INTO shared_documents (doc_id, shared_by, shared_with, share_token, access_type, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
            [req.params.id, req.user.user_id, shared_with, shareToken, access_type || 'view', expires_at || null]
        );

        await db.query(
            'INSERT INTO document_access_log (doc_id, user_id, action, ip_address) VALUES (?, ?, "share", ?)',
            [req.params.id, req.user.user_id, req.ip]
        );

        const shareLink = `http://localhost:${process.env.PORT || 5000}/api/shared/${shareToken}`;
        res.json({ success: true, message: 'Document shared successfully!', share_link: shareLink, token: shareToken });
    } catch (err) {
        console.error('Share error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── ACCESS LOGS ─────────────────────────────────────────────
router.get('/:id/logs', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM documents WHERE doc_id = ? AND user_id = ?',
            [req.params.id, req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Document not found.' });

        const [logs] = await db.query(
            'SELECT * FROM document_access_log WHERE doc_id = ? ORDER BY accessed_at DESC LIMIT 50',
            [req.params.id]
        );
        res.json({ success: true, logs });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── GET NOTIFICATIONS ────────────────────────────────────────
router.get('/user/notifications', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
            [req.user.user_id]
        );
        const [[{ unread }]] = await db.query(
            'SELECT COUNT(*) as unread FROM notifications WHERE user_id = ? AND is_read = 0',
            [req.user.user_id]
        );
        res.json({ success: true, notifications: rows, unread_count: unread });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// Mark all notifications read
router.patch('/user/notifications/read', authMiddleware, async (req, res) => {
    try {
        await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.user_id]);
        res.json({ success: true, message: 'All notifications marked as read.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
