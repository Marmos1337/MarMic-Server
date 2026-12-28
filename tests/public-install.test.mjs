import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Runs install.sh with a fake curl; the "release installer" records its arguments.
function run(mode, args = []) {
  const directory = mkdtempSync(join(tmpdir(), 'marmic-public-install-'));
  const marker = join(directory, 'installed');
  const trace = join(directory, 'curl');
  const curl = join(directory, 'curl-bin');
  writeFileSync(
    join(directory, 'curl'),
    `#!/bin/sh
set -eu
printf '%s\\n' "$@" > "${trace}.args"
output=''
while [ "$#" -gt 0 ]; do
  if [ "$1" = '--output' ]; then output="$2"; shift 2; else shift; fi
done
printf '%s' "$output" > "${trace}.path"
[ "${mode}" != empty ] || exit 0
printf 'printf "%%s " "$@" > "${marker}"\\nexit 7\\n' > "$output"
[ "${mode}" != partial ] || exit 18
`,
  );
  chmodSync(join(directory, 'curl'), 0o755);
  const result = spawnSync(
    'sh',
    [fileURLToPath(new URL('install.sh', root)), ...args],
    {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${directory}${delimiter}${process.env.PATH}`,
      },
    },
  );
  return {
    result,
    marker,
    curl,
    args: readFileSync(`${trace}.args`, 'utf8'),
    downloaded: readFileSync(`${trace}.path`, 'utf8'),
  };
}

test('runs the latest release installer with the same arguments', () => {
  const r = run('ok', ['--yes', '--database-mode', 'bundled_postgres']);
  assert.equal(r.result.status, 7, r.result.stderr);
  assert.equal(
    readFileSync(r.marker, 'utf8'),
    '--yes --database-mode bundled_postgres ',
  );
  assert.match(
    r.args,
    /https:\/\/github\.com\/Marmos1337\/MarMic-Server\/releases\/latest\/download\/install\.sh/u,
  );
  assert.match(r.args, /--proto\n=https\n--proto-redir\n=https/u);
  assert.equal(existsSync(r.downloaded), false);
});

for (const mode of ['partial', 'empty']) {
  test(`a ${mode} download never runs`, () => {
    const r = run(mode);
    assert.equal(r.result.status, 1);
    assert.equal(existsSync(r.marker), false);
    assert.equal(existsSync(r.downloaded), false);
  });
}

test('README and guides give the same complete-download command', () => {
  const command =
    'curl -fL https://mic.marhub.ru/install.sh -o marmic-install.sh && sudo sh marmic-install.sh';
  for (const path of [
    'README.md',
    'docs/installation.md',
    'docs/home-server.md',
    'docs/updating.md',
    'docs/releases/0.25.0.md',
  ])
    assert.ok(read(path).includes(command), path);
});
