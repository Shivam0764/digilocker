# 🔐 DigiLocker — Secure Digital Document Vault

A full-stack DigiLocker web application built with **Node.js**, **Express**, **MySQL**, and **Vanilla HTML/CSS/JS**.

---

## 📁 Project Structure

```
DigiLocker/
├── backend/
│   ├── middleware/
│   │   └── auth.js          # JWT Authentication Middleware
│   ├── routes/
│   │   ├── auth.js          # Register, Login, Profile, Dashboard Stats
│   │   └── documents.js     # Upload, Download, Share, CRUD
│   ├── uploads/             # Uploaded files stored here
│   ├── db.js                # MySQL Connection Pool
│   ├── server.js            # Express Server Entry Point
│   ├── .env                 # Environment Variables
│   └── package.json
├── database/
│   └── digilocker.sql       # Full MySQL Schema (7 tables)
└── frontend/
    ├── index.html           # Main HTML (SPA)
    ├── style.css            # Premium Dark UI Styles
    └── app.js               # Frontend JavaScript
```

---

## 🗄️ Database Schema (7 Tables)

| Table | Description |
|-------|-------------|
| `users` | User accounts (name, email, phone, Aadhaar, password hash) |
| `document_categories` | Document types (Identity, Medical, Financial, etc.) |
| `documents` | Uploaded document metadata (file info, dates, issuer) |
| `shared_documents` | Shared document links with tokens and expiry |
| `document_access_log` | Audit trail of all document operations |
| `user_sessions` | JWT session tracking |
| `notifications` | In-app user notifications |

---

## 🚀 Setup & Run Instructions

### Step 1: Setup Database
1. Open **MySQL Workbench** or **phpMyAdmin**
2. Run the SQL script:
   ```sql
   source DigiLocker/database/digilocker.sql
   ```

### Step 2: Configure Environment
Edit `backend/.env`:
```
DB_PASSWORD=your_mysql_root_password
```

### Step 3: Start Backend
```bash
cd DigiLocker/backend
npm run dev
```

### Step 4: Open Browser
Go to: **http://localhost:5000**

---

## 🔑 Demo Login Credentials
| Field | Value |
|-------|-------|
| Email | `rahul@example.com` |
| Password | `password` |

---

## ✨ Features

- 🔐 **JWT Authentication** — Secure login/register with bcrypt hashed passwords
- 📤 **Document Upload** — Drag & drop PDF, JPG, PNG (up to 10MB)
- 📂 **Category Management** — 8 built-in categories (Identity, Medical, Financial, etc.)
- ⭐ **Favourites** — Star important documents
- 🔗 **Document Sharing** — Generate shareable links with view/download access
- 📊 **Dashboard Analytics** — Storage usage, document counts, recent activity
- 🔍 **Search** — Instantly search documents by name, type, number, or tags
- 📋 **Audit Logs** — Track every upload, view, download, share, and delete
- 🔔 **Notifications** — In-app notification system
- 😍 **Beautiful UI** — Dark glassmorphism design, fully responsive

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | User login |
| GET  | `/api/auth/profile` | Get user profile |
| GET  | `/api/auth/dashboard-stats` | Dashboard statistics |
| GET  | `/api/documents` | Get all documents |
| POST | `/api/documents/upload` | Upload document |
| GET  | `/api/documents/:id/download` | Download document |
| PATCH| `/api/documents/:id/favorite` | Toggle favourite |
| POST | `/api/documents/:id/share` | Share document |
| DELETE| `/api/documents/:id` | Soft delete document |
| GET  | `/api/shared/:token` | Access shared document |
