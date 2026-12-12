// Owner: A2.
import type { EntityId } from '../contracts/types';

export interface Diagnostic {
  /** Stable machine-readable code (e.g. CYCLE or sequence:INVALID_OPERAND). */
  readonly code: string;
  readonly source: 'normalization' | 'structure' | 'semantic' | 'transaction' | 'view' | 'bridge';
  readonly severity: 'error' | 'warning';
  readonly message: string;
  readonly ids: readonly EntityId[];
  /** Raw IDs can be reported even if they could not be normalized. */
  readonly nativeIds?: readonly string[];
}

export type ErrorDiagnostic = Diagnostic & { readonly severity: 'error' };
export type WarningDiagnostic = Diagnostic & { readonly severity: 'warning' };
export type Result<T> =
  | { readonly ok: true; readonly value: T; readonly warnings?: readonly WarningDiagnostic[] }
  | { readonly ok: false; readonly error: ErrorDiagnostic; readonly diagnostics?: readonly Diagnostic[] };

export interface DiagnosticsApi {
  error(details: Omit<ErrorDiagnostic, 'severity'>): ErrorDiagnostic;
  warning(details: Omit<WarningDiagnostic, 'severity'>): WarningDiagnostic;
}

// TODO(A2): Agree code catalog with I2 and F2, then implement diagnostic construction.
