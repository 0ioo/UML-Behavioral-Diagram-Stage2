// Owner: I3.
import type { EntityId, HierarchyId, MemberId } from '../contracts/types';
import type { HierarchyViewState } from '../contracts/view';
import type { HierarchyQueries } from '../core/queries';
import type { Result } from '../validation/diagnostics';
import type { ExpansionApi, ExpansionDefault } from './expansion';
import type { NavigationApi } from './navigation';

export interface Visibility {
  readonly hierarchyIds: readonly HierarchyId[];
  readonly memberIds: readonly MemberId[];
  readonly hiddenIds: readonly EntityId[];
}

export interface VisibilityApi {
  project(state: HierarchyViewState, queries: HierarchyQueries, fallback: ExpansionDefault): Result<Visibility>;
  clearHiddenSelection(state: HierarchyViewState, visible: Visibility): HierarchyViewState;
}

export interface VisibilityDependencies {
  readonly expansion: ExpansionApi;
  readonly navigation: NavigationApi;
}

// TODO(I3): Project navigation scope and collapsed ancestors without changing the document.
