import { findAllModules } from '../repositories/deadlineRepository.js';

const TYPES = ['Quiz', 'Lab', 'Assignment', 'Project'];
const COMPLEXITIES = ['Low', 'Medium', 'High'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// True only for a real calendar date, e.g. rejects 2026-02-30 and 2026-13-01.
function isRealDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// Checks a new deadline sent by the lecturer form.
// Returns { errors } when something is wrong, or { value } with clean data.
export function validateNewDeadline(body) {
  const errors = [];
  const add = (field, message) => errors.push({ field, message });

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: [{ field: 'body', message: 'Send the deadline as a JSON object' }] };
  }

  const moduleId = typeof body.moduleId === 'string' ? body.moduleId.trim().toUpperCase() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const time = body.time === undefined ? '23:59' : body.time;

  const moduleIds = findAllModules().map((m) => m.id);
  if (!moduleIds.includes(moduleId)) add('moduleId', `Must be one of: ${moduleIds.join(', ')}`);
  if (title.length < 3 || title.length > 120) add('title', 'Must be 3 to 120 characters');
  if (!TYPES.includes(body.type)) add('type', `Must be one of: ${TYPES.join(', ')}`);
  if (!COMPLEXITIES.includes(body.complexity)) add('complexity', `Must be one of: ${COMPLEXITIES.join(', ')}`);
  if (typeof body.date !== 'string' || !isRealDate(body.date)) add('date', 'Must be a real date in YYYY-MM-DD format');
  if (typeof time !== 'string' || !TIME_PATTERN.test(time)) add('time', 'Must be a time in HH:mm format');

  let description = '';
  if (typeof body.description === 'string') {
    description = body.description.trim();
  } else if (body.description !== undefined) {
    add('description', 'Must be a string');
  }
  if (description.length > 500) add('description', 'Must be 500 characters or fewer');

  if (errors.length > 0) return { errors };

  return {
    value: {
      moduleId,
      title,
      type: body.type,
      complexity: body.complexity,
      date: body.date,
      time,
      description
    }
  };
}
