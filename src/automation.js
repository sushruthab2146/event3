/**
 * Event Blueprints & Automation Engine
 * Generates tailored tasks, day-of-event schedule slots, and proactive reminders
 * for Wedding, Corporate, Birthday, and Cultural events.
 */

export const EVENT_BLUEPRINTS = {
  Wedding: {
    tasks: [
      { title: 'Finalize venue contract & floor plan', category: 'Venue', assignee: 'Lead Planner', offsetDays: -30, priority: 'High' },
      { title: 'Confirm catering menu & tasting session', category: 'Catering', assignee: 'Catering Lead', offsetDays: -21, priority: 'High' },
      { title: 'Send digital & physical guest invitations', category: 'Guests', assignee: 'Guest Coordinator', offsetDays: -21, priority: 'High' },
      { title: 'Lock floral & stage decoration theme', category: 'Decoration', assignee: 'Design Lead', offsetDays: -14, priority: 'Medium' },
      { title: 'Brief photography & videography shot list', category: 'Photography', assignee: 'Media Coordinator', offsetDays: -7, priority: 'Medium' },
      { title: 'Confirm final RSVP headcount with caterer', category: 'Catering', assignee: 'Guest Coordinator', offsetDays: -3, priority: 'High' },
      { title: 'Conduct soundcheck & rehearsal walk-through', category: 'Logistics', assignee: 'Lead Planner', offsetDays: -1, priority: 'High' }
    ],
    schedule: [
      { title: 'Vendor Setup & Floral Styling', start_time: '08:00', end_time: '11:00', location_area: 'Main Ballroom', owner: 'Design Lead', notes: 'Verify stage backdrop and aisle florals.' },
      { title: 'Guest Arrival & Welcome Drinks', start_time: '15:30', end_time: '16:30', location_area: 'Garden Courtyard', owner: 'Guest Coordinator', notes: 'Ushers stationed at entry desk.' },
      { title: 'Wedding Ceremony & Vows', start_time: '16:30', end_time: '17:45', location_area: 'Ceremony Pavilion', owner: 'Lead Planner', notes: 'Cue live acoustic processional.' },
      { title: 'Portrait Photography & Cocktail Hour', start_time: '17:45', end_time: '19:00', location_area: 'Terrace Lounge', owner: 'Media Coordinator', notes: 'Family group shots followed by couple portraits.' },
      { title: 'Reception Dinner & Toasts', start_time: '19:00', end_time: '21:00', location_area: 'Main Ballroom', owner: 'Catering Lead', notes: 'Serve plated courses by table number.' },
      { title: 'First Dance & Live Entertainment', start_time: '21:00', end_time: '23:00', location_area: 'Dance Floor', owner: 'Entertainment Lead', notes: 'Spotlight cue and cake cutting at 21:30.' }
    ]
  },
  Corporate: {
    tasks: [
      { title: 'Reserve conference hall & breakout rooms', category: 'Venue', assignee: 'Operations Manager', offsetDays: -25, priority: 'High' },
      { title: 'Confirm keynote speakers & AV slide deck specs', category: 'Audio/Visual', assignee: 'AV Producer', offsetDays: -14, priority: 'High' },
      { title: 'Publish attendee registration & agenda', category: 'Guests', assignee: 'Comms Lead', offsetDays: -14, priority: 'Medium' },
      { title: 'Order branded stage signage & attendee badges', category: 'Decoration', assignee: 'Design Lead', offsetDays: -10, priority: 'Medium' },
      { title: 'Confirm corporate lunch & coffee break catering', category: 'Catering', assignee: 'Hospitality Lead', offsetDays: -5, priority: 'High' },
      { title: 'Test livestream, mics, and projection backup', category: 'Audio/Visual', assignee: 'AV Producer', offsetDays: -1, priority: 'High' }
    ],
    schedule: [
      { title: 'AV Tech Check & Registration Desk Setup', start_time: '07:30', end_time: '08:30', location_area: 'Lobby & Main Auditorium', owner: 'AV Producer', notes: 'Test wireless lapel mics and badge printers.' },
      { title: 'Attendee Check-in & Networking Breakfast', start_time: '08:30', end_time: '09:30', location_area: 'Atrium Foyer', owner: 'Hospitality Lead', notes: 'Coffee, pastries, and badge pickup.' },
      { title: 'Opening Keynote Address', start_time: '09:30', end_time: '11:00', location_area: 'Main Auditorium', owner: 'Operations Manager', notes: 'Executive welcome + Q&A.' },
      { title: 'Panel Discussion & Breakout Workshops', start_time: '11:15', end_time: '13:00', location_area: 'Breakout Suites A & B', owner: 'Comms Lead', notes: 'Rotate moderators across tracks.' },
      { title: 'Networking Luncheon', start_time: '13:00', end_time: '14:15', location_area: 'Dining Hall', owner: 'Hospitality Lead', notes: 'Label vegan and gluten-free buffet stations.' },
      { title: 'Closing Remarks & Awards Presentation', start_time: '16:00', end_time: '17:30', location_area: 'Main Auditorium', owner: 'Operations Manager', notes: 'Photographer positioned front-center.' }
    ]
  },
  Birthday: {
    tasks: [
      { title: 'Book party venue & theme backdrop', category: 'Venue', assignee: 'Host', offsetDays: -20, priority: 'High' },
      { title: 'Send digital invites & track RSVP count', category: 'Guests', assignee: 'Host', offsetDays: -14, priority: 'Medium' },
      { title: 'Order custom birthday cake & dessert bar', category: 'Catering', assignee: 'Food Coordinator', offsetDays: -7, priority: 'High' },
      { title: 'Confirm DJ/playlist & party games props', category: 'Entertainment', assignee: 'Activity Lead', offsetDays: -5, priority: 'Medium' },
      { title: 'Pick up party favors & balloon arches', category: 'Decoration', assignee: 'Design Lead', offsetDays: -1, priority: 'Low' }
    ],
    schedule: [
      { title: 'Balloon Arch, Lighting & Table Decor Setup', start_time: '14:00', end_time: '16:00', location_area: 'Party Lounge', owner: 'Design Lead', notes: 'Set photo booth corner and gift table.' },
      { title: 'Guest Welcome & Mocktail Bar', start_time: '17:00', end_time: '18:00', location_area: 'Lounge Entry', owner: 'Host', notes: 'Play upbeat welcome playlist.' },
      { title: 'Interactive Games & Entertainment', start_time: '18:00', end_time: '19:15', location_area: 'Activity Zone', owner: 'Activity Lead', notes: 'Trivia, music chairs, and group photos.' },
      { title: 'Dinner Buffet Service', start_time: '19:15', end_time: '20:30', location_area: 'Dining Area', owner: 'Food Coordinator', notes: 'Check kids & allergy-friendly dishes.' },
      { title: 'Cake Cutting, Toast & Dance Floor', start_time: '20:30', end_time: '22:30', location_area: 'Center Stage', owner: 'Host', notes: 'Dim lights for sparkler candle entrance.' }
    ]
  },
  Cultural: {
    tasks: [
      { title: 'Secure auditorium / cultural stage & permits', category: 'Venue', assignee: 'Program Director', offsetDays: -30, priority: 'High' },
      { title: 'Finalize performer lineup & stage cues', category: 'Entertainment', assignee: 'Stage Manager', offsetDays: -15, priority: 'High' },
      { title: 'Coordinate traditional lighting & stage decor', category: 'Decoration', assignee: 'Art Director', offsetDays: -10, priority: 'Medium' },
      { title: 'Arrange traditional feast / refreshment stalls', category: 'Catering', assignee: 'Hospitality Lead', offsetDays: -7, priority: 'Medium' },
      { title: 'Hold full dress & technical sound rehearsal', category: 'Audio/Visual', assignee: 'Stage Manager', offsetDays: -1, priority: 'High' }
    ],
    schedule: [
      { title: 'Stage Lighting & Sound Check', start_time: '13:00', end_time: '15:30', location_area: 'Main Stage', owner: 'Stage Manager', notes: 'Verify mic channels for live instruments.' },
      { title: 'Green Room & Performer Check-in', start_time: '15:30', end_time: '16:30', location_area: 'Backstage Wing', owner: 'Program Director', notes: 'Distribute performance order cards.' },
      { title: 'Doors Open & Cultural Exhibition', start_time: '16:30', end_time: '17:30', location_area: 'Gallery Foyer', owner: 'Art Director', notes: 'Guest reception with traditional refreshments.' },
      { title: 'Inaugural Lamp Lighting & Opening Act', start_time: '17:30', end_time: '18:15', location_area: 'Main Stage', owner: 'Program Director', notes: 'MC welcome speech and classical ensemble.' },
      { title: 'Main Cultural Performances', start_time: '18:15', end_time: '20:30', location_area: 'Main Stage', owner: 'Stage Manager', notes: 'Follow backstage transition cues.' },
      { title: 'Community Feast & Closing Vote of Thanks', start_time: '20:30', end_time: '22:00', location_area: 'Banquet Courtyard', owner: 'Hospitality Lead', notes: 'Open all serving counters simultaneously.' }
    ]
  }
};

/**
 * Shift an ISO date string (YYYY-MM-DD) by offsetDays.
 */
export function shiftDate(isoDate, offsetDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Compute reminder date (1 day before task due date, or due date if already close)
 */
export function computeReminderDate(dueDate) {
  return shiftDate(dueDate, -1);
}

/**
 * Generate automated tasks, schedule items, and reminders for an event.
 * Avoids duplicating tasks/schedule items that already have identical titles for the event.
 */
export function generateEventAutomation(db, event, referenceToday = new Date().toISOString().slice(0, 10)) {
  const blueprint = EVENT_BLUEPRINTS[event.event_type] || EVENT_BLUEPRINTS.Corporate;

  const existingTaskTitles = new Set(
    db.prepare('SELECT title FROM tasks WHERE event_id = ?').all(event.id).map((r) => r.title)
  );
  const existingScheduleTitles = new Set(
    db.prepare('SELECT title FROM schedule_items WHERE event_id = ?').all(event.id).map((r) => r.title)
  );

  const insertTask = db.prepare(`
    INSERT INTO tasks (event_id, title, category, assignee, due_date, priority, status, auto_generated)
    VALUES (?, ?, ?, ?, ?, ?, 'Pending', 1)
  `);

  const insertReminder = db.prepare(`
    INSERT INTO reminders (event_id, task_id, title, remind_at, severity, dismissed)
    VALUES (?, ?, ?, ?, ?, 0)
  `);

  const insertSchedule = db.prepare(`
    INSERT INTO schedule_items (event_id, title, start_time, end_time, location_area, owner, notes, auto_generated)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);

  let tasksCreated = 0;
  let scheduleCreated = 0;
  let remindersCreated = 0;

  for (const tpl of blueprint.tasks) {
    if (existingTaskTitles.has(tpl.title)) continue;
    let dueDate = shiftDate(event.event_date, tpl.offsetDays);
    // If calculated due date is in the past relative to referenceToday, clamp to referenceToday (or event_date if earlier)
    if (dueDate < referenceToday) {
      dueDate = event.event_date >= referenceToday ? referenceToday : event.event_date;
    }

    const res = insertTask.run(
      event.id,
      tpl.title,
      tpl.category,
      tpl.assignee,
      dueDate,
      tpl.priority
    );
    tasksCreated += 1;

    if (tpl.priority === 'High' || dueDate <= shiftDate(referenceToday, 7)) {
      const remindAt = computeReminderDate(dueDate);
      const severity = dueDate <= shiftDate(referenceToday, 2) ? 'Urgent' : 'Upcoming';
      insertReminder.run(
        event.id,
        Number(res.lastInsertRowid),
        `[${event.title}] ${tpl.title} (Due ${dueDate})`,
        remindAt < referenceToday ? referenceToday : remindAt,
        severity
      );
      remindersCreated += 1;
    }
  }

  for (const slot of blueprint.schedule) {
    if (existingScheduleTitles.has(slot.title)) continue;
    insertSchedule.run(
      event.id,
      slot.title,
      slot.start_time,
      slot.end_time,
      slot.location_area,
      slot.owner,
      slot.notes
    );
    scheduleCreated += 1;
  }

  return { tasksCreated, scheduleCreated, remindersCreated };
}

/**
 * Scan active tasks and compute real-time reminder alerts (overdue or due within 3 days)
 * alongside persisted reminders.
 */
export function getActiveReminders(db, referenceToday = new Date().toISOString().slice(0, 10)) {
  const persisted = db.prepare(`
    SELECT r.*, e.title AS event_title, e.event_type, e.event_date, t.status AS task_status
    FROM reminders r
    JOIN events e ON e.id = r.event_id
    LEFT JOIN tasks t ON t.id = r.task_id
    WHERE r.dismissed = 0
      AND (t.status IS NULL OR t.status != 'Completed')
    ORDER BY r.remind_at ASC, r.id DESC
  `).all();

  const dueSoonCutoff = shiftDate(referenceToday, 3);
  const dynamicTasks = db.prepare(`
    SELECT t.*, e.title AS event_title, e.event_type, e.event_date
    FROM tasks t
    JOIN events e ON e.id = t.event_id
    WHERE t.status != 'Completed'
      AND t.due_date <= ?
      AND NOT EXISTS (
        SELECT 1 FROM reminders r WHERE r.task_id = t.id
      )
    ORDER BY t.due_date ASC
  `).all(dueSoonCutoff);

  const dynamicReminders = dynamicTasks.map((t) => ({
    id: `auto-task-${t.id}`,
    event_id: t.event_id,
    task_id: t.id,
    title: `[${t.event_title}] ${t.title} (${t.due_date < referenceToday ? 'Overdue' : 'Due ' + t.due_date})`,
    remind_at: t.due_date,
    severity: t.due_date < referenceToday ? 'Urgent' : 'Upcoming',
    dismissed: 0,
    event_title: t.event_title,
    event_type: t.event_type,
    event_date: t.event_date,
    task_status: t.status,
    dynamic: true
  }));

  return [...persisted, ...dynamicReminders];
}
