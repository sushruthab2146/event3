# Step 2: System Design & Architecture

## 1. High-Level Architecture
EventFlow follows a clean **3-Tier Modular Architecture**:

```text
+-------------------------------------------------------------------+
|                     Presentation Tier (SPA)                       |
|  public/index.html | public/styles.css | public/app.js            |
|  - Dashboard & KPIs       - Automated Schedule & Task Board       |
|  - Venue & Vendor Market  - Guest & Catering Manager              |
|  - Proactive Reminders Center                                     |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON REST API
+---------------------------------v---------------------------------+
|                    Application & API Tier                         |
|  src/server.js (Static + API Router)                              |
|  src/automation.js (Event Templates, Auto-Scheduler, Reminders)   |
|  src/validation.js (Input Validation & Date Conflict Guards)      |
+---------------------------------+---------------------------------+
                                  | SQL (Prepared Statements)
+---------------------------------v---------------------------------+
|                       Data Tier (SQLite)                          |
|  src/db.js + src/seed.js (node:sqlite DatabaseSync)               |
|  Tables: events, tasks, schedule_items, venues, vendors,          |
|          bookings, guests, reminders                              |
+-------------------------------------------------------------------+
```

## 2. Database Schema (ER Overview)
- **`events`**: `id`, `title`, `event_type` (`Wedding` | `Corporate` | `Birthday` | `Cultural`), `event_date`, `start_time`, `end_time`, `status`, `budget`, `expected_guests`, `organizer`, `description`, `created_at`
- **`tasks`**: `id`, `event_id` (FK), `title`, `category`, `assignee`, `due_date`, `priority` (`High` | `Medium` | `Low`), `status` (`Pending` | `In Progress` | `Completed`), `auto_generated`, `reminder_sent`
- **`schedule_items`**: `id`, `event_id` (FK), `title`, `start_time`, `end_time`, `location_area`, `owner`, `notes`, `auto_generated`
- **`venues`**: `id`, `name`, `city`, `capacity`, `price_per_day`, `amenities`, `rating`, `image_tag`
- **`vendors`**: `id`, `name`, `category` (`Catering` | `Decoration` | `Photography` | `Entertainment` | `Audio/Visual`), `price`, `contact_email`, `phone`, `rating`, `description`
- **`bookings`**: `id`, `event_id` (FK), `resource_type` (`venue` | `vendor`), `resource_id`, `booking_date`, `agreed_cost`, `status` (`Confirmed` | `Pending` | `Cancelled`), `notes`
- **`guests`**: `id`, `event_id` (FK), `name`, `email`, `phone`, `rsvp_status` (`Confirmed` | `Pending` | `Declined`), `party_size`, `dietary_preference`, `table_group`
- **`reminders`**: `id`, `event_id` (FK), `task_id` (FK nullable), `title`, `remind_at`, `severity` (`Urgent` | `Upcoming` | `Info`), `dismissed`

## 3. REST API Endpoints
- `GET /api/health` — Server health check
- `GET /api/dashboard` — Aggregated KPIs, upcoming events, and active reminders
- `GET /api/events` — List all events with task/guest/budget rollups
- `POST /api/events` — Create event (with optional `autoGenerate: true` to populate tasks, schedule, and reminders)
- `GET /api/events/:id` — Detailed event view (tasks, schedule, bookings, guests, catering breakdown, reminders)
- `PATCH /api/events/:id` — Update event details/status
- `DELETE /api/events/:id` — Delete event and cascade related records
- `POST /api/events/:id/auto-schedule` — Regenerate or append automated tasks, schedule slots, and reminders
- `POST /api/events/:id/tasks` | `PATCH /api/tasks/:id` | `DELETE /api/tasks/:id`
- `POST /api/events/:id/schedule` | `PATCH /api/schedule/:id` | `DELETE /api/schedule/:id`
- `GET /api/venues` | `POST /api/venues` (browse/filter/add venues)
- `GET /api/vendors` | `POST /api/vendors` (browse/filter/add vendors)
- `POST /api/events/:id/bookings` | `PATCH /api/bookings/:id` | `DELETE /api/bookings/:id` (enforces single-date conflict check!)
- `POST /api/events/:id/guests` | `PATCH /api/guests/:id` | `DELETE /api/guests/:id`
- `GET /api/reminders` | `PATCH /api/reminders/:id` (dismiss or resolve reminders, plus live overdue scan)

## 4. Automation Logic
1. **Event-Type Blueprints**: Distinct task & day-of-schedule blueprints exist for **Wedding**, **Corporate**, **Birthday**, and **Cultural** programs.
2. **Relative Date Calculation**: Task due dates are calculated relative to `event_date` (e.g., `-30 days`, `-14 days`, `-7 days`, `-1 day`, `0 days`) and clamped sensibly if the event is near-term.
3. **Automatic Reminder Generation**: Tasks with High priority or due within 72 hours automatically generate active reminders, and the reminder engine flags overdue uncompleted tasks in real time.
4. **Booking Conflict Prevention**: Attempting to book a venue or vendor already booked (`Confirmed` or `Pending`) for another event on the same `booking_date` returns HTTP `409 Conflict`.
