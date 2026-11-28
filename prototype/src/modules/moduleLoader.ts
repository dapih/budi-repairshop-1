import type { ModuleDescriptor } from '../types/domain';

interface ModuleExports {
  moduleDescriptor?: ModuleDescriptor;
}

const discovered = import.meta.glob<ModuleExports>('./*/*Module.tsx', {
  eager: true,
});

export function getRegisteredModules(): ModuleDescriptor[] {
  const list: ModuleDescriptor[] = [];
  for (const mod of Object.values(discovered)) {
    if (mod && mod.moduleDescriptor) {
      list.push(mod.moduleDescriptor);
    }
  }
  return list.sort((a, b) => a.order - b.order);
}
