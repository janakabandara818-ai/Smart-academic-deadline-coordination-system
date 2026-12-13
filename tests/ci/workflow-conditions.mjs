import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const source = await Bun.file(new URL('../../.github/workflows/ci.yml', import.meta.url)).text();
const workflow = Bun.YAML.parse(source);
const jobs = workflow.jobs;

assert.deepEqual(workflow.on.pull_request.branches, ['develop', 'main']);
assert.deepEqual(workflow.on.push.branches, ['develop', 'main']);
assert.deepEqual(Object.keys(workflow.on).sort(), ['pull_request', 'push']);
assert.equal(jobs.gate.if, 'always()');
assert.deepEqual(jobs.gate.needs, ['frontend', 'backend', 'security', 'containers']);
assert.deepEqual(jobs.containers.needs, ['frontend', 'backend', 'security']);
assert.deepEqual(jobs.publish.needs, ['gate', 'containers']);
assert.equal(jobs.publish.environment, 'dockerhub-publish');
assert.equal(source.match(/secrets\.DOCKERHUB_TOKEN/g)?.length, 1);

const outcomes = ['success', 'failure', 'skipped', 'cancelled'];
const combinations = jobs.gate.needs.reduce(
  (rows) => rows.flatMap((row) => outcomes.map((outcome) => [...row, outcome])),
  [[]],
);
const checkGate = jobs.gate.steps[0].run;
const publish = new Function('success', 'github', 'needs', 'vars', `return (${jobs.publish.if})`);
const uploadCondition = jobs.containers.steps.find((step) => step.id === 'upload').if;
const upload = new Function('success', 'github', 'vars', `return (${uploadCondition})`);
const events = [
  ['push', 'refs/heads/main', true],
  ['push', 'refs/heads/develop', false],
  ['push', 'refs/heads/ci/SADC-122-deadline-workflow', false],
  ['pull_request', 'refs/pull/6/merge', false],
  ['pull_request', 'refs/pull/7/merge', false],
  ['workflow_dispatch', 'refs/heads/main', false],
  ['push', 'refs/tags/main', false],
];

let eligibilityCases = 0;
for (const results of combinations) {
  const allPassed = results.every((result) => result === 'success');
  const gate = spawnSync('bash', ['-eo', 'pipefail', '-c', checkGate], {
    env: { PATH: process.env.PATH, JOB_RESULTS: JSON.stringify(results) },
  });
  assert.equal(gate.status, allPassed ? 0 : 1, results.join(', '));
  const needs = {
    gate: { result: gate.status === 0 ? 'success' : 'failure' },
    containers: { result: results[3] },
  };

  for (const [event_name, ref, mainPush] of events) {
    for (const flag of ['true', 'false', '']) {
      const event = { event_name, ref };
      const vars = { DOCKERHUB_PUBLISH_ENABLED: flag };
      const eligible = mainPush && allPassed && flag === 'true';
      assert.equal(publish(() => allPassed, event, needs, vars), eligible);
      assert.equal(upload(() => allPassed, event, vars), eligible);
      eligibilityCases++;
    }
  }
  assert.equal(publish(() => false,
    { event_name: 'push', ref: 'refs/heads/main' }, needs,
    { DOCKERHUB_PUBLISH_ENABLED: 'true' }), false);
}

console.log(`Verified ${combinations.length} gate combinations and ${eligibilityCases} pairs of publish/upload eligibility assertions.`);
