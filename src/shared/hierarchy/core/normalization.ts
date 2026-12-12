// Owner: A1.
import type { HierarchyNode, HierarchySnapshot } from '../contracts/types';
import type { Result } from '../validation/diagnostics';

export type SourceHierarchyNode = Omit<HierarchyNode, 'parentId' | 'directMemberIds'> & {
  /** Omitted means inference is allowed by policy; null explicitly means root. */
  readonly parentId?: HierarchyNode['parentId'];
  readonly membership:
    | { readonly kind: 'direct'; readonly ids: HierarchyNode['directMemberIds'] }
    | { readonly kind: 'recursive'; readonly ids: HierarchyNode['directMemberIds'] };
};
export type HierarchySource = Omit<HierarchySnapshot, 'nodes'> & {
  readonly nodes: readonly SourceHierarchyNode[];
};

export interface NormalizationInput {
  readonly source: HierarchySource;
  readonly legacyParentInference: 'disabled' | 'strict-membership';
}

export interface NormalizationApi {
  normalize(input: NormalizationInput): Result<HierarchySnapshot>;
}

// TODO(A1): Resolve legacy parents, detect ambiguous input, preserve original adapter metadata.
