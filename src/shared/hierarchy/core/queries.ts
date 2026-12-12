// Owner: F1.
import type { EntityId, HierarchyId, HierarchyMember, HierarchyNode, HierarchySnapshot, MemberId } from '../contracts/types';
import type { Result } from '../validation/diagnostics';

export interface HierarchyIndex {
  readonly nodesById: ReadonlyMap<HierarchyId, HierarchyNode>;
  readonly membersById: ReadonlyMap<MemberId, HierarchyMember>;
  readonly roots: readonly HierarchyId[];
  readonly childrenById: ReadonlyMap<HierarchyId, readonly HierarchyId[]>;
  readonly membershipById: ReadonlyMap<MemberId, readonly HierarchyId[]>;
}

export interface HierarchyQueries {
  readonly index: HierarchyIndex;
  parent(id: HierarchyId): Result<HierarchyId | null>;
  children(id: HierarchyId): Result<readonly HierarchyId[]>;
  memberIds(id: HierarchyId, scope: 'direct' | 'recursive'): Result<readonly MemberId[]>;
  ancestors(id: EntityId): Result<readonly HierarchyId[]>;
  descendants(id: HierarchyId): Result<readonly HierarchyId[]>;
  depth(id: HierarchyId): Result<number>;
  commonAncestor(left: EntityId, right: EntityId): Result<HierarchyId | null>;
  contains(container: HierarchyId, target: EntityId, scope: 'direct' | 'recursive'): Result<boolean>;
}

export interface QueryApi {
  build(snapshot: HierarchySnapshot): Result<HierarchyQueries>;
}

// TODO(F1): Build a cycle-safe indexed read view once per normalized snapshot.
