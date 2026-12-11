const state = {
  view: 'dashboard', // 'dashboard' | 'events' | 'event-detail' | 'marketplace' | 'reminders'
  selectedEventId: null,
  eventTab: 'overview', // 'overview' | 'tasks' | 'schedule' | 'bookings' | 'guests'
  eventFilterType: 'All',
  eventSearch: '',
  marketTab: 'venues', // 'venues' | 'vendors'
  marketDate: '',
  marketSearch: '',
  vendorCategory: 'All',
  dashboard: null,
  events: [],
  currentEvent: null,
  venues: [],
  vendors: [],
  reminders: []
};

const mainEl = document.getElementById('main-content');
const pageTitleEl = document.getElementById('page-title');
const pageSubtitleEl = document.getElementById('page-subtitle');
const navReminderCountEl = document.getElementById('nav-reminder-count');

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCurrency(val) {
  return '$' + Number(val || 0).toLocaleString('en-US');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

function setActiveNav(view) {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    const target = btn.dataset.view;
    const isMatch = target === view || (view === 'event-detail' && target === 'events');
    btn.classList.toggle('active', isMatch);
  });
}

async function refreshReminderBadge() {
  try {
    const data = await api('/api/reminders');
    state.reminders = data.reminders;
    navReminderCountEl.textContent = String(state.reminders.length);
  } catch {
    // ignore background badge refresh failure
  }
}

async function navigate(view, eventId = null) {
  state.view = view;
  if (eventId !== null) state.selectedEventId = eventId;
  setActiveNav(view);
  document.getElementById('sidebar').classList.remove('open');

  await refreshReminderBadge();

  if (view === 'dashboard') {
    pageTitleEl.textContent = 'Dashboard';
    pageSubtitleEl.textContent = 'Live overview of events, task progress, reminders, and budget commitments';
    state.dashboard = await api('/api/dashboard');
    renderDashboard();
  } else if (view === 'events') {
    pageTitleEl.textContent = 'Events & Planner';
    pageSubtitleEl.textContent = 'Organize Weddings, Corporate Events, Birthdays, and Cultural Programs';
    const params = new URLSearchParams();
    if (state.eventFilterType !== 'All') params.set('type', state.eventFilterType);
    if (state.eventSearch) params.set('search', state.eventSearch);
    const data = await api(`/api/events?${params.toString()}`);
    state.events = data.events;
    renderEventsList();
  } else if (view === 'event-detail') {
    state.currentEvent = await api(`/api/events/${state.selectedEventId}`);
    pageTitleEl.textContent = state.currentEvent.event.title;
    pageSubtitleEl.textContent = `${state.currentEvent.event.event_type} • ${state.currentEvent.event.event_date} (${state.currentEvent.event.start_time}–${state.currentEvent.event.end_time})`;
    renderEventDetail();
  } else if (view === 'marketplace') {
    pageTitleEl.textContent = 'Venues & Vendors';
    pageSubtitleEl.textContent = 'Browse, check availability by date, and book venues and service vendors';
    await loadMarketplaceData();
    renderMarketplace();
  } else if (view === 'reminders') {
    pageTitleEl.textContent = 'Reminders & Automation';
    pageSubtitleEl.textContent = 'Proactive alerts for upcoming tasks, overdue deadlines, and event blueprints';
    const data = await api('/api/reminders');
    state.reminders = data.reminders;
    renderRemindersView();
  }
}

async function loadMarketplaceData() {
  const vParams = new URLSearchParams();
  if (state.marketSearch) vParams.set('search', state.marketSearch);
  if (state.marketDate) vParams.set('date', state.marketDate);
  const venParams = new URLSearchParams(vParams);
  if (state.vendorCategory !== 'All') venParams.set('category', state.vendorCategory);

  const [venuesRes, vendorsRes, eventsRes] = await Promise.all([
    api(`/api/venues?${vParams.toString()}`),
    api(`/api/vendors?${venParams.toString()}`),
    api('/api/events')
  ]);
  state.venues = venuesRes.venues;
  state.vendors = vendorsRes.vendors;
  state.events = eventsRes.events;
}

/* ==================== RENDERERS ==================== */

function renderDashboard() {
  const { stats, events, reminders } = state.dashboard;

  mainEl.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Active Events</div>
        <div class="kpi-value">${stats.activeEvents}</div>
        <div class="kpi-sub">${stats.totalEvents} total events planned</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pending Tasks</div>
        <div class="kpi-value">${stats.pendingTasks}</div>
        <div class="kpi-sub">${stats.urgentReminders} urgent reminder(s)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Confirmed Guests</div>
        <div class="kpi-value">${stats.totalConfirmedGuests}</div>
        <div class="kpi-sub">Across all active guest lists</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Committed Spend</div>
        <div class="kpi-value">${formatCurrency(stats.committedSpend)}</div>
        <div class="kpi-sub">of ${formatCurrency(stats.totalBudget)} total budget</div>
      </div>
    </div>

    <div class="split-layout">
      <section class="panel">
        <div class="panel-header">
          <h2>Upcoming Events</h2>
          <button class="btn btn-outline btn-sm" id="dash-view-all-events">View All</button>
        </div>
        <div class="cards-grid">
          ${events.length === 0 ? '<div class="empty-state">No events yet. Click "+ New Event" to get started.</div>' : events.map(renderEventCardHtml).join('')}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2>Automated Reminders</h2>
          <button class="btn btn-outline btn-sm" id="dash-view-reminders">Manage</button>
        </div>
        <div class="list-stack">
          ${
            reminders.length === 0
              ? '<div class="empty-state">All caught up! No urgent reminders.</div>'
              : reminders.slice(0, 6).map((r) => `
                <div class="list-row">
                  <div class="list-row-main">
                    <div class="list-row-title">${escapeHtml(r.title)}</div>
                    <div class="list-row-sub">
                      <span class="badge badge-${escapeHtml(r.severity)}">${escapeHtml(r.severity)}</span>
                      Remind: ${escapeHtml(r.remind_at)}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    ${r.task_id ? `<button class="btn btn-success btn-sm" data-complete-rem="${escapeHtml(r.id)}">Done</button>` : ''}
                    <button class="btn btn-ghost btn-sm" data-dismiss-rem="${escapeHtml(r.id)}">Dismiss</button>
                  </div>
                </div>
              `).join('')
          }
        </div>
      </section>
    </div>
  `;

  document.getElementById('dash-view-all-events')?.addEventListener('click', () => navigate('events'));
  document.getElementById('dash-view-reminders')?.addEventListener('click', () => navigate('reminders'));
  bindEventCardClicks();
  bindReminderButtons(() => navigate('dashboard'));
}

function renderEventCardHtml(ev) {
  const pct = ev.taskStats.total ? Math.round((ev.taskStats.completed / ev.taskStats.total) * 100) : 0;
  return `
    <article class="event-card" data-open-event="${ev.id}">
      <div class="card-top">
        <span class="badge badge-${escapeHtml(ev.event_type)}">${escapeHtml(ev.event_type)}</span>
        <span class="badge badge-${escapeHtml(ev.status)}">${escapeHtml(ev.status)}</span>
      </div>
      <h3 class="event-title">${escapeHtml(ev.title)}</h3>
      <div class="event-meta">
        <span>📅 ${escapeHtml(ev.event_date)}</span>
        <span>👥 ${ev.guestStats.confirmed}/${ev.expected_guests} guests</span>
        <span>💰 ${formatCurrency(ev.committedSpend)} / ${formatCurrency(ev.budget)}</span>
      </div>
      <div class="list-row-sub">
        ${ev.bookedVenue ? `🏛️ Venue: <strong>${escapeHtml(ev.bookedVenue.venue_name)}</strong>` : '🏛️ Venue: <em>Not booked yet</em>'}
      </div>
      <div class="progress-wrap">
        <div class="progress-labels">
          <span>Task Readiness</span>
          <span>${ev.taskStats.completed}/${ev.taskStats.total} (${pct}%)</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>
    </article>
  `;
}

function renderEventsList() {
  const types = ['All', 'Wedding', 'Corporate', 'Birthday', 'Cultural'];
  mainEl.innerHTML = `
    <div class="toolbar">
      <div class="filter-pills">
        ${types.map((t) => `<button class="pill-btn ${state.eventFilterType === t ? 'active' : ''}" data-filter-type="${t}">${t}</button>`).join('')}
      </div>
      <input class="search-input" id="event-search-input" type="search" placeholder="Search events or organizer..." value="${escapeHtml(state.eventSearch)}" />
    </div>
    <div class="cards-grid">
      ${state.events.length === 0 ? '<div class="empty-state">No matching events found.</div>' : state.events.map(renderEventCardHtml).join('')}
    </div>
  `;

  document.querySelectorAll('[data-filter-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.eventFilterType = btn.dataset.filterType;
      navigate('events');
    });
  });

  const searchInput = document.getElementById('event-search-input');
  searchInput.addEventListener('input', (e) => {
    state.eventSearch = e.target.value;
    navigate('events');
  });

  bindEventCardClicks();
}

function renderEventDetail() {
  const { event, tasks, schedule, bookings, guests, cateringBreakdown } = state.currentEvent;
  const pct = event.taskStats.total ? Math.round((event.taskStats.completed / event.taskStats.total) * 100) : 0;

  mainEl.innerHTML = `
    <div class="toolbar">
      <button class="btn btn-outline btn-sm" id="back-to-events">&larr; All Events</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" id="auto-schedule-btn">⚡ Auto-Generate Missing Tasks &amp; Schedule</button>
        <button class="btn btn-danger btn-sm" id="delete-event-btn">Delete Event</button>
      </div>
    </div>

    <div class="tabs">
      ${[
        ['overview', 'Overview & Budget'],
        ['tasks', `Tasks (${tasks.length})`],
        ['schedule', `Day-of Schedule (${schedule.length})`],
        ['bookings', `Venues & Vendors (${bookings.length})`],
        ['guests', `Guests & Catering (${guests.length})`]
      ].map(([id, label]) => `<button class="tab-btn ${state.eventTab === id ? 'active' : ''}" data-ev-tab="${id}">${label}</button>`).join('')}
    </div>

    <div id="event-tab-body"></div>
  `;

  document.getElementById('back-to-events').addEventListener('click', () => navigate('events'));
  document.getElementById('auto-schedule-btn').addEventListener('click', async () => {
    try {
      const res = await api(`/api/events/${event.id}/auto-schedule`, { method: 'POST' });
      const { tasksCreated, scheduleCreated, remindersCreated } = res.automation;
      showToast(`Automation complete: +${tasksCreated} tasks, +${scheduleCreated} schedule slots, +${remindersCreated} reminders.`, 'success');
      await navigate('event-detail', event.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('delete-event-btn').addEventListener('click', async () => {
    if (!confirm(`Delete "${event.title}" and all its tasks, bookings, and guests?`)) return;
    try {
      await api(`/api/events/${event.id}`, { method: 'DELETE' });
      showToast('Event deleted.', 'success');
      await navigate('events');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('[data-ev-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.eventTab = btn.dataset.evTab;
      renderEventDetail();
    });
  });

  const tabBody = document.getElementById('event-tab-body');
  if (state.eventTab === 'overview') renderEventOverviewTab(tabBody, event, pct);
  else if (state.eventTab === 'tasks') renderEventTasksTab(tabBody, event, tasks);
  else if (state.eventTab === 'schedule') renderEventScheduleTab(tabBody, event, schedule);
  else if (state.eventTab === 'bookings') renderEventBookingsTab(tabBody, event, bookings);
  else if (state.eventTab === 'guests') renderEventGuestsTab(tabBody, event, guests, cateringBreakdown);
}

function renderEventOverviewTab(container, event, pct) {
  const budgetPct = event.budget > 0 ? Math.min(100, Math.round((event.committedSpend / event.budget) * 100)) : 0;
  container.innerHTML = `
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Event Category</div>
        <div class="kpi-value" style="font-size:1.3rem"><span class="badge badge-${escapeHtml(event.event_type)}">${escapeHtml(event.event_type)}</span></div>
        <div class="kpi-sub">Organizer: ${escapeHtml(event.organizer)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Task Readiness</div>
        <div class="kpi-value">${pct}%</div>
        <div class="kpi-sub">${event.taskStats.completed} of ${event.taskStats.total} tasks completed</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Committed Budget</div>
        <div class="kpi-value">${formatCurrency(event.committedSpend)}</div>
        <div class="kpi-sub">${budgetPct}% of ${formatCurrency(event.budget)} budget</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Confirmed Guests</div>
        <div class="kpi-value">${event.guestStats.confirmed}</div>
        <div class="kpi-sub">${event.guestStats.pending} pending • ${event.expected_guests} target</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-header">
        <h3>Event Status &amp; Details</h3>
        <select id="update-event-status">
          ${['Planning', 'Confirmed', 'In Progress', 'Completed', 'Cancelled']
            .map((s) => `<option value="${s}" ${event.status === s ? 'selected' : ''}>${s}</option>`)
            .join('')}
        </select>
      </div>
      <p style="margin-top:0;color:var(--text-muted)">${escapeHtml(event.description || 'No additional description provided.')}</p>
      <div class="progress-wrap" style="margin-top:14px;">
        <div class="progress-labels">
          <span>Budget Allocation</span>
          <span>${formatCurrency(event.committedSpend)} / ${formatCurrency(event.budget)}</span>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${budgetPct}%;background:${budgetPct > 95 ? '#dc2626' : '#059669'}"></div></div>
      </div>
    </div>
  `;

  document.getElementById('update-event-status').addEventListener('change', async (e) => {
    try {
      await api(`/api/events/${event.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: e.target.value })
      });
      showToast(`Status updated to ${e.target.value}`, 'success');
      await navigate('event-detail', event.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function renderEventTasksTab(container, event, tasks) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h3>Automated &amp; Custom Tasks</h3>
      </div>
      <form class="inline-form" id="add-task-form">
        <input type="text" name="title" placeholder="Task description..." required />
        <input type="text" name="category" placeholder="Category (e.g. Catering)" value="Logistics" />
        <input type="text" name="assignee" placeholder="Assignee" value="Coordinator" />
        <input type="date" name="due_date" value="${escapeHtml(event.event_date)}" required />
        <select name="priority">
          <option value="High">High</option>
          <option value="Medium" selected>Medium</option>
          <option value="Low">Low</option>
        </select>
        <button type="submit" class="btn btn-primary btn-sm">+ Add Task</button>
      </form>

      <div class="list-stack">
        ${tasks.length === 0 ? '<div class="empty-state">No tasks yet. Add one or click Auto-Generate!</div>' : tasks.map((t) => `
          <div class="list-row">
            <div class="list-row-main">
              <div class="list-row-title" style="${t.status === 'Completed' ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">
                ${escapeHtml(t.title)}
              </div>
              <div class="list-row-sub">
                <span class="badge badge-${escapeHtml(t.priority)}">${escapeHtml(t.priority)}</span>
                ${escapeHtml(t.category)} • Assignee: <strong>${escapeHtml(t.assignee)}</strong> • Due: ${escapeHtml(t.due_date)}
                ${t.auto_generated ? '• <em>Auto-scheduled</em>' : ''}
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <select class="task-status-select" data-task-id="${t.id}">
                ${['Pending', 'In Progress', 'Completed'].map((s) => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <button class="btn btn-danger btn-sm" data-del-task="${t.id}">&times;</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('add-task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api(`/api/events/${event.id}/tasks`, {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries()))
      });
      showToast('Task added.', 'success');
      await navigate('event-detail', event.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.task-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api(`/api/tasks/${sel.dataset.taskId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value })
        });
        showToast('Task updated.', 'success');
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-del-task]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/tasks/${btn.dataset.delTask}`, { method: 'DELETE' });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderEventScheduleTab(container, event, schedule) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h3>Day-of-Event Run-of-Show (${escapeHtml(event.event_date)})</h3>
      </div>
      <form class="inline-form" id="add-schedule-form">
        <input type="text" name="title" placeholder="Activity title..." required />
        <input type="time" name="start_time" value="12:00" required />
        <input type="time" name="end_time" value="13:00" required />
        <input type="text" name="location_area" placeholder="Area / Room" value="Main Hall" />
        <input type="text" name="owner" placeholder="Owner" value="Lead Planner" />
        <input type="text" name="notes" placeholder="Cue / Notes" />
        <button type="submit" class="btn btn-primary btn-sm">+ Add Slot</button>
      </form>

      <div class="list-stack">
        ${schedule.length === 0 ? '<div class="empty-state">No schedule slots yet.</div>' : schedule.map((s) => `
          <div class="timeline-row">
            <div class="time-slot">${escapeHtml(s.start_time)} – ${escapeHtml(s.end_time)}</div>
            <div>
              <div class="list-row-title">${escapeHtml(s.title)}</div>
              <div class="list-row-sub">
                📍 ${escapeHtml(s.location_area)} • Lead: <strong>${escapeHtml(s.owner)}</strong>
                ${s.notes ? ` — ${escapeHtml(s.notes)}` : ''}
              </div>
            </div>
            <button class="btn btn-danger btn-sm" data-del-sched="${s.id}">&times;</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('add-schedule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api(`/api/events/${event.id}/schedule`, {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries()))
      });
      showToast('Schedule slot added.', 'success');
      await navigate('event-detail', event.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('[data-del-sched]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/schedule/${btn.dataset.delSched}`, { method: 'DELETE' });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

async function renderEventBookingsTab(container, event, bookings) {
  const [venuesRes, vendorsRes] = await Promise.all([
    api(`/api/venues?date=${encodeURIComponent(event.event_date)}`),
    api(`/api/vendors?date=${encodeURIComponent(event.event_date)}`)
  ]);

  container.innerHTML = `
    <div class="split-layout">
      <section class="panel">
        <div class="panel-header">
          <h3>Current Bookings for ${escapeHtml(event.event_date)}</h3>
        </div>
        <div class="list-stack">
          ${bookings.length === 0 ? '<div class="empty-state">No venues or vendors booked yet.</div>' : bookings.map((b) => `
            <div class="list-row">
              <div class="list-row-main">
                <div class="list-row-title">
                  ${b.resource_type === 'venue' ? '🏛️' : '🤝'} ${escapeHtml(b.resource_name)}
                  <span class="badge badge-${escapeHtml(b.status)}">${escapeHtml(b.status)}</span>
                </div>
                <div class="list-row-sub">
                  ${escapeHtml(b.resource_meta || '')} • Cost: <strong>${formatCurrency(b.agreed_cost)}</strong>
                  ${b.notes ? ` • ${escapeHtml(b.notes)}` : ''}
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <select class="booking-status-select" data-booking-id="${b.id}">
                  ${['Confirmed', 'Pending', 'Cancelled'].map((s) => `<option value="${s}" ${b.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select>
                <button class="btn btn-danger btn-sm" data-del-booking="${b.id}">&times;</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>Quick Book Available Venues &amp; Vendors</h3>
        </div>
        <h4 style="margin:0 0 8px;font-size:0.88rem;color:var(--text-muted)">Venues (Availability on ${escapeHtml(event.event_date)})</h4>
        <div class="list-stack" style="margin-bottom:16px;">
          ${venuesRes.venues.map((v) => `
            <div class="list-row">
              <div class="list-row-main">
                <div class="list-row-title">${escapeHtml(v.name)}</div>
                <div class="list-row-sub">Cap ${v.capacity} • ${formatCurrency(v.price_per_day)}/day • ${escapeHtml(v.city)}</div>
              </div>
              ${
                v.is_available
                  ? `<button class="btn btn-primary btn-sm" data-quick-book="venue" data-res-id="${v.id}" data-res-cost="${v.price_per_day}">Book</button>`
                  : `<span class="badge badge-Cancelled" title="Booked for ${escapeHtml(v.booked_for)}">Booked</span>`
              }
            </div>
          `).join('')}
        </div>

        <h4 style="margin:0 0 8px;font-size:0.88rem;color:var(--text-muted)">Vendors (Availability on ${escapeHtml(event.event_date)})</h4>
        <div class="list-stack">
          ${vendorsRes.vendors.map((v) => `
            <div class="list-row">
              <div class="list-row-main">
                <div class="list-row-title">${escapeHtml(v.name)}</div>
                <div class="list-row-sub">${escapeHtml(v.category)} • ${formatCurrency(v.price)}</div>
              </div>
              ${
                v.is_available
                  ? `<button class="btn btn-outline btn-sm" data-quick-book="vendor" data-res-id="${v.id}" data-res-cost="${v.price}">Book</button>`
                  : `<span class="badge badge-Cancelled" title="Booked for ${escapeHtml(v.booked_for)}">Booked</span>`
              }
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  document.querySelectorAll('[data-quick-book]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/events/${event.id}/bookings`, {
          method: 'POST',
          body: JSON.stringify({
            resource_type: btn.dataset.quickBook,
            resource_id: Number(btn.dataset.resId),
            agreed_cost: Number(btn.dataset.resCost),
            booking_date: event.event_date
          })
        });
        showToast('Booking confirmed!', 'success');
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.booking-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api(`/api/bookings/${sel.dataset.bookingId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: sel.value })
        });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-del-booking]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/bookings/${btn.dataset.delBooking}`, { method: 'DELETE' });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderEventGuestsTab(container, event, guests, cateringBreakdown) {
  container.innerHTML = `
    <div class="split-layout">
      <section class="panel">
        <div class="panel-header">
          <h3>Guest List &amp; RSVP Tracking</h3>
        </div>
        <form class="inline-form" id="add-guest-form">
          <input type="text" name="name" placeholder="Guest / Family name..." required />
          <input type="email" name="email" placeholder="Email" />
          <input type="number" name="party_size" min="1" value="1" title="Party size" />
          <select name="dietary_preference">
            <option value="Standard">Standard</option>
            <option value="Vegetarian">Vegetarian</option>
            <option value="Vegan">Vegan</option>
            <option value="Gluten-Free">Gluten-Free</option>
            <option value="Halal">Halal</option>
          </select>
          <input type="text" name="table_group" placeholder="Table / Group" value="General" />
          <select name="rsvp_status">
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Declined">Declined</option>
          </select>
          <button type="submit" class="btn btn-primary btn-sm">+ Add Guest</button>
        </form>

        <div style="overflow-x:auto;">
          <table>
            <thead>
              <tr>
                <th>Guest</th>
                <th>Party</th>
                <th>Dietary</th>
                <th>Group</th>
                <th>RSVP</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${guests.length === 0 ? '<tr><td colspan="6" class="empty-state">No guests added yet.</td></tr>' : guests.map((g) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(g.name)}</strong>
                    ${g.email ? `<div class="list-row-sub">${escapeHtml(g.email)}</div>` : ''}
                  </td>
                  <td>${g.party_size}</td>
                  <td>${escapeHtml(g.dietary_preference)}</td>
                  <td>${escapeHtml(g.table_group)}</td>
                  <td>
                    <select class="guest-rsvp-select" data-guest-id="${g.id}">
                      ${['Confirmed', 'Pending', 'Declined'].map((s) => `<option value="${s}" ${g.rsvp_status === s ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                  </td>
                  <td><button class="btn btn-danger btn-sm" data-del-guest="${g.id}">&times;</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3>Catering Meal Headcount</h3>
        </div>
        <p class="list-row-sub" style="margin-top:0;">Automatically calculated from <strong>Confirmed</strong> RSVPs (including plus-ones).</p>
        <div class="list-stack">
          ${cateringBreakdown.length === 0 ? '<div class="empty-state">No confirmed guests yet.</div>' : cateringBreakdown.map((c) => `
            <div class="list-row">
              <div class="list-row-title">${escapeHtml(c.dietary_preference)}</div>
              <span class="badge badge-Confirmed">${c.heads} portion(s)</span>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;

  document.getElementById('add-guest-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    payload.party_size = Number(payload.party_size || 1);
    try {
      await api(`/api/events/${event.id}/guests`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast('Guest added.', 'success');
      await navigate('event-detail', event.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.guest-rsvp-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api(`/api/guests/${sel.dataset.guestId}`, {
          method: 'PATCH',
          body: JSON.stringify({ rsvp_status: sel.value })
        });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-del-guest]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/guests/${btn.dataset.delGuest}`, { method: 'DELETE' });
        await navigate('event-detail', event.id);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function renderMarketplace() {
  const categories = ['All', 'Catering', 'Decoration', 'Photography', 'Entertainment', 'Audio/Visual'];
  mainEl.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${state.marketTab === 'venues' ? 'active' : ''}" data-mk-tab="venues">Venues (${state.venues.length})</button>
      <button class="tab-btn ${state.marketTab === 'vendors' ? 'active' : ''}" data-mk-tab="vendors">Vendors (${state.vendors.length})</button>
    </div>

    <div class="toolbar">
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
        <input class="search-input" id="mk-search" type="search" placeholder="Search name, city, amenity..." value="${escapeHtml(state.marketSearch)}" />
        <label style="font-size:0.84rem;color:var(--text-muted);display:flex;align-items:center;gap:6px;">
          Check date:
          <input type="date" id="mk-date" value="${escapeHtml(state.marketDate)}" />
        </label>
      </div>
      ${
        state.marketTab === 'vendors'
          ? `<div class="filter-pills">
              ${categories.map((c) => `<button class="pill-btn ${state.vendorCategory === c ? 'active' : ''}" data-vcat="${c}">${c}</button>`).join('')}
            </div>`
          : ''
      }
    </div>

    <div class="cards-grid">
      ${
        state.marketTab === 'venues'
          ? state.venues.map((v) => `
              <div class="panel" style="display:flex;flex-direction:column;gap:10px;">
                <div class="card-top">
                  <span class="badge badge-Corporate">${escapeHtml(v.style)}</span>
                  <span class="badge badge-Confirmed">★ ${v.rating}</span>
                </div>
                <h3 style="margin:0;">${escapeHtml(v.name)}</h3>
                <div class="event-meta">
                  <span>📍 ${escapeHtml(v.city)}</span>
                  <span>👥 Up to ${v.capacity}</span>
                  <span>💰 ${formatCurrency(v.price_per_day)}/day</span>
                </div>
                <div class="list-row-sub">${escapeHtml(v.amenities)}</div>
                <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:8px;">
                  ${
                    state.marketDate
                      ? v.is_available
                        ? '<span class="badge badge-Confirmed">Available</span>'
                        : `<span class="badge badge-Cancelled">Booked: ${escapeHtml(v.booked_for)}</span>`
                      : '<span></span>'
                  }
                  <button class="btn btn-primary btn-sm" data-open-book="venue" data-id="${v.id}" data-name="${escapeHtml(v.name)}" data-cost="${v.price_per_day}">Book Venue</button>
                </div>
              </div>
            `).join('')
          : state.vendors.map((v) => `
              <div class="panel" style="display:flex;flex-direction:column;gap:10px;">
                <div class="card-top">
                  <span class="badge badge-Cultural">${escapeHtml(v.category)}</span>
                  <span class="badge badge-Confirmed">★ ${v.rating}</span>
                </div>
                <h3 style="margin:0;">${escapeHtml(v.name)}</h3>
                <div class="event-meta">
                  <span>💰 ${formatCurrency(v.price)}</span>
                  <span>📞 ${escapeHtml(v.phone)}</span>
                </div>
                <div class="list-row-sub">${escapeHtml(v.description)}</div>
                <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;padding-top:8px;">
                  ${
                    state.marketDate
                      ? v.is_available
                        ? '<span class="badge badge-Confirmed">Available</span>'
                        : `<span class="badge badge-Cancelled">Booked: ${escapeHtml(v.booked_for)}</span>`
                      : '<span></span>'
                  }
                  <button class="btn btn-primary btn-sm" data-open-book="vendor" data-id="${v.id}" data-name="${escapeHtml(v.name)}" data-cost="${v.price}">Book Vendor</button>
                </div>
              </div>
            `).join('')
      }
    </div>
  `;

  document.querySelectorAll('[data-mk-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.marketTab = btn.dataset.mkTab;
      renderMarketplace();
    });
  });

  document.getElementById('mk-search').addEventListener('input', (e) => {
    state.marketSearch = e.target.value;
    navigate('marketplace');
  });

  document.getElementById('mk-date').addEventListener('change', (e) => {
    state.marketDate = e.target.value;
    navigate('marketplace');
  });

  document.querySelectorAll('[data-vcat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.vendorCategory = btn.dataset.vcat;
      navigate('marketplace');
    });
  });

  document.querySelectorAll('[data-open-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openBookModal(btn.dataset.openBook, Number(btn.dataset.id), btn.dataset.name, Number(btn.dataset.cost));
    });
  });
}

function renderRemindersView() {
  mainEl.innerHTML = `
    <div class="split-layout">
      <section class="panel">
        <div class="panel-header">
          <h2>Active Reminders (${state.reminders.length})</h2>
        </div>
        <div class="list-stack">
          ${
            state.reminders.length === 0
              ? '<div class="empty-state">No active reminders. Great job staying ahead of schedule!</div>'
              : state.reminders.map((r) => `
                <div class="list-row">
                  <div class="list-row-main">
                    <div class="list-row-title">${escapeHtml(r.title)}</div>
                    <div class="list-row-sub">
                      <span class="badge badge-${escapeHtml(r.severity)}">${escapeHtml(r.severity)}</span>
                      <span class="badge badge-${escapeHtml(r.event_type)}">${escapeHtml(r.event_type)}</span>
                      Trigger date: ${escapeHtml(r.remind_at)} • Event on ${escapeHtml(r.event_date)}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button class="btn btn-outline btn-sm" data-open-event="${r.event_id}">Open Event</button>
                    ${r.task_id ? `<button class="btn btn-success btn-sm" data-complete-rem="${escapeHtml(r.id)}">Mark Done</button>` : ''}
                    <button class="btn btn-ghost btn-sm" data-dismiss-rem="${escapeHtml(r.id)}">Dismiss</button>
                  </div>
                </div>
              `).join('')
          }
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2>Automated Blueprints</h2>
        </div>
        <p class="list-row-sub" style="margin-top:0;">When you create an event, EventFlow automatically populates tailored tasks, timeline blocks, and reminders:</p>
        <div class="list-stack">
          <div class="list-row"><div class="list-row-main"><div class="list-row-title">💍 Wedding Blueprint</div><div class="list-row-sub">7 milestone tasks (T-30d to T-1d) + 6 ceremony &amp; reception run-of-show slots.</div></div></div>
          <div class="list-row"><div class="list-row-main"><div class="list-row-title">🏢 Corporate Blueprint</div><div class="list-row-sub">6 AV, speaker, signage &amp; catering tasks + 6 conference schedule slots.</div></div></div>
          <div class="list-row"><div class="list-row-main"><div class="list-row-title">🎂 Birthday Blueprint</div><div class="list-row-sub">5 venue, invite, cake &amp; entertainment tasks + 5 celebration slots.</div></div></div>
          <div class="list-row"><div class="list-row-main"><div class="list-row-title">🎭 Cultural Program Blueprint</div><div class="list-row-sub">5 stage, performer cue, decor &amp; rehearsal tasks + 6 showcase slots.</div></div></div>
        </div>
      </section>
    </div>
  `;

  bindEventCardClicks();
  bindReminderButtons(() => navigate('reminders'));
}

/* ==================== EVENT BINDINGS & MODALS ==================== */

function bindEventCardClicks() {
  document.querySelectorAll('[data-open-event]').forEach((el) => {
    el.addEventListener('click', () => {
      state.eventTab = 'overview';
      navigate('event-detail', Number(el.dataset.openEvent));
    });
  });
}

function bindReminderButtons(onDone) {
  document.querySelectorAll('[data-complete-rem]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/reminders/${btn.dataset.completeRem}`, {
          method: 'PATCH',
          body: JSON.stringify({ completeTask: true, dismissed: true })
        });
        showToast('Task marked completed!', 'success');
        await onDone();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('[data-dismiss-rem]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api(`/api/reminders/${btn.dataset.dismissRem}`, {
          method: 'PATCH',
          body: JSON.stringify({ dismissed: true })
        });
        await onDone();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

const eventModal = document.getElementById('event-modal-backdrop');
const bookModal = document.getElementById('book-modal-backdrop');

function openCreateEventModal() {
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 14);
  document.getElementById('ev-date').value = defaultDate.toISOString().slice(0, 10);
  eventModal.classList.remove('hidden');
}

function openBookModal(resourceType, resourceId, name, cost) {
  if (!state.events.length) {
    showToast('Create an event first before booking.', 'error');
    return;
  }
  document.getElementById('bk-resource-type').value = resourceType;
  document.getElementById('bk-resource-id').value = String(resourceId);
  document.getElementById('bk-resource-preview').innerHTML = `Booking <strong>${escapeHtml(name)}</strong> (${escapeHtml(resourceType)})`;
  document.getElementById('bk-cost').value = String(cost);
  const selectEl = document.getElementById('bk-event-id');
  selectEl.innerHTML = state.events
    .map((ev) => `<option value="${ev.id}">${escapeHtml(ev.title)} (${escapeHtml(ev.event_date)})</option>`)
    .join('');
  bookModal.classList.remove('hidden');
}

document.getElementById('open-create-event-btn').addEventListener('click', openCreateEventModal);
document.getElementById('close-event-modal').addEventListener('click', () => eventModal.classList.add('hidden'));
document.getElementById('cancel-event-modal').addEventListener('click', () => eventModal.classList.add('hidden'));

document.getElementById('close-book-modal').addEventListener('click', () => bookModal.classList.add('hidden'));
document.getElementById('cancel-book-modal').addEventListener('click', () => bookModal.classList.add('hidden'));

document.getElementById('create-event-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = Object.fromEntries(fd.entries());
  payload.budget = Number(payload.budget || 0);
  payload.expected_guests = Number(payload.expected_guests || 50);
  payload.autoGenerate = document.getElementById('ev-auto').checked;

  try {
    const res = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    eventModal.classList.add('hidden');
    e.target.reset();
    showToast(
      `Created "${res.event.title}" with ${res.automation.tasksCreated} tasks & ${res.automation.scheduleCreated} schedule slots!`,
      'success'
    );
    state.eventTab = 'overview';
    await navigate('event-detail', res.event.id);
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('book-resource-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const eventId = Number(document.getElementById('bk-event-id').value);
  const ev = state.events.find((item) => item.id === eventId);
  const payload = {
    resource_type: document.getElementById('bk-resource-type').value,
    resource_id: Number(document.getElementById('bk-resource-id').value),
    agreed_cost: Number(document.getElementById('bk-cost').value),
    status: document.getElementById('bk-status').value,
    notes: document.getElementById('bk-notes').value,
    booking_date: ev ? ev.event_date : undefined
  };

  try {
    await api(`/api/events/${eventId}/bookings`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    bookModal.classList.add('hidden');
    document.getElementById('bk-notes').value = '';
    showToast('Resource booked successfully!', 'success');
    await navigate('marketplace');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => navigate(btn.dataset.view));
});

document.getElementById('mobile-menu-btn').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

navigate('dashboard').catch((err) => showToast(err.message, 'error'));
