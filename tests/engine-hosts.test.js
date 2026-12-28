// The editor's security policy comes from engines.json, so a service can't be listed in one place and blocked in the other.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { engineHosts, withEngineHosts } from '../scripts/engine-hosts.mjs';

const root = path.resolve(import.meta.dirname, '..');
const engines = JSON.parse(fs.readFileSync(path.join(root, 'src/modules/route/engines.json'), 'utf8'));
const editor = fs.readFileSync(path.join(root, 'editor.html'), 'utf8');
const connect = (page) => /connect-src[^;"]+/.exec(page)[0];

test('the editor may connect to every https address in engines.json, and to no http address', () => {
  const rule = connect(withEngineHosts(editor)).split(' ');
  for (const host of engines.flatMap((e) => e.hosts))
    assert.equal(rule.includes(host), host.startsWith('https://'), host);
  assert.deepEqual(rule.slice(0, 4), ['connect-src', "'self'", 'blob:', 'data:']);
  assert.equal(new Set(rule).size, rule.length);
  // The page itself lists no service, so engines.json is the only place to add one.
  assert.equal(connect(editor), "connect-src 'self' blob: data:");
});

test('every address the app calls is in engines.json', () => {
  const allowed = engineHosts().map(
    (host) => new RegExp(`^${host.replaceAll('.', '\\.').replace('*', '[a-z0-9-]+')}$`),
  );
  const files = fs.readdirSync(path.join(root, 'src/modules'), { recursive: true }).filter((f) => f.endsWith('.js'));
  const called = files.flatMap(
    (f) => fs.readFileSync(path.join(root, 'src/modules', f), 'utf8').match(/https:\/\/[a-z0-9.-]+/gi) ?? [],
  );
  assert.ok(called.includes('https://api.imagine.art') && called.includes('https://openrouter.ai'));
  for (const host of new Set(called))
    assert.ok(
      allowed.some((pattern) => pattern.test(host)),
      `${host} is missing from engines.json`,
    );
  // Finished ImagineArt clips are downloaded from the address the API gives back.
  assert.ok(engineHosts().includes('https://asset.imagine.art'));
});

test('each address is listed once, and a policy that already lists services is refused', () => {
  const twice = [
    { hosts: ['https://a.example', 'http://127.0.0.1:1'] },
    { hosts: ['https://a.example', 'https://b.example'] },
  ];
  assert.deepEqual(engineHosts(twice), ['https://a.example', 'https://b.example']);
  assert.throws(() => withEngineHosts(editor.replace('data:"', 'data: https://old.example"')), /end with connect-src/);
  // The one-file demo removes the policy before this runs.
  const demo = editor.replace(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*>/i, '');
  assert.equal(withEngineHosts(demo), demo);
});
