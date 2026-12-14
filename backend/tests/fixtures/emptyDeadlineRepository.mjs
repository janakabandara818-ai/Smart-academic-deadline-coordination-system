import { modules } from '../../src/fixtures/sampleData.js';

export function findAllDeadlines() {
  return [];
}

export function findAllModules() {
  return modules;
}

export function saveDeadline(input) {
  return { id: 'test', ...input };
}
