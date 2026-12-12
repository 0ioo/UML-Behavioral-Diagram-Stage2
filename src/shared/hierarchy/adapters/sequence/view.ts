// Owner: A3.
import type { SequenceLayoutModel } from '../../../../sequence/types';
import type { HierarchyViewState } from '../../contracts/view';
import type { HierarchyQueries } from '../../core/queries';
import type { NavigationApi } from '../../view/navigation';

export interface SequenceViewAdapter {
  readonly navigation: NavigationApi;
  apply(document: Readonly<SequenceLayoutModel>, state: HierarchyViewState, queries: HierarchyQueries): void;
}

// TODO(A3): Project focus/selection and supply hierarchy input to legacy encloseChildren.
