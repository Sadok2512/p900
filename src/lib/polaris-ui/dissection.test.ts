import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// 2.8.19 (cœur OIRAN-POLARIS #13 7360123658) — aucun code du web n'appelle la
// dissection : ni l'URL `/dissect`, ni le hook qui la construisait.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'test' ? [] : sources(path);
    return /\.(ts|tsx|js|jsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe('dissection désactivée', () => {
  it('no web source calls /dissect or the dissection hook', () => {
    const files = sources(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(50);
    const callers = files.filter(file => /\/dissect\b|usePacketDissection/.test(readFileSync(file, 'utf8')));
    expect(callers).toEqual([]);
  });
});
