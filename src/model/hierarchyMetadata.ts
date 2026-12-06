import type { StateMachineDocument } from '../types/graph';
import type { HierarchyMetadata, RegionId, StateId } from '../types/hierarchy';

export function indexRegionMembers(doc: StateMachineDocument): Map<RegionId, Set<StateId>> {
  const regions = new Map(doc.regions.map((region) => [region.id, region]));
  const members = new Map(doc.regions.map(({ id }) => [id, new Set<StateId>()]));
  for (const node of doc.nodes) {
    let regionId = node.regionId;
    while (regionId !== null) {
      const region = regions.get(regionId);
      const states = members.get(regionId);
      if (!region || !states || states.has(node.id)) break;
      states.add(node.id);
      regionId = region.parentId;
    }
  }
  return members;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readHierarchyMetadata(doc: StateMachineDocument): HierarchyMetadata | undefined {
  if (!doc.metadata || !Object.hasOwn(doc.metadata, 'task2Hierarchy')) return undefined;
  const data = doc.metadata.task2Hierarchy;
  if (!isRecord(data) || (data.paStatus !== 'pending' && data.paStatus !== 'synchronized')) {
    throw new Error('Invalid task2Hierarchy or PA status');
  }
  const entries = data.entryByRegionId;
  if (!isRecord(entries) || Object.values(entries).some((entry) => typeof entry !== 'string')) {
    throw new Error('Invalid task2Hierarchy.entryByRegionId');
  }
  return { paStatus: data.paStatus, entryByRegionId: entries as Record<RegionId, StateId> };
}

export function assertHierarchyMetadata(doc: StateMachineDocument): void {
  const metadata = readHierarchyMetadata(doc);
  if (!metadata) return;
  const members = indexRegionMembers(doc);
  for (const [regionId, stateId] of Object.entries(metadata.entryByRegionId)) {
    if (!members.get(regionId)?.has(stateId)) {
      throw new Error(`Entry ${stateId} must belong to region ${regionId}`);
    }
  }
}
