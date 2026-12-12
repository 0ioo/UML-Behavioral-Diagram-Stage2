// Owner: F3.
import type { HierarchyId } from '../contracts/types';
import type { HierarchyViewState } from '../contracts/view';
import type { HierarchyQueries } from '../core/queries';
import type { Result } from '../validation/diagnostics';

export type ExpansionDefault = (id: HierarchyId) => boolean;

export interface ExpansionApi {
  isExpanded(state: HierarchyViewState, id: HierarchyId, fallback: ExpansionDefault): boolean;
  toggle(state: HierarchyViewState, id: HierarchyId, queries: HierarchyQueries, fallback: ExpansionDefault): Result<HierarchyViewState>;
  reset(state: HierarchyViewState): HierarchyViewState;
  reconcile(state: HierarchyViewState, queries: HierarchyQueries): HierarchyViewState;
}

// TODO(F3): Retain descendant preferences when an ancestor collapses and remove stale overrides.
