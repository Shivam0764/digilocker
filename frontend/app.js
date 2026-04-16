// ============================================================
// app.js — Frontend JavaScript
// Movie Ticket Booking System — DBMS Project
// ============================================================
// Calls the Express backend API (running on localhost:3000)
// and updates the DOM with data fetched from MySQL.
// ============================================================

const API_BASE = 'http://localhost:3000/api';

// ── State (stored in sessionStorage across page navigation) ──
const State = {
    get userId() { return sessionStorage.getItem('userId'); },
    get userName() { return sessionStorage.getItem('userName'); },
    get userEmail() { return sessionStorage.getItem('userEmail'); },
    get movieId() { return sessionStorage.getItem('movieId'); },
    get movieTitle() { return sessionStorage.getItem('movieTitle'); },
    get showId() { return sessionStorage.getItem('showId'); },
    get showInfo() { return sessionStorage.getItem('showInfo'); },

    set(key, val) { sessionStorage.setItem(key, val); }
};

// ── Utility helpers ───────────────────────────────────────────
function formatDateTime(dt) {
    const d = new Date(dt);
    return d.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
    });
}

function showError(containerId, msg) {
    const el = document.getElementById(containerId);
    if (el) el.innerHTML = `<p class="error-msg">⚠️ ${msg}</p>`;
}

// ============================================================
// PAGE: index.html — Load users, then movies
// ============================================================
async function initIndexPage() {
    await loadUsers();
}

// STEP 1: Load all users (SELECT * FROM Users)
async function loadUsers() {
    try {
        const res = await fetch(`${API_BASE}/users`);
        const data = await res.json();

        const container = document.getElementById('user-list');
        if (!data.success || data.users.length === 0) {
            container.innerHTML = '<p class="error-msg">No users found in database.</p>';
            return;
        }

        container.innerHTML = '';
        data.users.forEach(user => {
            const btn = document.createElement('button');
            btn.className = 'user-btn';
            btn.id = `user-${user.user_id}`;
            btn.textContent = `${user.name} (${user.email})`;

            // If already selected, mark it
            if (State.userId === String(user.user_id)) {
                btn.classList.add('selected');
                loadMovies(); // show movies if returning to page
            }

            btn.onclick = () => selectUser(user.user_id, user.name, user.email, btn);
            container.appendChild(btn);
        });
    } catch (e) {
        showError('user-list', 'Cannot connect to server. Is the backend running? (node server.js)');
    }
}

function selectUser(id, name, email, btnEl) {
    // Deselect all, select clicked
    document.querySelectorAll('.user-btn').forEach(b => b.classList.remove('selected'));
    btnEl.classList.add('selected');

    State.set('userId', id);
    State.set('userName', name);
    State.set('userEmail', email);

    // Now show the movies section
    document.getElementById('movies-section').style.display = 'block';
    loadMovies();
}

// ── Toggle the register form visibility ───────────────────────
function toggleRegisterForm() {
    const form = document.getElementById('register-form');
    const btn = document.getElementById('toggle-register-btn');
    const isHidden = form.style.display === 'none';

    form.style.display = isHidden ? 'block' : 'none';
    btn.textContent = isHidden ? '✖ Cancel Registration' : '➕ Register New User';

    // Clear fields when reopening
    if (isHidden) {
        document.getElementById('reg-name').value = '';
        document.getElementById('reg-email').value = '';
        document.getElementById('register-msg').style.display = 'none';
    }
}

// ── Register a new user ───────────────────────────────────────
// DB: POST /api/users
// SQL: INSERT INTO Users (name, email) VALUES (?, ?)
async function registerUser() {
    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const msgEl = document.getElementById('register-msg');
    const btn = document.getElementById('register-btn');

    // Basic client-side validation
    if (!name || !email) {
        msgEl.textContent = '⚠️ Please fill in both name and email.';
        msgEl.className = 'register-msg error-msg';
        msgEl.style.display = 'block';
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Registering...';
    msgEl.style.display = 'none';

    try {
        // POST /api/users → INSERT INTO Users (name, email) VALUES (?, ?)
        const res = await fetch(`${API_BASE}/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email })
        });
        const data = await res.json();

        if (data.success) {
            // Show success message
            msgEl.textContent = `✅ ${data.message}`;
            msgEl.className = 'register-msg success-msg';
            msgEl.style.display = 'block';

            // Add the new user button to the list immediately (no page reload)
            const newUser = data.user;
            const container = document.getElementById('user-list');
            const newBtn = document.createElement('button');
            newBtn.className = 'user-btn';
            newBtn.id = `user-${newUser.user_id}`;
            newBtn.textContent = `${newUser.name} (${newUser.email})`;
            newBtn.onclick = () => selectUser(newUser.user_id, newUser.name, newUser.email, newBtn);
            container.appendChild(newBtn);

            // Auto-select the newly registered user
            newBtn.click();

            // Close the form after a short delay
            setTimeout(() => {
                toggleRegisterForm();
                msgEl.style.display = 'none';
            }, 1800);

        } else {
            msgEl.textContent = `⚠️ ${data.message}`;
            msgEl.className = 'register-msg error-msg';
            msgEl.style.display = 'block';
        }
    } catch (e) {
        msgEl.textContent = '⚠️ Cannot connect to server. Check backend.';
        msgEl.className = 'register-msg error-msg';
        msgEl.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Register';
    }
}

// STEP 2: Load all movies (SELECT * FROM Movies)
// DB: GET /api/movies → SELECT movie_id, title, genre, duration FROM Movies
async function loadMovies() {
    const container = document.getElementById('movie-list');
    container.innerHTML = '<p class="loading">Fetching movies from MySQL...</p>';

    try {
        const res = await fetch(`${API_BASE}/movies`);
        const data = await res.json();

        if (!data.success || data.movies.length === 0) {
            container.innerHTML = '<p class="error-msg">No movies found in database.</p>';
            return;
        }

        container.innerHTML = '';
        data.movies.forEach(movie => {
            const card = document.createElement('div');
            card.className = 'movie-card';
            card.id = `movie-${movie.movie_id}`;
            card.innerHTML = `
                <span class="genre-badge">${movie.genre}</span>
                <h3>${movie.title}</h3>
                <p class="movie-meta">⏱ ${movie.duration} min</p>
            `;
            card.onclick = () => selectMovie(movie.movie_id, movie.title);
            container.appendChild(card);
        });
    } catch (e) {
        showError('movie-list', 'Cannot fetch movies. Check backend server.');
    }
}

function selectMovie(movieId, movieTitle) {
    if (!State.userId) {
        alert('Please select a user / profile first.');
        return;
    }
    State.set('movieId', movieId);
    State.set('movieTitle', movieTitle);
    window.location.href = 'shows.html';
}

// ============================================================
// PAGE: shows.html — Load shows for selected movie
// DB: GET /api/shows/:movie_id
// SQL: SELECT s.*, t.name, t.location FROM Shows s JOIN Theaters t ...
// ============================================================
async function initShowsPage() {
    const movieId = State.movieId;
    const movieTitle = State.movieTitle;

    if (!movieId) {
        window.location.href = 'index.html';
        return;
    }

    // Update heading
    const heading = document.getElementById('movie-title-heading');
    if (heading) heading.textContent = `Shows for: ${movieTitle}`;

    // Fix "Back" link to preserve context
    const backLink = document.getElementById('back-to-shows');
    if (backLink) backLink.href = 'index.html';

    const container = document.getElementById('show-list');
    container.innerHTML = '<p class="loading">Fetching shows from MySQL...</p>';

    try {
        const res = await fetch(`${API_BASE}/shows/${movieId}`);
        const data = await res.json();

        if (!data.success || data.shows.length === 0) {
            container.innerHTML = '<p class="error-msg">No shows found for this movie.</p>';
            return;
        }

        container.innerHTML = '';
        data.shows.forEach(show => {
            const card = document.createElement('div');
            card.className = 'show-card';
            card.id = `show-${show.show_id}`;
            card.innerHTML = `
                <div>
                    <div class="show-time-main">🕐 ${formatDateTime(show.show_time)}</div>
                    <div class="show-theater">🏛️ ${show.theater_name} — ${show.theater_location}</div>
                </div>
                <span class="show-arrow">→</span>
            `;
            card.onclick = () => selectShow(show.show_id, show.theater_name, show.show_time);
            container.appendChild(card);
        });
    } catch (e) {
        showError('show-list', 'Cannot fetch shows. Check backend server.');
    }
}

function selectShow(showId, theaterName, showTime) {
    State.set('showId', showId);
    State.set('showInfo', `${theaterName} — ${formatDateTime(showTime)}`);
    window.location.href = 'seats.html';
}

// ============================================================
// PAGE: seats.html — Load seat map for selected show
// DB: GET /api/seats/:show_id
// SQL: SELECT seat_id, seat_number, status FROM Seats WHERE show_id = ?
// ============================================================
let selectedSeatId = null;
let selectedSeatNumber = null;

async function initSeatsPage() {
    const showId = State.showId;
    const showInfo = State.showInfo;

    if (!showId) {
        window.location.href = 'shows.html';
        return;
    }

    // Show context info
    const infoLine = document.getElementById('show-info-line');
    if (infoLine) infoLine.textContent = `Show: ${showInfo}  |  User: ${State.userName}`;

    await loadSeats(showId);
}

async function loadSeats(showId) {
    const grid = document.getElementById('seat-grid');
    grid.innerHTML = '<p class="loading">Fetching seats from MySQL...</p>';

    try {
        const res = await fetch(`${API_BASE}/seats/${showId}`);
        const data = await res.json();

        if (!data.success || data.seats.length === 0) {
            grid.innerHTML = '<p class="error-msg">No seats found for this show.</p>';
            return;
        }

        grid.innerHTML = '';
        data.seats.forEach(seat => {
            const btn = document.createElement('button');
            btn.className = `seat-btn ${seat.status.toLowerCase()}`;
            btn.id = `seat-${seat.seat_id}`;
            btn.textContent = seat.seat_number;
            btn.disabled = seat.status === 'Booked';
            btn.title = seat.status === 'Booked' ? 'Already Booked' : `Select seat ${seat.seat_number}`;

            if (seat.status === 'Available') {
                btn.onclick = () => selectSeat(seat.seat_id, seat.seat_number, btn);
            }
            grid.appendChild(btn);
        });
    } catch (e) {
        showError('seat-grid', 'Cannot fetch seats. Check backend server.');
    }
}

function selectSeat(seatId, seatNumber, btnEl) {
    // Deselect previously selected seat
    document.querySelectorAll('.seat-btn.selected').forEach(b => {
        b.classList.remove('selected');
        b.classList.add('available');
    });

    // Select this seat
    btnEl.classList.remove('available');
    btnEl.classList.add('selected');
    selectedSeatId = seatId;
    selectedSeatNumber = seatNumber;

    // Show booking panel
    document.getElementById('selected-seat-label').textContent = seatNumber;
    document.getElementById('booking-panel').style.display = 'block';
    document.getElementById('booking-error').style.display = 'none';
}

// ── BOOK THE SEAT ─────────────────────────────────────────────
// DB: POST /api/book
// SQL Step 1: INSERT INTO Bookings (user_id, show_id, seat_id) VALUES (?, ?, ?)
// SQL Step 2: UPDATE Seats SET status = 'Booked' WHERE seat_id = ?
async function confirmBooking() {
    if (!selectedSeatId) return;

    const btn = document.getElementById('confirm-btn');
    const errEl = document.getElementById('booking-error');
    btn.disabled = true;
    btn.textContent = 'Processing...';
    errEl.style.display = 'none';

    try {
        const res = await fetch(`${API_BASE}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: parseInt(State.userId),
                user_name: State.userName,
                user_email: State.userEmail,
                show_id: parseInt(State.showId),
                seat_id: selectedSeatId
            })
        });
        const data = await res.json();

        if (data.success) {
            // Navigate to confirmation page with booking ID
            window.location.href = `confirmation.html?booking_id=${data.booking_id}`;
        } else {
            errEl.textContent = data.message || 'Booking failed. Please try again.';
            errEl.style.display = 'block';
            btn.disabled = false;
            btn.textContent = 'Book This Seat';
        }
    } catch (e) {
        errEl.textContent = 'Cannot connect to server. Check backend.';
        errEl.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Book This Seat';
    }
}

// ============================================================
// PAGE: confirmation.html — Fetch full booking details
// DB: GET /api/booking/:booking_id
// SQL: Multi-table JOIN across all 6 tables
// ============================================================
async function initConfirmationPage() {
    const params = new URLSearchParams(window.location.search);
    const booking_id = params.get('booking_id');

    if (!booking_id) {
        document.getElementById('loading-section').style.display = 'none';
        document.getElementById('error-section').style.display = 'block';
        document.getElementById('error-text').textContent = 'No booking ID provided.';
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/booking/${booking_id}`);
        const data = await res.json();

        document.getElementById('loading-section').style.display = 'none';

        if (!data.success) {
            document.getElementById('error-section').style.display = 'block';
            document.getElementById('error-text').textContent = data.message;
            return;
        }

        const b = data.booking;

        // Fill ticket fields with JOIN query results
        document.getElementById('t-booking-id').textContent = b.booking_id;
        document.getElementById('t-user-name').textContent = b.user_name;
        document.getElementById('t-user-email').textContent = b.user_email;
        document.getElementById('t-movie').textContent = b.movie_title;
        document.getElementById('t-genre').textContent = b.genre;
        document.getElementById('t-duration').textContent = `${b.duration_mins} minutes`;
        document.getElementById('t-theater').textContent = b.theater_name;
        document.getElementById('t-location').textContent = b.theater_location;
        document.getElementById('t-show-time').textContent = formatDateTime(b.show_time);
        document.getElementById('t-seat').textContent = b.seat_number;
        document.getElementById('t-booking-date').textContent = formatDateTime(b.booking_date);

        document.getElementById('ticket-section').style.display = 'block';
    } catch (e) {
        document.getElementById('loading-section').style.display = 'none';
        document.getElementById('error-section').style.display = 'block';
        document.getElementById('error-text').textContent = 'Cannot connect to server. Check backend.';
    }
}

// ============================================================
// ROUTER — Detect current page and run the right init function
// ============================================================
(function router() {
    const page = window.location.pathname.split('/').pop() || 'index.html';

    if (page === 'index.html' || page === '') initIndexPage();
    else if (page === 'shows.html') initShowsPage();
    else if (page === 'seats.html') initSeatsPage();
    else if (page === 'confirmation.html') initConfirmationPage();
})();
