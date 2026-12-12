// Owner: F1.
import type { StateMachineDocument } from '../../../../types/graph';
import type { NormalizationInput } from '../../core/normalization';
import type { Result } from '../../validation/diagnostics';

export interface SmdModelAdapter {
  read(document: Readonly<StateMachineDocument>, revision: string): Result<NormalizationInput>;
}

// TODO(F1): Project regions, states, entries, transitions and legacy hierarchy metadata.
