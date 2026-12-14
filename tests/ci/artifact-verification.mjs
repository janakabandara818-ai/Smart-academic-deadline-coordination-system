import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const workflow = Bun.YAML.parse(await Bun.file(new URL('../../.github/workflows/ci.yml', import.meta.url)).text());
const verify = workflow.jobs.publish.steps.find((step) => step.name === 'Verify and load archives').run;
const revision = '1'.repeat(40);
const scenarios = ['valid', 'bad-checksum-output', 'bad-manifest', 'missing-archive', 'corrupt-archive', 'changed-source', 'wrong-id', 'wrong-label'];

for (const scenario of scenarios) {
  const directory = mkdtempSync(join(tmpdir(), 'sadcs-artifact-test-'));
  try {
    const bin = join(directory, 'bin');
    mkdirSync(bin);
    const cli = join(bin, 'docker');
    writeFileSync(cli, `#!/bin/bash
set -euo pipefail
printf '%s\\n' "$*" >> docker.calls
case "$1 $2" in
  'image load') exit 0 ;;
  'image inspect')
    case "$4" in
      '{{.Id}}') echo "$MOCK_ID" ;;
      *org.opencontainers.image.revision*) echo "$MOCK_REVISION" ;;
      *) exit 2 ;;
    esac ;;
  *) exit 2 ;;
esac
`, { mode: 0o755 });

    const files = ['revision'];
    writeFileSync(join(directory, 'revision'), scenario === 'changed-source' ? '2'.repeat(40) : revision);
    for (const service of ['frontend', 'backend']) {
      for (const [extension, value] of [['id', 'fixture-id'], ['tar', 'fixture archive'], ['config-digest', 'fixture digest']]) {
        const filename = `${service}.${extension}`;
        files.push(filename);
        writeFileSync(join(directory, filename), value);
      }
    }
    const manifest = spawnSync('sha256sum', files, { cwd: directory });
    assert.equal(manifest.status, 0);
    const expected = new Bun.CryptoHasher('sha256').update(manifest.stdout).digest('hex');
    writeFileSync(join(directory, 'SHA256SUMS'), manifest.stdout);
    if (scenario === 'bad-manifest') writeFileSync(join(directory, 'SHA256SUMS'), 'tampered');
    if (scenario === 'missing-archive') rmSync(join(directory, 'frontend.tar'));
    if (scenario === 'corrupt-archive') writeFileSync(join(directory, 'frontend.tar'), 'tampered');

    const result = spawnSync('bash', ['-eo', 'pipefail', '-c', verify], {
      cwd: directory,
      env: {
        PATH: `${bin}:/usr/bin:/bin`,
        GITHUB_SHA: revision,
        EXPECTED_CHECKSUM: scenario === 'bad-checksum-output' ? `invalid\n${expected}` : expected,
        MOCK_ID: scenario === 'wrong-id' ? 'incorrect' : 'fixture-id',
        MOCK_REVISION: scenario === 'wrong-label' ? 'incorrect' : revision,
      },
    });
    assert.equal(result.status, scenario === 'valid' ? 0 : 1, `${scenario}: ${result.stderr}`);
    if (['valid', 'wrong-id', 'wrong-label'].includes(scenario)) {
      const calls = readFileSync(join(directory, 'docker.calls'), 'utf8');
      assert.equal((calls.match(/^image load /gm) ?? []).length, scenario === 'valid' ? 2 : 1);
    } else {
      assert.throws(() => readFileSync(join(directory, 'docker.calls')), { code: 'ENOENT' });
    }
    console.log(`PASS ${scenario} exit=${result.status}`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
