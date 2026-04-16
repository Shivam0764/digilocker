// ============================================================
// DigiLocker - Auth Routes (routes/auth.js)
// ============================================================
const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const db       = require('../db');
const authMiddleware = require('../middleware/auth');
require('dotenv').config();

// ─── REGISTER ────────────────────────────────────────────────
router.post('/register', async (req, res) => {
    const { full_name, email, phone, aadhaar_number, password } = req.body;

    if (!full_name || !email || !phone || !aadhaar_number || !password) {
        return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    if (aadhaar_number.length !== 12 || !/^\d{12}$/.test(aadhaar_number)) {
        return res.status(400).json({ success: false, message: 'Aadhaar must be exactly 12 digits.' });
    }

    try {
        // Check duplicate
        const [existing] = await db.query(
            'SELECT user_id FROM users WHERE email = ? OR phone = ? OR aadhaar_number = ?',
            [email, phone, aadhaar_number]
        );
        if (existing.length > 0) {
            return res.status(409).json({ success: false, message: 'Email, phone, or Aadhaar already registered.' });
        }

        const password_hash = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            'INSERT INTO users (full_name, email, phone, aadhaar_number, password_hash, is_verified) VALUES (?, ?, ?, ?, ?, 1)',
            [full_name, email, phone, aadhaar_number, password_hash]
        );

        // Send welcome notification
        await db.query(
            'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
            [result.insertId, 'Welcome to DigiLocker! 🎉', `Hello ${full_name}, your account has been created successfully. Start uploading your documents securely.`, 'success']
        );

        res.status(201).json({ success: true, message: 'Account created successfully! Please login.' });

    } catch (err) {
        console.error('Register Error:', err);
        res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// ─── LOGIN ────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    try {
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid credentials.' });
        }

        const user = users[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials.' });
        }

        const token = jwt.sign(
            { user_id: user.user_id, email: user.email, full_name: user.full_name },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
        );

        // Store session
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await db.query(
            'INSERT INTO user_sessions (user_id, session_token, ip_address, device_info, expires_at) VALUES (?, ?, ?, ?, ?)',
            [user.user_id, token, req.ip, req.headers['user-agent'] || 'Unknown', expiresAt]
        );

        res.json({
            success: true,
            message: 'Login successful!',
            token,
            user: {
                user_id:   user.user_id,
                full_name: user.full_name,
                email:     user.email,
                phone:     user.phone,
                profile_pic: user.profile_pic
            }
        });

    } catch (err) {
        console.error('Login Error:', err);
        res.status(500).json({ success: false, message: 'Server error. Please try again.' });
    }
});

// ─── GET PROFILE ──────────────────────────────────────────────
router.get('/profile', authMiddleware, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT user_id, full_name, email, phone, aadhaar_number, profile_pic, is_verified, created_at FROM users WHERE user_id = ?',
            [req.user.user_id]
        );
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found.' });
        res.json({ success: true, user: rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── LOGOUT ───────────────────────────────────────────────────
router.post('/logout', authMiddleware, async (req, res) => {
    const token = req.headers['authorization']?.split(' ')[1];
    try {
        await db.query('UPDATE user_sessions SET is_active = 0 WHERE session_token = ?', [token]);
        res.json({ success: true, message: 'Logged out successfully.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

// ─── GET DASHBOARD STATS ──────────────────────────────────────
router.get('/dashboard-stats', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.user_id;

        const [[{ total_docs }]] = await db.query(
            'SELECT COUNT(*) as total_docs FROM documents WHERE user_id = ? AND status = "active"', [userId]
        );
        const [[{ total_size }]] = await db.query(
            'SELECT COALESCE(SUM(file_size),0) as total_size FROM documents WHERE user_id = ? AND status = "active"', [userId]
        );
        const [[{ shared_count }]] = await db.query(
            'SELECT COUNT(*) as shared_count FROM shared_documents sd JOIN documents d ON sd.doc_id = d.doc_id WHERE d.user_id = ? AND sd.is_active = 1', [userId]
        );
        const [[{ fav_count }]] = await db.query(
            'SELECT COUNT(*) as fav_count FROM documents WHERE user_id = ? AND is_favorite = 1 AND status = "active"', [userId]
        );

        const [recent] = await db.query(
            `SELECT d.doc_name, d.uploaded_at, dc.category_name, dc.icon_class
             FROM documents d
             JOIN document_categories dc ON d.category_id = dc.category_id
             WHERE d.user_id = ? AND d.status = 'active'
             ORDER BY d.uploaded_at DESC LIMIT 5`, [userId]
        );

        const [byCategory] = await db.query(
            `SELECT dc.category_name, COUNT(d.doc_id) as count
             FROM documents d
             JOIN document_categories dc ON d.category_id = dc.category_id
             WHERE d.user_id = ? AND d.status = 'active'
             GROUP BY dc.category_id`, [userId]
        );

        res.json({
            success: true,
            stats: {
                total_docs,
                total_size,
                shared_count,
                fav_count,
                recent_docs: recent,
                by_category: byCategory
            }
        });
    } catch (err) {
        console.error('Dashboard error:', err);
        res.status(500).json({ success: false, message: 'Server error.' });
    }
});

module.exports = router;
