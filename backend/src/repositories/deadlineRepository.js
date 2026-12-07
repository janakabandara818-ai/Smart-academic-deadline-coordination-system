import { randomUUID } from 'node:crypto';
import { modules, deadlines as sampleDeadlines } from '../fixtures/sampleData.js';

// Sprint 2: deadlines are kept in memory (sandbox data).
// They stay while the server runs and reset when it restarts.
// Sprint 3: replace this file with Firestore; the controller stays the same.
const deadlines = [...sampleDeadlines];

export function findAllDeadlines() {
  return deadlines;
}

export function findAllModules() {
  return modules;
}

export function saveDeadline(input) {
  const deadline = {
    id: `d-${randomUUID()}`,
    ...input,
    source: 'SADCS sandbox'
  };
  deadlines.push(deadline);
  return deadline;
}
