// Owner: A2.
import type { SequenceLayoutModel } from '../../../../sequence/types';
import type { SemanticRules } from '../../validation/transactions';

export type SequenceRules = SemanticRules<SequenceLayoutModel>;

// TODO(A2): Check operators, operands, guards, lifelines and message order in supported edits.
