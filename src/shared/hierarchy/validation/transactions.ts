// Owner: F2.
import type { HierarchyOperation, MutationApi } from '../core/mutations';
import type { HierarchySnapshot } from '../contracts/types';
import type { DiagnosticsApi, Result } from './diagnostics';
import type { StructureApi, StructurePolicy } from './structure';

export interface SemanticRules<Native> {
  readonly structurePolicy: StructurePolicy;
  validate(original: Readonly<Native>, base: HierarchySnapshot, candidate: HierarchySnapshot): Result<void>;
}

export interface TransactionDraft<Native> {
  readonly original: Readonly<Native>;
  readonly base: HierarchySnapshot;
  readonly operations: readonly HierarchyOperation[];
}

export interface TransactionCandidate<Native> {
  readonly draft: TransactionDraft<Native>;
  readonly snapshot: HierarchySnapshot;
}

export interface TransactionDependencies<Native> {
  readonly mutations: MutationApi;
  readonly structure: StructureApi;
  readonly diagnostics: DiagnosticsApi;
  readonly rules: SemanticRules<Native>;
  /** Stage a native replacement without writing editor state, history, or storage. */
  readonly stage: (candidate: TransactionCandidate<Native>) => Result<Native>;
}

export interface TransactionApi<Native> {
  begin(original: Readonly<Native>, base: HierarchySnapshot): Result<TransactionDraft<Native>>;
  propose(draft: TransactionDraft<Native>, operation: HierarchyOperation): Result<TransactionDraft<Native>>;
  validate(draft: TransactionDraft<Native>): Result<TransactionCandidate<Native>>;
  commit(draft: TransactionDraft<Native>, currentRevision: string): Result<Native>;
  cancel(draft: TransactionDraft<Native>): null;
}

// TODO(F2): Revalidate on commit and reject stale drafts before handing a staged document to the host.
