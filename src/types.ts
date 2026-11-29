/**
 * Supported rule categories evaluated by the matching engine.
 */
export type RuleType = 'expansion' | 'enrichment' | 'acceptance' | 'exclusion' | 'cross_match';

/**
 * Dynamic matchmaking rule definition loaded from a database, YAML profile, or config object.
 */
export interface Rule {
  /** Optional unique identifier used in conflict reports and validation issue references. */
  id?: number | string;
  /** Category of rule that determines how trigger and target values are evaluated. */
  rule_type: RuleType;
  /** Attribute category inspected to trigger this rule (e.g., `'orientation'`, `'gender'`, `'role'`). */
  trigger_attribute: string;
  /** Trigger token (or comma-separated tokens for `exclusion` rules) matched against `trigger_attribute`. */
  trigger_value: string;
  /** Attribute category affected by or compared against this rule. */
  target_attribute: string;
  /** Target token (or comma-separated tokens) applied or checked for `target_attribute`. */
  target_value: string;
  /** Optional context attribute category that must also match for this rule to apply. */
  context_attribute?: string | null;
  /** Optional context token (or comma-separated tokens for `exclusion` rules) required on `context_attribute`. */
  context_value?: string | null;
  /** Additional caller-defined metadata properties. */
  [key: string]: unknown;
}

/**
 * Map of attribute category names to string values, string arrays, or empty/nullish entries.
 */
export type AttributeMap = Record<string, string[] | string | undefined | null>;

/**
 * Profile representing a user searching or viewing wishes.
 */
export interface UserProfile {
  /** User's identity attributes as an `AttributeMap` or a JSON-encoded string. */
  identity_attributes?: AttributeMap | string;
  /** Additional caller-defined profile properties. */
  [key: string]: unknown;
}

/**
 * Wish record containing the creator's identity attributes and desired partner attributes.
 */
export interface Wish {
  /** Creator's identity attributes as an `AttributeMap` or a JSON-encoded string. */
  creator_attributes?: AttributeMap | string;
  /** Creator's desired partner attributes as an `AttributeMap` or a JSON-encoded string. */
  desired_attributes?: AttributeMap | string;
  /** Additional caller-defined wish properties. */
  [key: string]: unknown;
}

/**
 * Mutually exclusive attribute conflict reported by {@link getExclusionConflicts}.
 */
export interface Conflict {
  /** Optional identifier of the `exclusion` rule that triggered the conflict. */
  rule_id?: number | string;
  /** Attribute category of the rule's trigger condition. */
  trigger_attribute: string;
  /** Trigger value defined on the `exclusion` rule. */
  trigger_value: string;
  /** Optional context attribute category, or `null` if the rule is unconditional. */
  context_attribute: string | null;
  /** Optional context value, or `null` if the rule is unconditional. */
  context_value: string | null;
  /** Attribute category of the rule's excluded target. */
  target_attribute: string;
  /** Target value defined on the `exclusion` rule. */
  target_value: string;
  /** Human-readable description of the mutual exclusion conflict. */
  message: string;
}

/**
 * Severity level of a validation finding returned by {@link validateRuleset}.
 */
export type ValidationSeverity = 'error' | 'warning';

/**
 * Machine-readable issue codes produced by {@link validateRuleset}.
 */
export type ValidationIssueCode =
  | 'MALFORMED_RULE'
  | 'EMPTY_RULE'
  | 'INCOMPLETE_CONTEXT'
  | 'CROSS_CATEGORY_EXPANSION'
  | 'CROSS_CATEGORY_CROSS_MATCH'
  | 'DUPLICATE_RULE'
  | 'EXPANSION_SELF_LOOP'
  | 'EXPANSION_CYCLE'
  | 'EXCLUSION_SELF_CONTRADICTION'
  | 'EXCLUSION_CROSS_MATCH_CONTRADICTION'
  | 'EXCLUSION_ACCEPTANCE_CONTRADICTION'
  | 'EXCLUSION_ENRICHMENT_CONTRADICTION'
  | 'EXCLUSION_EXPANSION_CONTRADICTION'
  | 'ORPHAN_ATTRIBUTE'
  | 'ORPHAN_TERM';

/**
 * Individual validation finding reported by {@link validateRuleset}.
 */
export interface ValidationIssue {
  /** Machine-readable diagnostic code. */
  code: ValidationIssueCode;
  /** Severity level (`'error'` invalidates the ruleset; `'warning'` does not). */
  severity: ValidationSeverity;
  /** Human-readable explanation of the issue. */
  message: string;
  /** Sorted, unique IDs of rules involved in this issue (omits rules without an `id`). */
  ruleIds: (number | string)[];
  /** Sorted, unique zero-based indices into the input `rules` array. */
  ruleIndices: number[];
  /** Attribute category associated with the issue, when applicable. */
  attribute?: string;
  /** Sorted terms associated with the issue, when applicable. */
  terms?: string[];
}

/**
 * Configuration options for {@link validateRuleset}.
 */
export interface ValidateRulesetOptions {
  /**
   * Known valid attribute names. When provided, rules referencing unknown attributes
   * emit ORPHAN_ATTRIBUTE issues.
   */
  knownAttributes?: Iterable<string>;
  /**
   * Known valid terms per attribute. Mixed-case attribute keys and terms are merged
   * case-insensitively. When provided, unknown terms for listed attributes emit ORPHAN_TERM.
   */
  knownTerms?: Record<string, Iterable<string>> | Map<string, Iterable<string>>;
  /**
   * When true, orphan reference issues (ORPHAN_ATTRIBUTE, ORPHAN_TERM) are reported as
   * 'error' instead of 'warning'. Defaults to false.
   */
  strictOrphans?: boolean;
}

/**
 * Deterministic validation report returned by {@link validateRuleset}.
 */
export interface ValidationResult {
  /** `true` when `errors` is empty (`warnings` alone do not mark a ruleset invalid). */
  valid: boolean;
  /** Deterministically sorted list of error-severity validation issues. */
  errors: ValidationIssue[];
  /** Deterministically sorted list of warning-severity validation issues. */
  warnings: ValidationIssue[];
}
