// Owner: I2.
import type { HierarchySnapshot } from '../contracts/types';
import type { DiagnosticsApi, Result } from './diagnostics';

export interface StructurePolicy {
  readonly unrelatedMembership: 'allow' | 'forbid-partial-overlap' | 'disjoint';
}

export interface StructureApi {
  validate(candidate: HierarchySnapshot, policy: StructurePolicy): Result<void>;
}

export interface StructureDependencies {
  readonly diagnostics: DiagnosticsApi;
}

// TODO(I2): Validate references, cycles, containment, IDs and configured overlap.
