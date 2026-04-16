// ============================================================
// DigiLocker - Main Server Entry Point (server.js)
// ============================================================
const express  = require('express');
const cors     = require('cors');
const path     = require('path');
const fs       = require('fs');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 5000;

// ─── MIDDLEWARE ───────────────────────────────────────────────
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'] }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ─── API ROUTES ───────────────────────────────────────────────
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/documents', require('./routes/documents'));

// ─── SHARED DOCUMENT (PUBLIC ACCESS) ─────────────────────────
const db = require('./db');
app.get('/api/shared/:token', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT sd.*, d.doc_name, d.file_name, d.original_name, d.file_mime,
                    u.full_name as owner_name
             FROM shared_documents sd
             JOIN documents d ON sd.doc_id = d.doc_id
             JOIN users u ON sd.shared_by = u.user_id
             WHERE sd.share_token = ? AND sd.is_active = 1
             AND (sd.expires_at IS NULL OR sd.expires_at > NOW())`,
            [req.params.token]
        );

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Link is invalid or has expired.' });
        }

        const share = rows[0];

        // Increment view count
        await db.query('UPDATE shared_documents SET view_count = view_count + 1 WHERE share_id = ?', [share.share_id]);

        if (share.access_type === 'view') {
            // Return document info
            return res.json({
                success: true,
                doc_name: share.doc_name,
                owner: share.owner_name,
                file_url: `/uploads/${share.file_name}`,
                file_mime: share.file_mime
            });
        } else {
            // Force download
            const filePath = path.join(__dirname, 'uploads', share.file_name);
            if (fs.existsSync(filePath)) {
                return res.download(filePath, share.original_name);
            }
            return res.status(404).json({ success: false, message: 'File not found.' });
        }
    } catch (err) {
        console.error('Shared access error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── HEALTH CHECK ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
    res.json({ success: true, message: 'DigiLocker API is running!', timestamp: new Date() });
});

// ─── CATCH-ALL: Serve Frontend ────────────────────────────────
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// ─── START SERVER ─────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`\n🔐 DigiLocker API running on http://localhost:${PORT}`);
    console.log(`📂 Upload directory: ${path.join(__dirname, 'uploads')}`);
    console.log(`🌐 Open http://localhost:${PORT} in your browser\n`);
});
