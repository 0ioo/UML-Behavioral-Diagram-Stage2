// Owner: A1.
import type { SequenceLayoutModel } from '../../../../sequence/types';
import type { NormalizationInput } from '../../core/normalization';
import type { Result } from '../../validation/diagnostics';

export interface SequenceModelAdapter {
  read(document: Readonly<SequenceLayoutModel>, revision: string): Result<NormalizationInput>;
}

// TODO(A1): Map AST parents, fragments and operands, preserving native occurrences and import forms.
