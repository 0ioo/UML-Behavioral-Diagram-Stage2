// Owner: F3.
import type { StateMachineDocument } from '../../../../types/graph';
import type { HierarchyViewState } from '../../contracts/view';
import type { ExpansionApi } from '../../view/expansion';

export interface SmdViewAdapter {
  readonly expansion: ExpansionApi;
  read(document: Readonly<StateMachineDocument>): HierarchyViewState;
  apply(state: HierarchyViewState): void;
}

// TODO(F3): Reuse the collapsed projection and retain legacy persisted collapse compatibility.
