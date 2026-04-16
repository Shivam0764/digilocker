// ============================================================
// server.js — Express API Server
// Movie Ticket Booking System — DBMS Project
// ============================================================
// This file contains all API routes that connect the
// frontend HTML pages to the MySQL database.
//
// Each route clearly shows which SQL query it runs and why.
// ============================================================

const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = 3000;

// ── Middleware ────────────────────────────────────────────────
app.use(cors());                        // Allow requests from frontend
app.use(express.json());                // Parse JSON request bodies
app.use(express.static('../frontend')); // Serve frontend files directly

// ============================================================
// ROUTE 1: GET /api/users
// Returns list of all users (used for "select user" on frontend)
// ── SQL: Simple SELECT from Users table ──────────────────────
// ============================================================
app.get('/api/users', async (req, res) => {
    try {
        // SQL QUERY: Fetch all registered users
        const sql = `
            SELECT user_id, name, email
            FROM Users
            ORDER BY name
        `;
        const [rows] = await db.query(sql);
        res.json({ success: true, users: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ============================================================
// ROUTE 1b: POST /api/users
// Registers a new user — INSERT into Users table
// ── SQL: INSERT INTO Users (name, email) VALUES (?, ?) ───────
// UNIQUE constraint on email prevents duplicate registrations
// ============================================================
app.post('/api/users', async (req, res) => {
    const { name, email } = req.body;

    // Validate required fields
    if (!name || !email) {
        return res.status(400).json({ success: false, message: 'Name and email are required.' });
    }

    // Basic email format check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, message: 'Invalid email format.' });
    }

    try {
        // SQL QUERY: Insert new user into Users table
        // The UNIQUE constraint on email will throw an error if email already exists
        const sql = `
            INSERT INTO Users (name, email)
            VALUES (?, ?)
        `;
        const [result] = await db.query(sql, [name.trim(), email.trim().toLowerCase()]);

        res.json({
            success: true,
            message: `User "${name}" registered successfully!`,
            user: {
                user_id: result.insertId,
                name: name.trim(),
                email: email.trim().toLowerCase()
            }
        });
    } catch (err) {
        // MySQL error code 1062 = Duplicate entry (UNIQUE constraint violation)
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ success: false, message: 'This email is already registered.' });
        }
        res.status(500).json({ success: false, message: err.message });
    }
});

// ============================================================
// ROUTE 2: GET /api/movies
// Returns all movies from the Movies table
// ── SQL: Simple SELECT from Movies table ─────────────────────
// ============================================================
app.get('/api/movies', async (req, res) => {
    try {
        // SQL QUERY: Fetch all available movies
        const sql = `
            SELECT movie_id, title, genre, duration
            FROM Movies
            ORDER BY title
        `;
        const [rows] = await db.query(sql);
        res.json({ success: true, movies: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ============================================================
// ROUTE 3: GET /api/shows/:movie_id
// Returns all shows for a specific movie
// ── SQL: JOIN between Shows and Theaters ─────────────────────
// This demonstrates a JOIN query — Shows references Theaters
// ============================================================
app.get('/api/shows/:movie_id', async (req, res) => {
    try {
        const { movie_id } = req.params;

        // SQL QUERY (JOIN): Get shows for this movie along with
        // theater name and location by joining Shows + Theaters
        const sql = `
            SELECT
                s.show_id,
                s.show_time,
                t.name     AS theater_name,
                t.location AS theater_location
            FROM Shows s
                JOIN Theaters t ON s.theater_id = t.theater_id
            WHERE s.movie_id = ?
            ORDER BY s.show_time
        `;
        const [rows] = await db.query(sql, [movie_id]);
        res.json({ success: true, shows: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ============================================================
// ROUTE 4: GET /api/seats/:show_id
// Returns ALL seats for a given show (with their status)
// ── SQL: SELECT from Seats WHERE show_id = ? ─────────────────
// The frontend uses status ('Available'/'Booked') to color seats
// ============================================================
app.get('/api/seats/:show_id', async (req, res) => {
    try {
        const { show_id } = req.params;

        // SQL QUERY: Fetch all seats for this show
        // status column (ENUM) tells us if seat is free or taken
        const sql = `
            SELECT seat_id, seat_number, status
            FROM Seats
            WHERE show_id = ?
            ORDER BY seat_number
        `;
        const [rows] = await db.query(sql, [show_id]);
        res.json({ success: true, seats: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ============================================================
// ROUTE 5: POST /api/book
// Books a seat — the CORE transaction of this system
// ── SQL: Uses a TRANSACTION with two queries ─────────────────
//   Step 1: INSERT into Bookings table (with user_name & user_email)
//   Step 2: UPDATE Seats SET status = 'Booked'
// Both steps must succeed together (ACID transaction)
// ============================================================
app.post('/api/book', async (req, res) => {
    const { user_id, user_name, user_email, show_id, seat_id } = req.body;

    // Validate required fields (including user_name and user_email)
    if (!user_id || !user_name || !user_email || !show_id || !seat_id) {
        return res.status(400).json({
            success: false,
            message: 'user_id, user_name, user_email, show_id, and seat_id are required.'
        });
    }

    // Get a dedicated connection for the transaction
    const conn = await db.getConnection();
    try {
        // Begin transaction — both queries must succeed or both roll back
        await conn.beginTransaction();

        // ── Step 1: Check seat is still available (race condition guard) ──
        const checkSql = `
            SELECT status
            FROM Seats
            WHERE seat_id = ?
        `;
        const [[seat]] = await conn.query(checkSql, [seat_id]);

        if (!seat || seat.status === 'Booked') {
            await conn.rollback();
            return res.status(409).json({ success: false, message: 'Seat is already booked. Please choose another.' });
        }

        // ── Step 2: SQL INSERT — Insert booking with user_name and user_email ──
        // user_name and user_email are stored directly in Bookings as a snapshot
        // so the booking record is self-contained even if User data changes later
        const insertSql = `
            INSERT INTO Bookings (user_id, user_name, user_email, show_id, seat_id)
            VALUES (?, ?, ?, ?, ?)
        `;
        const [insertResult] = await conn.query(insertSql, [user_id, user_name, user_email, show_id, seat_id]);
        const booking_id = insertResult.insertId;

        // ── Step 3: SQL UPDATE — Mark the seat as 'Booked' in Seats table ──
        const updateSql = `
            UPDATE Seats
            SET status = 'Booked'
            WHERE seat_id = ?
        `;
        await conn.query(updateSql, [seat_id]);

        // Both queries succeeded — commit the transaction
        await conn.commit();

        res.json({ success: true, booking_id, message: 'Booking confirmed!' });
    } catch (err) {
        // If anything fails, rollback both queries
        await conn.rollback();
        res.status(500).json({ success: false, message: err.message });
    } finally {
        // Always release connection back to pool
        conn.release();
    }
});

// ============================================================
// ROUTE 6: GET /api/booking/:booking_id
// Returns full booking details using a multi-table JOIN
// ── SQL: JOIN query across 6 tables ──────────────────────────
// This shows the power of relational DB — one query gets all info
// ============================================================
app.get('/api/booking/:booking_id', async (req, res) => {
    try {
        const { booking_id } = req.params;

        // SQL QUERY (MULTI-JOIN): Combines Bookings + Shows + Movies + Theaters + Seats
        // user_name and user_email are read directly from Bookings (stored as snapshot)
        // so we still JOIN Users only for any extra user fields if needed in future
        const sql = `
            SELECT
                b.booking_id,
                b.user_name,
                b.user_email,
                m.title        AS movie_title,
                m.genre        AS genre,
                m.duration     AS duration_mins,
                t.name         AS theater_name,
                t.location     AS theater_location,
                s.show_time,
                se.seat_number,
                b.booking_date
            FROM Bookings b
                JOIN Shows    s  ON b.show_id    = s.show_id
                JOIN Movies   m  ON s.movie_id   = m.movie_id
                JOIN Theaters t  ON s.theater_id = t.theater_id
                JOIN Seats    se ON b.seat_id    = se.seat_id
            WHERE b.booking_id = ?
        `;
        const [rows] = await db.query(sql, [booking_id]);

        if (rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Booking not found.' });
        }
        res.json({ success: true, booking: rows[0] });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// ── Start Server ──────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`\n✅ Movie Booking Server running at http://localhost:${PORT}`);
    console.log(`   Serving frontend from: ../frontend`);
    console.log(`   MySQL database: movie_booking_db\n`);
});
