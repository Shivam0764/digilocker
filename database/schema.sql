-- ============================================================
-- Movie Ticket Booking System — Database Schema
-- DBMS Academic Project
-- Author: Student
-- ============================================================

-- Create and select the database
CREATE DATABASE IF NOT EXISTS movie_booking_db;
USE movie_booking_db;

-- ============================================================
-- TABLE 1: Users
-- Stores registered users of the system
-- ============================================================
CREATE TABLE IF NOT EXISTS Users (
    user_id   INT AUTO_INCREMENT PRIMARY KEY,
    name      VARCHAR(100) NOT NULL,
    email     VARCHAR(150) NOT NULL UNIQUE   -- Ensures no duplicate emails
);

-- ============================================================
-- TABLE 2: Movies
-- Stores movie details (independent entity, no FK)
-- ============================================================
CREATE TABLE IF NOT EXISTS Movies (
    movie_id  INT AUTO_INCREMENT PRIMARY KEY,
    title     VARCHAR(200) NOT NULL,
    genre     VARCHAR(50)  NOT NULL,
    duration  INT          NOT NULL   -- Duration in minutes
);

-- ============================================================
-- TABLE 3: Theaters
-- Stores theater/hall details (independent entity, no FK)
-- ============================================================
CREATE TABLE IF NOT EXISTS Theaters (
    theater_id INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(150) NOT NULL,
    location   VARCHAR(200) NOT NULL
);

-- ============================================================
-- TABLE 4: Shows
-- Links Movies to Theaters at a specific time (bridge entity)
-- FK: movie_id → Movies, theater_id → Theaters
-- ============================================================
CREATE TABLE IF NOT EXISTS Shows (
    show_id    INT AUTO_INCREMENT PRIMARY KEY,
    movie_id   INT      NOT NULL,
    theater_id INT      NOT NULL,
    show_time  DATETIME NOT NULL,

    FOREIGN KEY (movie_id)   REFERENCES Movies(movie_id)   ON DELETE CASCADE,
    FOREIGN KEY (theater_id) REFERENCES Theaters(theater_id) ON DELETE CASCADE
);

-- ============================================================
-- TABLE 5: Seats
-- Each row represents one seat in a specific show
-- status ENUM enforces only 'Available' or 'Booked' values
-- UNIQUE(show_id, seat_number) prevents duplicate seat numbers per show
-- ============================================================
CREATE TABLE IF NOT EXISTS Seats (
    seat_id     INT AUTO_INCREMENT PRIMARY KEY,
    show_id     INT          NOT NULL,
    seat_number VARCHAR(10)  NOT NULL,
    status      ENUM('Available', 'Booked') NOT NULL DEFAULT 'Available',

    UNIQUE KEY uq_show_seat (show_id, seat_number),   -- No duplicate seat per show
    FOREIGN KEY (show_id) REFERENCES Shows(show_id) ON DELETE CASCADE
);

-- ============================================================
-- TABLE 6: Bookings
-- Records each ticket booking
-- user_name and user_email are stored directly here as a
-- snapshot of the user at booking time (denormalized intentionally)
-- so booking records remain self-contained.
-- FK: user_id → Users, show_id → Shows, seat_id → Seats
-- booking_date auto-filled with current timestamp
-- ============================================================
CREATE TABLE IF NOT EXISTS Bookings (
    booking_id   INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT          NOT NULL,
    user_name    VARCHAR(100) NOT NULL,         -- Snapshot of user name at booking time
    user_email   VARCHAR(150) NOT NULL,         -- Snapshot of user email at booking time
    show_id      INT          NOT NULL,
    seat_id      INT          NOT NULL UNIQUE,  -- One booking per seat per show
    booking_date DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES Users(user_id)   ON DELETE RESTRICT,
    FOREIGN KEY (show_id) REFERENCES Shows(show_id)   ON DELETE RESTRICT,
    FOREIGN KEY (seat_id) REFERENCES Seats(seat_id)   ON DELETE RESTRICT
);

-- ============================================================
-- SAMPLE DATA — for testing
-- ============================================================

-- Insert sample Users
INSERT INTO Users (name, email) VALUES
    ('Alice Johnson',  'alice@example.com'),
    ('Bob Smith',      'bob@example.com'),
    ('Charlie Brown',  'charlie@example.com');

-- Insert sample Movies
INSERT INTO Movies (title, genre, duration) VALUES
    ('Inception',        'Sci-Fi',  148),
    ('The Dark Knight',  'Action',  152),
    ('Interstellar',     'Sci-Fi',  169),
    ('Avengers: Endgame','Action',  181);

-- Insert sample Theaters
INSERT INTO Theaters (name, location) VALUES
    ('PVR Cinemas',   'Mall Road, Delhi'),
    ('INOX Multiplex','MG Road, Bangalore'),
    ('Cinepolis',     'Phoenix Mall, Mumbai');

-- Insert sample Shows
INSERT INTO Shows (movie_id, theater_id, show_time) VALUES
    (1, 1, '2026-04-09 10:00:00'),   -- Inception at PVR, morning
    (1, 1, '2026-04-09 14:00:00'),   -- Inception at PVR, afternoon
    (2, 2, '2026-04-09 11:00:00'),   -- Dark Knight at INOX
    (3, 3, '2026-04-09 18:00:00'),   -- Interstellar at Cinepolis
    (4, 1, '2026-04-10 16:00:00');   -- Endgame at PVR

-- Insert sample Seats (10 seats per show for demo)
-- Show 1 seats (Inception morning)
INSERT INTO Seats (show_id, seat_number, status) VALUES
    (1,'A1','Available'),(1,'A2','Available'),(1,'A3','Booked'),
    (1,'A4','Available'),(1,'B1','Available'),(1,'B2','Booked'),
    (1,'B3','Available'),(1,'B4','Available'),(1,'C1','Available'),
    (1,'C2','Available');

-- Show 2 seats (Inception afternoon)
INSERT INTO Seats (show_id, seat_number, status) VALUES
    (2,'A1','Available'),(2,'A2','Booked'),(2,'A3','Available'),
    (2,'A4','Available'),(2,'B1','Booked'),(2,'B2','Available'),
    (2,'B3','Available'),(2,'B4','Available'),(2,'C1','Booked'),
    (2,'C2','Available');

-- Show 3 seats (Dark Knight)
INSERT INTO Seats (show_id, seat_number, status) VALUES
    (3,'A1','Available'),(3,'A2','Available'),(3,'A3','Available'),
    (3,'A4','Booked'),(3,'B1','Available'),(3,'B2','Available'),
    (3,'B3','Booked'),(3,'B4','Available'),(3,'C1','Available'),
    (3,'C2','Available');

-- Show 4 seats (Interstellar)
INSERT INTO Seats (show_id, seat_number, status) VALUES
    (4,'A1','Booked'),(4,'A2','Available'),(4,'A3','Available'),
    (4,'A4','Available'),(4,'B1','Available'),(4,'B2','Booked'),
    (4,'B3','Available'),(4,'B4','Available'),(4,'C1','Available'),
    (4,'C2','Booked');

-- Show 5 seats (Endgame)
INSERT INTO Seats (show_id, seat_number, status) VALUES
    (5,'A1','Available'),(5,'A2','Available'),(5,'A3','Available'),
    (5,'A4','Available'),(5,'B1','Available'),(5,'B2','Available'),
    (5,'B3','Available'),(5,'B4','Available'),(5,'C1','Available'),
    (5,'C2','Available');

-- ============================================================
-- KEY SQL QUERIES (for reference and explanation)
-- ============================================================

-- QUERY 1: SELECT all available seats for a specific show
-- Used in: GET /api/seats/:show_id
-- --------------------------------------------------------
-- SELECT seat_id, seat_number, status
-- FROM Seats
-- WHERE show_id = ? AND status = 'Available';
-- --------------------------------------------------------

-- QUERY 2: INSERT a new booking record
-- Used in: POST /api/book (step 1 of 2)
-- user_name and user_email are passed from frontend and stored directly
-- --------------------------------------------------------
-- INSERT INTO Bookings (user_id, user_name, user_email, show_id, seat_id)
-- VALUES (?, ?, ?, ?, ?);
-- --------------------------------------------------------

-- QUERY 3: UPDATE seat status to 'Booked' after booking
-- Used in: POST /api/book (step 2 of 2, runs in same transaction)
-- --------------------------------------------------------
-- UPDATE Seats
-- SET status = 'Booked'
-- WHERE seat_id = ? AND status = 'Available';
-- --------------------------------------------------------

-- QUERY 4: Full JOIN query — show booking details
-- Combines Users, Movies, Shows, Theaters, Seats, Bookings
-- --------------------------------------------------------
-- SELECT
--     b.booking_id,
--     u.name         AS user_name,
--     u.email        AS user_email,
--     m.title        AS movie_title,
--     m.genre        AS genre,
--     t.name         AS theater_name,
--     t.location     AS theater_location,
--     s.show_time,
--     se.seat_number,
--     b.booking_date
-- FROM Bookings b
--     JOIN Users    u  ON b.user_id  = u.user_id
--     JOIN Shows    s  ON b.show_id  = s.show_id
--     JOIN Movies   m  ON s.movie_id = m.movie_id
--     JOIN Theaters t  ON s.theater_id = t.theater_id
--     JOIN Seats    se ON b.seat_id  = se.seat_id
-- WHERE b.booking_id = ?;
-- --------------------------------------------------------
