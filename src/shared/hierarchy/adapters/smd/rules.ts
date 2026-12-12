// Owner: F2.
import type { StateMachineDocument } from '../../../../types/graph';
import type { SemanticRules } from '../../validation/transactions';

export type SmdRules = SemanticRules<StateMachineDocument>;

// TODO(F2): Preserve operational scope, fixed members, entries, transitions and orthogonality.
