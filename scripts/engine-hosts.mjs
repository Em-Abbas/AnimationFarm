// The editor may connect to the services in engines.json and to nothing else. The build writes that list into
// the page's security policy, so adding a service is one change and the two can't drift apart.
import fs from 'node:fs';

const ENGINES = new URL('../src/modules/route/engines.json', import.meta.url);
const RULE = "connect-src 'self' blob: data:";

// Every https address once, in the order of engines.json. Programs on the computer, such as Voicebox, answer on
// an http address that only the local helper calls, so the page never connects to one.
export function engineHosts(engines = JSON.parse(fs.readFileSync(ENGINES, 'utf8'))) {
  return [...new Set(engines.flatMap((engine) => engine.hosts).filter((host) => host.startsWith('https://')))];
}

export function withEngineHosts(page, hosts = engineHosts()) {
  // The one-file demo takes the policy out on purpose, so a page without one stays as it is.
  if (!page.includes('http-equiv="Content-Security-Policy"')) return page;
  const end = `${RULE}"`;
  if (page.split(end).length !== 2) throw new Error(`Expected the editor's policy to end with ${RULE}`);
  return page.replace(end, `${[RULE, ...hosts].join(' ')}"`);
}
