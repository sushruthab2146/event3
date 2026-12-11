import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { initDatabase } from '../src/db.js';
import { seedDatabaseIfEmpty } from '../src/seed.js';
import { createAppServer } from '../src/app.js';
import { generateEventAutomation, shiftDate } from '../src/automation.js';

describe('EventFlow Case Study 3 — Integration & Automation Tests', () => {
  let db;
  let server;
  let baseUrl;

  before(async () => {
    db = initDatabase(':memory:');
    seedDatabaseIfEmpty(db, '2026-12-01');
    server = createAppServer(db);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function request(path, options = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const body = await res.json().catch(() => null);
    return { status: res.status, body, res };
  }

  it('serves the SPA index.html and health endpoint', async () => {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /EventFlow/);

    const health = await request('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.ok, true);
  });

  it('seeds venues, vendors, and all four event types', async () => {
    const dash = await request('/api/dashboard');
    assert.equal(dash.status, 200);
    assert.ok(dash.body.stats.totalEvents >= 4);

    const types = new Set(dash.body.events.map((e) => e.event_type));
    assert.deepEqual(types, new Set(['Wedding', 'Corporate', 'Birthday', 'Cultural']));

    const venues = await request('/api/venues');
    assert.ok(venues.body.venues.length >= 5);

    const vendors = await request('/api/vendors');
    assert.ok(vendors.body.vendors.length >= 6);
  });

  it('creates an event and auto-generates tailored tasks, schedule, and reminders', async () => {
    const created = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Winter Cultural Night',
        event_type: 'Cultural',
        event_date: '2026-12-20',
        budget: 9000,
        expected_guests: 180,
        organizer: 'Aria Patel'
      })
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.event.title, 'Winter Cultural Night');
    assert.ok(created.body.automation.tasksCreated >= 5);
    assert.ok(created.body.automation.scheduleCreated >= 6);
    assert.ok(created.body.tasks.length >= 5);
    assert.ok(created.body.schedule.length >= 6);

    // Calling auto-schedule again should be idempotent (0 duplicates added)
    const rerun = await request(`/api/events/${created.body.event.id}/auto-schedule`, {
      method: 'POST'
    });
    assert.equal(rerun.status, 200);
    assert.equal(rerun.body.automation.tasksCreated, 0);
    assert.equal(rerun.body.automation.scheduleCreated, 0);
  });

  it('prevents double-booking a venue or vendor on the same date', async () => {
    const ev1 = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Birthday Gala A',
        event_type: 'Birthday',
        event_date: '2026-12-28',
        autoGenerate: false
      })
    });
    const ev2 = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Corporate Mixer B',
        event_type: 'Corporate',
        event_date: '2026-12-28',
        autoGenerate: false
      })
    });

    // Book Venue #1 for Event 1 -> succeeds
    const b1 = await request(`/api/events/${ev1.body.event.id}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ resource_type: 'venue', resource_id: 1 })
    });
    assert.equal(b1.status, 201);

    // Book Venue #1 for Event 2 on the same date -> 409 Conflict
    const b2 = await request(`/api/events/${ev2.body.event.id}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ resource_type: 'venue', resource_id: 1 })
    });
    assert.equal(b2.status, 409);
    assert.match(b2.body.error, /already booked/i);

    // Check venue availability endpoint reflects booked status for 2026-12-28
    const avail = await request('/api/venues?date=2026-12-28');
    const v1 = avail.body.venues.find((v) => v.id === 1);
    assert.equal(v1.is_available, false);
    assert.equal(v1.booked_for, 'Birthday Gala A');

    // Book Vendor #3 for Event 1, then conflict for Event 2
    const vb1 = await request(`/api/events/${ev1.body.event.id}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ resource_type: 'vendor', resource_id: 3 })
    });
    assert.equal(vb1.status, 201);

    const vb2 = await request(`/api/events/${ev2.body.event.id}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ resource_type: 'vendor', resource_id: 3 })
    });
    assert.equal(vb2.status, 409);

    // Cancel Event 1's vendor booking -> Event 2 can now book Vendor #3
    const cancel = await request(`/api/bookings/${vb1.body.booking.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Cancelled' })
    });
    assert.equal(cancel.status, 200);

    const vb2Retry = await request(`/api/events/${ev2.body.event.id}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ resource_type: 'vendor', resource_id: 3 })
    });
    assert.equal(vb2Retry.status, 201);
  });

  it('tracks guest RSVPs and calculates catering meal breakdowns accurately', async () => {
    const ev = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: 'RSVP Test Wedding',
        event_type: 'Wedding',
        event_date: '2026-12-30',
        autoGenerate: false
      })
    });
    const eventId = ev.body.event.id;

    await request(`/api/events/${eventId}/guests`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Alice', rsvp_status: 'Confirmed', party_size: 2, dietary_preference: 'Vegetarian' })
    });
    await request(`/api/events/${eventId}/guests`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Bob', rsvp_status: 'Confirmed', party_size: 3, dietary_preference: 'Standard' })
    });
    await request(`/api/events/${eventId}/guests`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Charlie', rsvp_status: 'Pending', party_size: 2, dietary_preference: 'Vegetarian' })
    });

    const details = await request(`/api/events/${eventId}`);
    assert.equal(details.body.event.guestStats.confirmed, 5);
    assert.equal(details.body.event.guestStats.pending, 2);

    const veg = details.body.cateringBreakdown.find((c) => c.dietary_preference === 'Vegetarian');
    const std = details.body.cateringBreakdown.find((c) => c.dietary_preference === 'Standard');
    assert.equal(veg.heads, 2);
    assert.equal(std.heads, 3);
  });

  it('updates task status and resolves reminders', async () => {
    const ev = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Urgent Reminder Event',
        event_type: 'Corporate',
        event_date: shiftDate(new Date().toISOString().slice(0, 10), 2),
        autoGenerate: true
      })
    });
    const firstTask = ev.body.tasks[0];
    const patch = await request(`/api/tasks/${firstTask.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Completed' })
    });
    assert.equal(patch.status, 200);
    assert.equal(patch.body.task.status, 'Completed');

    const details = await request(`/api/events/${ev.body.event.id}`);
    assert.equal(details.body.event.taskStats.completed, 1);
  });

  it('rejects invalid input with 400 and missing resources with 404', async () => {
    const badEvent = await request('/api/events', {
      method: 'POST',
      body: JSON.stringify({ title: '', event_type: 'InvalidType', event_date: 'not-a-date' })
    });
    assert.equal(badEvent.status, 400);

    const missing = await request('/api/events/999999');
    assert.equal(missing.status, 404);
  });

  it('shifts dates accurately across month boundaries', () => {
    assert.equal(shiftDate('2026-12-01', -1), '2026-11-30');
    assert.equal(shiftDate('2026-12-30', 3), '2027-01-02');
  });
});
