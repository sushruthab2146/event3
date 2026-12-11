import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateEventAutomation, getActiveReminders } from './automation.js';
import {
  BOOKING_STATUSES,
  VENDOR_CATEGORIES,
  isIsoDate,
  isTimeString,
  validateEventInput,
  validateGuestInput,
  validateTaskInput
} from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, statusCode, message, details = null) {
  const payload = { error: message };
  if (details) payload.details = details;
  sendJson(res, statusCode, payload);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Invalid JSON request body.');
  }
}

class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function enrichEventSummary(db, event) {
  const taskCounts = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN status != 'Completed' THEN 1 ELSE 0 END) AS pending
    FROM tasks WHERE event_id = ?
  `).get(event.id);

  const guestCounts = db.prepare(`
    SELECT
      COALESCE(SUM(party_size), 0) AS total_invited,
      COALESCE(SUM(CASE WHEN rsvp_status = 'Confirmed' THEN party_size ELSE 0 END), 0) AS confirmed_heads,
      COALESCE(SUM(CASE WHEN rsvp_status = 'Pending' THEN party_size ELSE 0 END), 0) AS pending_heads,
      COALESCE(SUM(CASE WHEN rsvp_status = 'Declined' THEN party_size ELSE 0 END), 0) AS declined_heads
    FROM guests WHERE event_id = ?
  `).get(event.id);

  const bookingSpend = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN agreed_cost ELSE 0 END), 0) AS committed_spend,
      COUNT(CASE WHEN status != 'Cancelled' THEN 1 END) AS active_bookings
    FROM bookings WHERE event_id = ?
  `).get(event.id);

  const venueBooking = db.prepare(`
    SELECT b.id, b.status, v.name AS venue_name, v.city
    FROM bookings b
    JOIN venues v ON v.id = b.resource_id
    WHERE b.event_id = ? AND b.resource_type = 'venue' AND b.status != 'Cancelled'
    LIMIT 1
  `).get(event.id);

  return {
    ...event,
    taskStats: {
      total: taskCounts.total || 0,
      completed: taskCounts.completed || 0,
      pending: taskCounts.pending || 0
    },
    guestStats: {
      totalInvited: guestCounts.total_invited || 0,
      confirmed: guestCounts.confirmed_heads || 0,
      pending: guestCounts.pending_heads || 0,
      declined: guestCounts.declined_heads || 0
    },
    committedSpend: bookingSpend.committed_spend || 0,
    activeBookings: bookingSpend.active_bookings || 0,
    bookedVenue: venueBooking || null
  };
}

function getFullEventDetails(db, eventId) {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
  if (!event) return null;

  const summary = enrichEventSummary(db, event);
  const tasks = db.prepare(`
    SELECT * FROM tasks WHERE event_id = ?
    ORDER BY
      CASE status WHEN 'Pending' THEN 0 WHEN 'In Progress' THEN 1 ELSE 2 END,
      due_date ASC,
      id ASC
  `).all(eventId);

  const schedule = db.prepare(`
    SELECT * FROM schedule_items WHERE event_id = ?
    ORDER BY start_time ASC, id ASC
  `).all(eventId);

  const bookings = db.prepare(`
    SELECT
      b.*,
      CASE
        WHEN b.resource_type = 'venue' THEN (SELECT name FROM venues WHERE id = b.resource_id)
        ELSE (SELECT name FROM vendors WHERE id = b.resource_id)
      END AS resource_name,
      CASE
        WHEN b.resource_type = 'venue' THEN (SELECT style || ' • ' || city || ' (Cap ' || capacity || ')' FROM venues WHERE id = b.resource_id)
        ELSE (SELECT category || ' • ' || phone FROM vendors WHERE id = b.resource_id)
      END AS resource_meta
    FROM bookings b
    WHERE b.event_id = ?
    ORDER BY b.resource_type ASC, b.id DESC
  `).all(eventId);

  const guests = db.prepare(`
    SELECT * FROM guests WHERE event_id = ?
    ORDER BY CASE rsvp_status WHEN 'Confirmed' THEN 0 WHEN 'Pending' THEN 1 ELSE 2 END, name ASC
  `).all(eventId);

  const cateringBreakdown = db.prepare(`
    SELECT dietary_preference, COALESCE(SUM(party_size), 0) AS heads
    FROM guests
    WHERE event_id = ? AND rsvp_status = 'Confirmed'
    GROUP BY dietary_preference
    ORDER BY heads DESC
  `).all(eventId);

  const reminders = getActiveReminders(db).filter((r) => r.event_id === eventId);

  return {
    event: summary,
    tasks,
    schedule,
    bookings,
    guests,
    cateringBreakdown,
    reminders
  };
}

/**
 * Create an HTTP server wired to the supplied SQLite database instance.
 */
export function createAppServer(db, options = {}) {
  const publicDir = options.publicDir || DEFAULT_PUBLIC_DIR;

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method || 'GET';

      // --- API Routes ---
      if (pathname.startsWith('/api/')) {
        if (method === 'GET' && pathname === '/api/health') {
          return sendJson(res, 200, { ok: true, timestamp: new Date().toISOString() });
        }

        if (method === 'GET' && pathname === '/api/dashboard') {
          const eventsRaw = db.prepare('SELECT * FROM events ORDER BY event_date ASC, id DESC').all();
          const events = eventsRaw.map((ev) => enrichEventSummary(db, ev));
          const reminders = getActiveReminders(db);
          const stats = {
            totalEvents: events.length,
            activeEvents: events.filter((e) => e.status !== 'Completed' && e.status !== 'Cancelled').length,
            pendingTasks: events.reduce((sum, e) => sum + e.taskStats.pending, 0),
            urgentReminders: reminders.filter((r) => r.severity === 'Urgent').length,
            totalConfirmedGuests: events.reduce((sum, e) => sum + e.guestStats.confirmed, 0),
            totalBudget: events.reduce((sum, e) => sum + Number(e.budget || 0), 0),
            committedSpend: events.reduce((sum, e) => sum + Number(e.committedSpend || 0), 0)
          };
          return sendJson(res, 200, { stats, events, reminders });
        }

        // Events collection
        if (pathname === '/api/events') {
          if (method === 'GET') {
            const typeFilter = url.searchParams.get('type');
            const search = (url.searchParams.get('search') || '').trim().toLowerCase();
            let rows = db.prepare('SELECT * FROM events ORDER BY event_date ASC, id DESC').all();
            if (typeFilter && typeFilter !== 'All') {
              rows = rows.filter((r) => r.event_type === typeFilter);
            }
            if (search) {
              rows = rows.filter(
                (r) =>
                  r.title.toLowerCase().includes(search) ||
                  r.organizer.toLowerCase().includes(search) ||
                  r.description.toLowerCase().includes(search)
              );
            }
            return sendJson(res, 200, { events: rows.map((r) => enrichEventSummary(db, r)) });
          }

          if (method === 'POST') {
            const body = await readJsonBody(req);
            const errors = validateEventInput(body, false);
            if (errors.length) return sendError(res, 400, errors.join(' '), errors);

            const info = db.prepare(`
              INSERT INTO events (title, event_type, event_date, start_time, end_time, status, budget, expected_guests, organizer, description)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              body.title.trim(),
              body.event_type,
              body.event_date,
              isTimeString(body.start_time) ? body.start_time : '10:00',
              isTimeString(body.end_time) ? body.end_time : '22:00',
              body.status || 'Planning',
              Number(body.budget ?? 5000),
              Number(body.expected_guests ?? 100),
              (body.organizer || 'Event Coordinator').trim(),
              (body.description || '').trim()
            );

            const eventId = Number(info.lastInsertRowid);
            const created = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
            const automation = body.autoGenerate === false ? { tasksCreated: 0, scheduleCreated: 0, remindersCreated: 0 } : generateEventAutomation(db, created);

            return sendJson(res, 201, {
              ...getFullEventDetails(db, eventId),
              automation
            });
          }
        }

        // Single Event & nested resources: /api/events/:id(/...)
        const eventMatch = pathname.match(/^\/api\/events\/(\d+)(?:\/(auto-schedule|tasks|schedule|bookings|guests))?$/);
        if (eventMatch) {
          const eventId = Number(eventMatch[1]);
          const subResource = eventMatch[2] || null;
          const event = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId);
          if (!event) return sendError(res, 404, `Event ${eventId} not found.`);

          if (!subResource) {
            if (method === 'GET') {
              return sendJson(res, 200, getFullEventDetails(db, eventId));
            }
            if (method === 'PATCH') {
              const body = await readJsonBody(req);
              const errors = validateEventInput(body, true);
              if (errors.length) return sendError(res, 400, errors.join(' '), errors);

              db.prepare(`
                UPDATE events
                SET title = ?, event_type = ?, event_date = ?, start_time = ?, end_time = ?,
                    status = ?, budget = ?, expected_guests = ?, organizer = ?, description = ?
                WHERE id = ?
              `).run(
                body.title !== undefined ? body.title.trim() : event.title,
                body.event_type !== undefined ? body.event_type : event.event_type,
                body.event_date !== undefined ? body.event_date : event.event_date,
                body.start_time !== undefined && isTimeString(body.start_time) ? body.start_time : event.start_time,
                body.end_time !== undefined && isTimeString(body.end_time) ? body.end_time : event.end_time,
                body.status !== undefined ? body.status : event.status,
                body.budget !== undefined ? Number(body.budget) : event.budget,
                body.expected_guests !== undefined ? Number(body.expected_guests) : event.expected_guests,
                body.organizer !== undefined ? body.organizer.trim() : event.organizer,
                body.description !== undefined ? body.description.trim() : event.description,
                eventId
              );
              return sendJson(res, 200, getFullEventDetails(db, eventId));
            }
            if (method === 'DELETE') {
              db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
              return sendJson(res, 200, { deleted: true, id: eventId });
            }
          }

          if (subResource === 'auto-schedule' && method === 'POST') {
            const result = generateEventAutomation(db, event);
            return sendJson(res, 200, {
              automation: result,
              ...getFullEventDetails(db, eventId)
            });
          }

          if (subResource === 'tasks' && method === 'POST') {
            const body = await readJsonBody(req);
            const errors = validateTaskInput(body, false);
            if (errors.length) return sendError(res, 400, errors.join(' '), errors);

            const info = db.prepare(`
              INSERT INTO tasks (event_id, title, category, assignee, due_date, priority, status, auto_generated)
              VALUES (?, ?, ?, ?, ?, ?, ?, 0)
            `).run(
              eventId,
              body.title.trim(),
              (body.category || 'General').trim(),
              (body.assignee || 'Unassigned').trim(),
              body.due_date,
              body.priority || 'Medium',
              body.status || 'Pending'
            );
            const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(Number(info.lastInsertRowid));
            return sendJson(res, 201, { task });
          }

          if (subResource === 'schedule' && method === 'POST') {
            const body = await readJsonBody(req);
            if (!body.title || !body.title.trim()) {
              return sendError(res, 400, 'Schedule item title is required.');
            }
            if (!isTimeString(body.start_time) || !isTimeString(body.end_time)) {
              return sendError(res, 400, 'start_time and end_time must be in HH:MM format.');
            }
            const info = db.prepare(`
              INSERT INTO schedule_items (event_id, title, start_time, end_time, location_area, owner, notes, auto_generated)
              VALUES (?, ?, ?, ?, ?, ?, ?, 0)
            `).run(
              eventId,
              body.title.trim(),
              body.start_time,
              body.end_time,
              (body.location_area || 'Main Hall').trim(),
              (body.owner || 'Event Lead').trim(),
              (body.notes || '').trim()
            );
            const item = db.prepare('SELECT * FROM schedule_items WHERE id = ?').get(Number(info.lastInsertRowid));
            return sendJson(res, 201, { item });
          }

          if (subResource === 'bookings' && method === 'POST') {
            const body = await readJsonBody(req);
            const resourceType = body.resource_type;
            const resourceId = Number(body.resource_id);
            const bookingDate = body.booking_date || event.event_date;

            if (resourceType !== 'venue' && resourceType !== 'vendor') {
              return sendError(res, 400, 'resource_type must be "venue" or "vendor".');
            }
            if (!Number.isInteger(resourceId) || resourceId < 1) {
              return sendError(res, 400, 'Valid resource_id is required.');
            }
            if (!isIsoDate(bookingDate)) {
              return sendError(res, 400, 'booking_date must be in YYYY-MM-DD format.');
            }

            const resource = db
              .prepare(resourceType === 'venue' ? 'SELECT * FROM venues WHERE id = ?' : 'SELECT * FROM vendors WHERE id = ?')
              .get(resourceId);
            if (!resource) {
              return sendError(res, 404, `${resourceType} ${resourceId} not found.`);
            }

            // Double-booking conflict check on the same date
            const conflict = db.prepare(`
              SELECT b.id, e.title AS conflicting_event
              FROM bookings b
              JOIN events e ON e.id = b.event_id
              WHERE b.resource_type = ? AND b.resource_id = ? AND b.booking_date = ? AND b.status != 'Cancelled'
              LIMIT 1
            `).get(resourceType, resourceId, bookingDate);

            if (conflict) {
              return sendError(
                res,
                409,
                `${resource.name} is already booked on ${bookingDate} for "${conflict.conflicting_event}".`
              );
            }

            // Enforce single active venue per event if booking a venue
            if (resourceType === 'venue') {
              const existingVenue = db.prepare(`
                SELECT b.id, v.name AS venue_name
                FROM bookings b
                JOIN venues v ON v.id = b.resource_id
                WHERE b.event_id = ? AND b.resource_type = 'venue' AND b.status != 'Cancelled'
                LIMIT 1
              `).get(eventId);
              if (existingVenue) {
                return sendError(
                  res,
                  409,
                  `This event already has an active venue booked (${existingVenue.venue_name}). Cancel or remove it before booking another venue.`
                );
              }
            }

            const defaultCost = resourceType === 'venue' ? resource.price_per_day : resource.price;
            const status = BOOKING_STATUSES.includes(body.status) ? body.status : 'Confirmed';

            const info = db.prepare(`
              INSERT INTO bookings (event_id, resource_type, resource_id, booking_date, agreed_cost, status, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(
              eventId,
              resourceType,
              resourceId,
              bookingDate,
              body.agreed_cost !== undefined ? Number(body.agreed_cost) : defaultCost,
              status,
              (body.notes || '').trim()
            );

            const createdBooking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(info.lastInsertRowid));
            return sendJson(res, 201, { booking: createdBooking });
          }

          if (subResource === 'guests' && method === 'POST') {
            const body = await readJsonBody(req);
            const errors = validateGuestInput(body, false);
            if (errors.length) return sendError(res, 400, errors.join(' '), errors);

            const info = db.prepare(`
              INSERT INTO guests (event_id, name, email, phone, rsvp_status, party_size, dietary_preference, table_group)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
              eventId,
              body.name.trim(),
              (body.email || '').trim(),
              (body.phone || '').trim(),
              body.rsvp_status || 'Pending',
              Number(body.party_size ?? 1),
              (body.dietary_preference || 'Standard').trim(),
              (body.table_group || 'General').trim()
            );
            const guest = db.prepare('SELECT * FROM guests WHERE id = ?').get(Number(info.lastInsertRowid));
            return sendJson(res, 201, { guest });
          }
        }

        // Individual task routes
        const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
        if (taskMatch) {
          const taskId = Number(taskMatch[1]);
          const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
          if (!task) return sendError(res, 404, `Task ${taskId} not found.`);

          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const errors = validateTaskInput(body, true);
            if (errors.length) return sendError(res, 400, errors.join(' '), errors);

            db.prepare(`
              UPDATE tasks
              SET title = ?, category = ?, assignee = ?, due_date = ?, priority = ?, status = ?
              WHERE id = ?
            `).run(
              body.title !== undefined ? body.title.trim() : task.title,
              body.category !== undefined ? body.category.trim() : task.category,
              body.assignee !== undefined ? body.assignee.trim() : task.assignee,
              body.due_date !== undefined ? body.due_date : task.due_date,
              body.priority !== undefined ? body.priority : task.priority,
              body.status !== undefined ? body.status : task.status,
              taskId
            );
            return sendJson(res, 200, { task: db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) });
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
            return sendJson(res, 200, { deleted: true, id: taskId });
          }
        }

        // Individual schedule item routes
        const schedMatch = pathname.match(/^\/api\/schedule\/(\d+)$/);
        if (schedMatch) {
          const itemId = Number(schedMatch[1]);
          const item = db.prepare('SELECT * FROM schedule_items WHERE id = ?').get(itemId);
          if (!item) return sendError(res, 404, `Schedule item ${itemId} not found.`);

          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            db.prepare(`
              UPDATE schedule_items
              SET title = ?, start_time = ?, end_time = ?, location_area = ?, owner = ?, notes = ?
              WHERE id = ?
            `).run(
              body.title !== undefined ? body.title.trim() : item.title,
              body.start_time !== undefined && isTimeString(body.start_time) ? body.start_time : item.start_time,
              body.end_time !== undefined && isTimeString(body.end_time) ? body.end_time : item.end_time,
              body.location_area !== undefined ? body.location_area.trim() : item.location_area,
              body.owner !== undefined ? body.owner.trim() : item.owner,
              body.notes !== undefined ? body.notes.trim() : item.notes,
              itemId
            );
            return sendJson(res, 200, { item: db.prepare('SELECT * FROM schedule_items WHERE id = ?').get(itemId) });
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM schedule_items WHERE id = ?').run(itemId);
            return sendJson(res, 200, { deleted: true, id: itemId });
          }
        }

        // Venues
        if (pathname === '/api/venues') {
          if (method === 'GET') {
            const search = (url.searchParams.get('search') || '').trim().toLowerCase();
            const minCapacity = Number(url.searchParams.get('minCapacity') || 0);
            const date = url.searchParams.get('date');

            let venues = db.prepare('SELECT * FROM venues ORDER BY rating DESC, price_per_day ASC').all();
            if (search) {
              venues = venues.filter(
                (v) =>
                  v.name.toLowerCase().includes(search) ||
                  v.city.toLowerCase().includes(search) ||
                  v.amenities.toLowerCase().includes(search) ||
                  v.style.toLowerCase().includes(search)
              );
            }
            if (minCapacity > 0) {
              venues = venues.filter((v) => v.capacity >= minCapacity);
            }
            if (date && isIsoDate(date)) {
              const bookedRows = db.prepare(`
                SELECT b.resource_id, e.title AS booked_for
                FROM bookings b
                JOIN events e ON e.id = b.event_id
                WHERE b.resource_type = 'venue' AND b.booking_date = ? AND b.status != 'Cancelled'
              `).all(date);
              const bookedMap = new Map(bookedRows.map((r) => [r.resource_id, r.booked_for]));
              venues = venues.map((v) => ({
                ...v,
                is_available: !bookedMap.has(v.id),
                booked_for: bookedMap.get(v.id) || null
              }));
            }
            return sendJson(res, 200, { venues });
          }

          if (method === 'POST') {
            const body = await readJsonBody(req);
            if (!body.name || !body.city || !body.capacity || body.price_per_day === undefined) {
              return sendError(res, 400, 'name, city, capacity, and price_per_day are required.');
            }
            const info = db.prepare(`
              INSERT INTO venues (name, city, capacity, price_per_day, amenities, rating, style)
              VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(
              body.name.trim(),
              body.city.trim(),
              Number(body.capacity),
              Number(body.price_per_day),
              (body.amenities || '').trim(),
              Number(body.rating ?? 4.7),
              (body.style || 'Banquet').trim()
            );
            return sendJson(res, 201, { venue: db.prepare('SELECT * FROM venues WHERE id = ?').get(Number(info.lastInsertRowid)) });
          }
        }

        // Vendors
        if (pathname === '/api/vendors') {
          if (method === 'GET') {
            const category = url.searchParams.get('category');
            const search = (url.searchParams.get('search') || '').trim().toLowerCase();
            const date = url.searchParams.get('date');

            let vendors = db.prepare('SELECT * FROM vendors ORDER BY rating DESC, price ASC').all();
            if (category && category !== 'All') {
              vendors = vendors.filter((v) => v.category === category);
            }
            if (search) {
              vendors = vendors.filter(
                (v) =>
                  v.name.toLowerCase().includes(search) ||
                  v.category.toLowerCase().includes(search) ||
                  v.description.toLowerCase().includes(search)
              );
            }
            if (date && isIsoDate(date)) {
              const bookedRows = db.prepare(`
                SELECT b.resource_id, e.title AS booked_for
                FROM bookings b
                JOIN events e ON e.id = b.event_id
                WHERE b.resource_type = 'vendor' AND b.booking_date = ? AND b.status != 'Cancelled'
              `).all(date);
              const bookedMap = new Map(bookedRows.map((r) => [r.resource_id, r.booked_for]));
              vendors = vendors.map((v) => ({
                ...v,
                is_available: !bookedMap.has(v.id),
                booked_for: bookedMap.get(v.id) || null
              }));
            }
            return sendJson(res, 200, { vendors, categories: VENDOR_CATEGORIES });
          }

          if (method === 'POST') {
            const body = await readJsonBody(req);
            if (!body.name || !VENDOR_CATEGORIES.includes(body.category) || body.price === undefined) {
              return sendError(res, 400, `name, valid category (${VENDOR_CATEGORIES.join(', ')}), and price are required.`);
            }
            const info = db.prepare(`
              INSERT INTO vendors (name, category, price, contact_email, phone, rating, description)
              VALUES (?, ?, ?, ?, ?, ?, ?)
            `).run(
              body.name.trim(),
              body.category,
              Number(body.price),
              (body.contact_email || '').trim(),
              (body.phone || '').trim(),
              Number(body.rating ?? 4.7),
              (body.description || '').trim()
            );
            return sendJson(res, 201, { vendor: db.prepare('SELECT * FROM vendors WHERE id = ?').get(Number(info.lastInsertRowid)) });
          }
        }

        // Individual Booking routes
        const bookingMatch = pathname.match(/^\/api\/bookings\/(\d+)$/);
        if (bookingMatch) {
          const bookingId = Number(bookingMatch[1]);
          const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
          if (!booking) return sendError(res, 404, `Booking ${bookingId} not found.`);

          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const nextStatus = body.status !== undefined ? body.status : booking.status;
            if (!BOOKING_STATUSES.includes(nextStatus)) {
              return sendError(res, 400, `status must be one of: ${BOOKING_STATUSES.join(', ')}.`);
            }
            db.prepare('UPDATE bookings SET status = ?, agreed_cost = ?, notes = ? WHERE id = ?').run(
              nextStatus,
              body.agreed_cost !== undefined ? Number(body.agreed_cost) : booking.agreed_cost,
              body.notes !== undefined ? body.notes.trim() : booking.notes,
              bookingId
            );
            return sendJson(res, 200, { booking: db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) });
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM bookings WHERE id = ?').run(bookingId);
            return sendJson(res, 200, { deleted: true, id: bookingId });
          }
        }

        // Individual Guest routes
        const guestMatch = pathname.match(/^\/api\/guests\/(\d+)$/);
        if (guestMatch) {
          const guestId = Number(guestMatch[1]);
          const guest = db.prepare('SELECT * FROM guests WHERE id = ?').get(guestId);
          if (!guest) return sendError(res, 404, `Guest ${guestId} not found.`);

          if (method === 'PATCH') {
            const body = await readJsonBody(req);
            const errors = validateGuestInput(body, true);
            if (errors.length) return sendError(res, 400, errors.join(' '), errors);

            db.prepare(`
              UPDATE guests
              SET name = ?, email = ?, phone = ?, rsvp_status = ?, party_size = ?, dietary_preference = ?, table_group = ?
              WHERE id = ?
            `).run(
              body.name !== undefined ? body.name.trim() : guest.name,
              body.email !== undefined ? body.email.trim() : guest.email,
              body.phone !== undefined ? body.phone.trim() : guest.phone,
              body.rsvp_status !== undefined ? body.rsvp_status : guest.rsvp_status,
              body.party_size !== undefined ? Number(body.party_size) : guest.party_size,
              body.dietary_preference !== undefined ? body.dietary_preference.trim() : guest.dietary_preference,
              body.table_group !== undefined ? body.table_group.trim() : guest.table_group,
              guestId
            );
            return sendJson(res, 200, { guest: db.prepare('SELECT * FROM guests WHERE id = ?').get(guestId) });
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM guests WHERE id = ?').run(guestId);
            return sendJson(res, 200, { deleted: true, id: guestId });
          }
        }

        // Reminders
        if (method === 'GET' && pathname === '/api/reminders') {
          return sendJson(res, 200, { reminders: getActiveReminders(db) });
        }

        const remMatch = pathname.match(/^\/api\/reminders\/(auto-task-\d+|\d+)$/);
        if (remMatch && method === 'PATCH') {
          const rawId = remMatch[1];
          const body = await readJsonBody(req);
          if (rawId.startsWith('auto-task-')) {
            const taskId = Number(rawId.replace('auto-task-', ''));
            const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId);
            if (!task) return sendError(res, 404, 'Reminder task not found.');
            if (body.completeTask) {
              db.prepare("UPDATE tasks SET status = 'Completed' WHERE id = ?").run(taskId);
            } else {
              db.prepare(`
                INSERT INTO reminders (event_id, task_id, title, remind_at, severity, dismissed)
                VALUES (?, ?, ?, ?, 'Upcoming', 1)
              `).run(task.event_id, taskId, task.title, task.due_date);
            }
            return sendJson(res, 200, { updated: true });
          }

          const remId = Number(rawId);
          const rem = db.prepare('SELECT * FROM reminders WHERE id = ?').get(remId);
          if (!rem) return sendError(res, 404, `Reminder ${remId} not found.`);
          if (body.completeTask && rem.task_id) {
            db.prepare("UPDATE tasks SET status = 'Completed' WHERE id = ?").run(rem.task_id);
          }
          db.prepare('UPDATE reminders SET dismissed = ? WHERE id = ?').run(body.dismissed ? 1 : 0, remId);
          return sendJson(res, 200, { reminder: db.prepare('SELECT * FROM reminders WHERE id = ?').get(remId) });
        }

        return sendError(res, 404, `API endpoint not found: ${method} ${pathname}`);
      }

      // --- Static Frontend Serving ---
      let targetPath = pathname === '/' ? '/index.html' : pathname;
      const safePath = path.normalize(targetPath).replace(/^(\.\.[/\\])+/, '');
      const fullPath = path.join(publicDir, safePath);

      if (!fullPath.startsWith(publicDir)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }

      if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        return fs.createReadStream(fullPath).pipe(res);
      }

      // SPA fallback to index.html for non-file routes
      const indexFile = path.join(publicDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return fs.createReadStream(indexFile).pipe(res);
      }

      res.writeHead(404);
      res.end('Not Found');
    } catch (err) {
      if (err instanceof HttpError) {
        return sendError(res, err.status, err.message, err.details);
      }
      console.error('Server error:', err);
      return sendError(res, 500, 'Internal server error.');
    }
  });
}
