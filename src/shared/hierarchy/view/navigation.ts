// Owner: A3.
import type { EntityId, HierarchyId } from '../contracts/types';
import type { HierarchyViewState } from '../contracts/view';
import type { HierarchyQueries } from '../core/queries';
import type { Result } from '../validation/diagnostics';

export interface NavigationApi {
  locate(state: HierarchyViewState, id: HierarchyId | null, queries: HierarchyQueries): Result<HierarchyViewState>;
  back(state: HierarchyViewState, queries: HierarchyQueries): Result<HierarchyViewState>;
  path(state: HierarchyViewState, queries: HierarchyQueries): Result<readonly HierarchyId[]>;
  select(state: HierarchyViewState, id: EntityId | null, queries: HierarchyQueries): Result<HierarchyViewState>;
  reconcile(state: HierarchyViewState, queries: HierarchyQueries): HierarchyViewState;
}

// TODO(A3): Define positioning over multi-membership and recover when focused IDs are removed.
