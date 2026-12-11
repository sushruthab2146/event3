export const EVENT_TYPES = ['Wedding', 'Corporate', 'Birthday', 'Cultural'];
export const EVENT_STATUSES = ['Planning', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'];
export const TASK_PRIORITIES = ['High', 'Medium', 'Low'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed'];
export const VENDOR_CATEGORIES = ['Catering', 'Decoration', 'Photography', 'Entertainment', 'Audio/Visual'];
export const RSVP_STATUSES = ['Confirmed', 'Pending', 'Declined'];
export const BOOKING_STATUSES = ['Confirmed', 'Pending', 'Cancelled'];

export function isIsoDate(val) {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function isTimeString(val) {
  return typeof val === 'string' && /^\d{2}:\d{2}$/.test(val);
}

export function validateEventInput(body, isPatch = false) {
  const errors = [];
  if (!isPatch || body.title !== undefined) {
    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('Event title is required.');
    }
  }
  if (!isPatch || body.event_type !== undefined) {
    if (!EVENT_TYPES.includes(body.event_type)) {
      errors.push(`event_type must be one of: ${EVENT_TYPES.join(', ')}.`);
    }
  }
  if (!isPatch || body.event_date !== undefined) {
    if (!isIsoDate(body.event_date)) {
      errors.push('event_date must be in YYYY-MM-DD format.');
    }
  }
  if (body.status !== undefined && !EVENT_STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${EVENT_STATUSES.join(', ')}.`);
  }
  if (body.budget !== undefined && (Number.isNaN(Number(body.budget)) || Number(body.budget) < 0)) {
    errors.push('budget must be a non-negative number.');
  }
  if (body.expected_guests !== undefined && (!Number.isInteger(Number(body.expected_guests)) || Number(body.expected_guests) < 1)) {
    errors.push('expected_guests must be a positive integer.');
  }
  return errors;
}

export function validateTaskInput(body, isPatch = false) {
  const errors = [];
  if (!isPatch || body.title !== undefined) {
    if (!body.title || typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('Task title is required.');
    }
  }
  if (!isPatch || body.due_date !== undefined) {
    if (!isIsoDate(body.due_date)) {
      errors.push('due_date must be in YYYY-MM-DD format.');
    }
  }
  if (body.priority !== undefined && !TASK_PRIORITIES.includes(body.priority)) {
    errors.push(`priority must be one of: ${TASK_PRIORITIES.join(', ')}.`);
  }
  if (body.status !== undefined && !TASK_STATUSES.includes(body.status)) {
    errors.push(`status must be one of: ${TASK_STATUSES.join(', ')}.`);
  }
  return errors;
}

export function validateGuestInput(body, isPatch = false) {
  const errors = [];
  if (!isPatch || body.name !== undefined) {
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.push('Guest name is required.');
    }
  }
  if (body.rsvp_status !== undefined && !RSVP_STATUSES.includes(body.rsvp_status)) {
    errors.push(`rsvp_status must be one of: ${RSVP_STATUSES.join(', ')}.`);
  }
  if (body.party_size !== undefined && (!Number.isInteger(Number(body.party_size)) || Number(body.party_size) < 1)) {
    errors.push('party_size must be a positive integer.');
  }
  return errors;
}
