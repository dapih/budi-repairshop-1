import { describe, expect, it } from 'vitest';
import { ICON_MAP } from '../App';
import { getRegisteredModules } from './moduleLoader';

describe('Module Loader & Shell Icon Contract', () => {
  it('auto-discovers all 10 modules in order 1..10 with valid ICON_MAP keys', () => {
    const modules = getRegisteredModules();
    expect(modules).toHaveLength(10);
    expect(modules.map((m) => m.id)).toEqual([
      'ops',
      'intake',
      'bench',
      'pos',
      'qa',
      'inventory',
      'tkms',
      'channels',
      'analytics',
      'admin',
    ]);
    for (const mod of modules) {
      expect(Object.keys(ICON_MAP)).toContain(mod.iconName);
    }
  });
});
