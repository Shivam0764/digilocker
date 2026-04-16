# Movie Ticket Booking System
## DBMS Academic Project — MySQL + Node.js + Express + HTML/CSS/JS

---

## Folder Structure

```
MovieTicketBookingSystum/
├── database/
│   └── schema.sql          ← All CREATE TABLE + INSERT + key SQL queries
├── backend/
│   ├── server.js           ← Express API server (all routes)
│   ├── db.js               ← MySQL connection pool
│   └── package.json        ← Node.js dependencies
├── frontend/
│   ├── index.html          ← Page 1: Movie list
│   ├── shows.html          ← Page 2: Show selection
│   ├── seats.html          ← Page 3: Seat selection
│   ├── confirmation.html   ← Page 4: Booking confirmation
│   ├── style.css           ← Styling
│   └── app.js              ← Frontend JS (API calls)
├── er_diagram.md           ← ER Diagram + normalization
└── README.md               ← This file
```

---

## Prerequisites

- **MySQL** (v8.0+) — [Download](https://dev.mysql.com/downloads/mysql/)
- **Node.js** (v18+) — [Download](https://nodejs.org/)
- A MySQL client (MySQL Workbench, phpMyAdmin, or command line)

---

## Step-by-Step Setup

### Step 1 — Set up the MySQL Database

1. Open **MySQL Workbench** or the MySQL command line.
2. Run the SQL schema file:
   ```sql
   source C:/Users/student/Desktop/MovieTicketBookingSystum/database/schema.sql
   ```
   OR copy-paste the contents of `database/schema.sql` into MySQL Workbench and execute.

3. This will:
   - Create the `movie_booking_db` database
   - Create 6 tables: **Users, Movies, Theaters, Shows, Seats, Bookings**
   - Insert sample data for testing

✅ Verify with:
```sql
USE movie_booking_db;
SHOW TABLES;
SELECT * FROM Movies;
```

---

### Step 2 — Configure Database Password

Open `backend/db.js` and update your MySQL credentials:
```js
const pool = mysql.createPool({
    host:     'localhost',
    user:     'root',       // your MySQL username
    password: '',           // ← PUT YOUR MYSQL PASSWORD HERE
    database: 'movie_booking_db',
    ...
});
```

---

### Step 3 — Install Backend Dependencies

Open a terminal (PowerShell or CMD) and run:
```bash
cd C:\Users\student\Desktop\MovieTicketBookingSystum\backend
npm install
```

This installs: `express`, `mysql2`, `cors`

---

### Step 4 — Start the Backend Server

```bash
cd C:\Users\student\Desktop\MovieTicketBookingSystum\backend
node server.js
```

You should see:
```
✅ Movie Booking Server running at http://localhost:3000
   Serving frontend from: ../frontend
   MySQL database: movie_booking_db
```

---

### Step 5 — Open the App

Open your browser and go to:
```
http://localhost:3000
```

Or open `frontend/index.html` directly in your browser (while backend is running).

---

## How the System Works — Step by Step

| Step | User Action | Frontend | Backend API | MySQL Operation |
|------|-------------|----------|-------------|-----------------|
| 1 | Pick a user profile | `index.html` | `GET /api/users` | `SELECT * FROM Users` |
| 2 | Browse movies | `index.html` | `GET /api/movies` | `SELECT * FROM Movies` |
| 3 | Select a movie | Navigate to `shows.html` | — | — |
| 4 | View shows | `shows.html` | `GET /api/shows/:movie_id` | `SELECT ... FROM Shows JOIN Theaters` |
| 5 | Select a show | Navigate to `seats.html` | — | — |
| 6 | View seat map | `seats.html` | `GET /api/seats/:show_id` | `SELECT seat_id, seat_number, status FROM Seats WHERE show_id = ?` |
| 7 | Click a seat | Seat turns orange | — | — |
| 8 | Click "Book This Seat" | `seats.html` | `POST /api/book` | **Transaction:** `INSERT INTO Bookings` + `UPDATE Seats SET status='Booked'` |
| 9 | View confirmation | `confirmation.html` | `GET /api/booking/:id` | **6-table JOIN query** |

---

## Key SQL Queries Explained

### 1. SELECT Available Seats
```sql
-- Fetch all seats for a show and their booking status
SELECT seat_id, seat_number, status
FROM Seats
WHERE show_id = 1;
```
📍 Used in: `GET /api/seats/:show_id`

---

### 2. INSERT Booking (Transaction Step 1)
```sql
-- Insert a new booking record into the Bookings table
INSERT INTO Bookings (user_id, show_id, seat_id)
VALUES (1, 1, 3);
-- booking_date is auto-filled with CURRENT_TIMESTAMP
```
📍 Used in: `POST /api/book`

---

### 3. UPDATE Seat Status (Transaction Step 2)
```sql
-- Mark the seat as booked so no one else can book it
UPDATE Seats
SET status = 'Booked'
WHERE seat_id = 3;
```
📍 Used in: `POST /api/book` (same transaction as INSERT)

---

### 4. Multi-Table JOIN Query (Booking Confirmation)
```sql
-- Retrieve complete booking info by joining all 6 tables
SELECT
    b.booking_id,
    u.name         AS user_name,
    u.email        AS user_email,
    m.title        AS movie_title,
    m.genre,
    m.duration     AS duration_mins,
    t.name         AS theater_name,
    t.location     AS theater_location,
    s.show_time,
    se.seat_number,
    b.booking_date
FROM Bookings b
    JOIN Users    u  ON b.user_id    = u.user_id
    JOIN Shows    s  ON b.show_id    = s.show_id
    JOIN Movies   m  ON s.movie_id   = m.movie_id
    JOIN Theaters t  ON s.theater_id = t.theater_id
    JOIN Seats    se ON b.seat_id    = se.seat_id
WHERE b.booking_id = 1;
```
📍 Used in: `GET /api/booking/:booking_id`

---

## API Reference

| Method | Endpoint                  | Description                        |
|--------|---------------------------|------------------------------------|
| GET    | `/api/users`              | Get all users                      |
| GET    | `/api/movies`             | Get all movies                     |
| GET    | `/api/shows/:movie_id`    | Get shows for a movie (with JOIN)  |
| GET    | `/api/seats/:show_id`     | Get seats for a show               |
| POST   | `/api/book`               | Book a seat (INSERT + UPDATE)      |
| GET    | `/api/booking/:id`        | Get booking details (6-table JOIN) |

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Error: ER_ACCESS_DENIED_ERROR` | Wrong MySQL password in `db.js` |
| `Error: ER_BAD_DB_ERROR` | Did not run `schema.sql` yet |
| `Cannot connect to server` | Backend not running — run `node server.js` |
| Seat shows as unavailable | That seat was already booked (check `Seats` table) |

---

## Database Tables Quick Reference

```sql
USE movie_booking_db;
SELECT * FROM Users;
SELECT * FROM Movies;
SELECT * FROM Theaters;
SELECT * FROM Shows;
SELECT * FROM Seats;
SELECT * FROM Bookings;
```
