// ============================================================
// db.js — MySQL Connection Pool
// ============================================================
// We use a connection POOL (not single connection) so that
// multiple API requests can run concurrently without waiting.
//
// *** IMPORTANT: Update host, user, password if needed ***
// ============================================================

const mysql = require('mysql2');

const pool = mysql.createPool({
    host:     '127.0.0.1',   // MySQL server host
    user:     'root',        // Your MySQL username
    password: 'root',            // Your MySQL password (change this!)
    database: 'movie_booking_db',
    waitForConnections: true,
    connectionLimit:    10,
    queueLimit:         0
});

// Export promise-based pool so we can use async/await in routes
module.exports = pool.promise();
