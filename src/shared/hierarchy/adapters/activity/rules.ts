// Owner: I2.
import type { SemanticRules } from '../../validation/transactions';
import type { ActivityDocument } from './model';

export type ActivityRules = SemanticRules<ActivityDocument>;

// TODO(I2): Use AD-specific entry, reachability, parallel-group and flow-boundary rules.
