# ER Diagram — Movie Ticket Booking System

## Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    Users {
        int user_id PK
        varchar name
        varchar email
    }

    Movies {
        int movie_id PK
        varchar title
        varchar genre
        int duration
    }

    Theaters {
        int theater_id PK
        varchar name
        varchar location
    }

    Shows {
        int show_id PK
        int movie_id FK
        int theater_id FK
        datetime show_time
    }

    Seats {
        int seat_id PK
        int show_id FK
        varchar seat_number
        enum status
    }

    Bookings {
        int booking_id PK
        int user_id FK
        int show_id FK
        int seat_id FK
        datetime booking_date
    }

    Movies  ||--o{ Shows    : "has"
    Theaters ||--o{ Shows   : "hosts"
    Shows   ||--o{ Seats    : "contains"
    Users   ||--o{ Bookings : "makes"
    Shows   ||--o{ Bookings : "booked for"
    Seats   ||--o{ Bookings : "reserved via"
```

---

## Table Relationships (Text)

```
Users ─────────────────────────────────┐
                                       │ 1:N
Movies ──── 1:N ──── Shows ──── 1:N ──── Bookings
                        │
Theaters ── 1:N ────────┘
                        │
                     1:N ──── Seats ──── 1:1 ──── Bookings
```

---

## Cardinality Summary

| Relationship         | Type | Description                          |
|---------------------|------|--------------------------------------|
| Movies → Shows      | 1:N  | One movie can have many shows        |
| Theaters → Shows    | 1:N  | One theater can host many shows      |
| Shows → Seats       | 1:N  | One show has many seats              |
| Users → Bookings    | 1:N  | One user can make many bookings      |
| Shows → Bookings    | 1:N  | One show can have many bookings      |
| Seats → Bookings    | 1:1  | One seat leads to one booking (UNIQUE constraint) |

---

## Normalization (3NF)

### 1NF (Atomic values)
All columns hold atomic values. No multi-valued attributes.

### 2NF (No partial dependency)
All non-key attributes depend on the **full** primary key.
- `Seats.status` depends on `seat_id`, not just `show_id`.
- `Shows.show_time` depends on `show_id`, not on part of a composite key.

### 3NF (No transitive dependency)
No non-key attribute depends on another non-key attribute.
- Theater details (name, location) are in the `Theaters` table, not duplicated in `Shows`.
- Movie details (title, genre) are in the `Movies` table, not in `Shows` or `Bookings`.
