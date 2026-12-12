// Owner: I1.
import type { HierarchyId, HierarchyNode, HierarchySnapshot, MemberId } from '../contracts/types';
import type { QueryApi } from './queries';
import type { Result } from '../validation/diagnostics';

export type HierarchyOperation =
  | { readonly kind: 'add'; readonly node: HierarchyNode }
  | { readonly kind: 'reparent'; readonly id: HierarchyId; readonly parentId: HierarchyId | null }
  | { readonly kind: 'set-membership'; readonly id: HierarchyId; readonly add: readonly MemberId[]; readonly remove: readonly MemberId[] }
  | { readonly kind: 'ungroup'; readonly id: HierarchyId };

export interface HierarchyProposal {
  readonly base: HierarchySnapshot;
  readonly operations: readonly HierarchyOperation[];
}

export interface MutationApi {
  propose(proposal: HierarchyProposal): Result<HierarchySnapshot>;
}

export interface MutationDependencies {
  readonly queries: QueryApi;
}

// TODO(I1): Produce immutable candidates; preserve descendants and native members during ungroup.
