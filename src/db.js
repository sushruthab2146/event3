import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Initialize SQLite database and ensure schema tables exist.
 * @param {string} dbPath Path to SQLite file or ':memory:'
 * @returns {DatabaseSync}
 */
export function initDatabase(dbPath = path.join(process.cwd(), 'data', 'eventflow.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      event_type TEXT NOT NULL CHECK(event_type IN ('Wedding', 'Corporate', 'Birthday', 'Cultural')),
      event_date TEXT NOT NULL,
      start_time TEXT NOT NULL DEFAULT '10:00',
      end_time TEXT NOT NULL DEFAULT '22:00',
      status TEXT NOT NULL DEFAULT 'Planning' CHECK(status IN ('Planning', 'Confirmed', 'In Progress', 'Completed', 'Cancelled')),
      budget REAL NOT NULL DEFAULT 0,
      expected_guests INTEGER NOT NULL DEFAULT 50,
      organizer TEXT NOT NULL DEFAULT 'Event Coordinator',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      assignee TEXT NOT NULL DEFAULT 'Unassigned',
      due_date TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium' CHECK(priority IN ('High', 'Medium', 'Low')),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'In Progress', 'Completed')),
      auto_generated INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS schedule_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location_area TEXT NOT NULL DEFAULT 'Main Hall',
      owner TEXT NOT NULL DEFAULT 'Event Lead',
      notes TEXT NOT NULL DEFAULT '',
      auto_generated INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS venues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      price_per_day REAL NOT NULL,
      amenities TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.5,
      style TEXT NOT NULL DEFAULT 'Banquet'
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Catering', 'Decoration', 'Photography', 'Entertainment', 'Audio/Visual')),
      price REAL NOT NULL,
      contact_email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.6,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      resource_type TEXT NOT NULL CHECK(resource_type IN ('venue', 'vendor')),
      resource_id INTEGER NOT NULL,
      booking_date TEXT NOT NULL,
      agreed_cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Confirmed' CHECK(status IN ('Confirmed', 'Pending', 'Cancelled')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      rsvp_status TEXT NOT NULL DEFAULT 'Pending' CHECK(rsvp_status IN ('Confirmed', 'Pending', 'Declined')),
      party_size INTEGER NOT NULL DEFAULT 1,
      dietary_preference TEXT NOT NULL DEFAULT 'Standard',
      table_group TEXT NOT NULL DEFAULT 'General'
      ,FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      task_id INTEGER,
      title TEXT NOT NULL,
      remind_at TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'Upcoming' CHECK(severity IN ('Urgent', 'Upcoming', 'Info')),
      dismissed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  return db;
}
