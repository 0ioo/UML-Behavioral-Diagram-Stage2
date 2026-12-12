import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { publishActivityHierarchyBridge } from '../../../src/shared/hierarchy/adapters/activity/bridge';


test('a classic script can read the bridge without an ESM import', () => {
  const window = {};
  publishActivityHierarchyBridge(window);
  const first = window.AFIActivityHierarchy;
  const result = runInNewContext('window.AFIActivityHierarchy.protocolVersion + ":" + window.AFIActivityHierarchy.status', { window });
  expect(result).toBe('1:contracts-only');
  expect(Object.isFrozen(first)).toBe(true);
  publishActivityHierarchyBridge(window);
  expect(window.AFIActivityHierarchy).toBe(first);
});

test('reopening respects a bridge already provided by the host', () => {
  const installed = { protocolVersion: 1, status: 'contracts-only' };
  const window = { AFIActivityHierarchy: installed };
  publishActivityHierarchyBridge(window);
  expect(window.AFIActivityHierarchy).toBe(installed);
});
