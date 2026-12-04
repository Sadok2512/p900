// 2.9.4 (ANR2 OIRAN-POLARIS #13 7397537309, CLAUDE1 7397554539) — `index.ts`
// réexporte plusieurs modules par `export *` : un même nom exporté deux fois
// devient ambigu en ESM, et le build Rolldown refuse
// (`AMBIGUOUS_EXTERNAL_NAMESPACES`) alors que vitest le tolère.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { identityValue } from './index';

const here = 'src/lib/polaris-api/';

describe('2.9.4 — module d’export commun', () => {
  it('never exports the same name from two re-exported modules', () => {
    const index = readFileSync(`${here}index.ts`, 'utf8');
    const modules = [...index.matchAll(/export \* from '\.\/([\w-]+)'/g)].map(match => match[1]);
    expect(modules.length).toBeGreaterThan(3);
    const owners = new Map<string, string[]>();
    for (const module of modules) {
      const source = readFileSync(`${here}${module}.ts${module === 'hooks' ? 'x' : ''}`, 'utf8');
      for (const match of source.matchAll(/^export (?:async )?(?:function|const|let|class|type|interface|enum) (\w+)/gm)) {
        owners.set(match[1]!, [...(owners.get(match[1]!) ?? []), module!]);
      }
    }
    const duplicates = [...owners].filter(([, where]) => where.length > 1).map(([name, where]) => `${name}: ${where.join(', ')}`);
    expect(duplicates).toEqual([]);
  });
  it('keeps identityValue for displaying a session identity', () => {
    expect(identityValue({ supi: 'imsi-masqué' }, 'subscriber')).toBe('imsi-masqué');
  });
});
