// Owner: I3.
import type { HierarchyViewState } from '../../contracts/view';
import type { Visibility, VisibilityApi } from '../../view/visibility';

export interface ActivityViewAdapter {
  readonly visibility: VisibilityApi;
  apply(state: HierarchyViewState, visibility: Visibility): void;
}

// TODO(I3): Feed view-only state into the existing canvas and export paths.
