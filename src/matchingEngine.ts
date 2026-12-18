import { Rule, UserProfile, Wish, Conflict } from './types.js';

/**
 * Normalizes a value into a trimmed, lowercase token string.
 *
 * @param value - Input value to normalize (falsy values normalize to `''`).
 * @returns The trimmed, lowercase string representation.
 */
export const normalizeToken = (value: unknown): string =>
  String(value || '')
    .trim()
    .toLowerCase();

/**
 * Escapes regular expression metacharacters in a string so it can be matched literally.
 *
 * @param string - Raw string to escape.
 * @returns The escaped string safe for interpolation into `new RegExp(...)`.
 */
export const escapeRegExp = (string: string): string => {
  return string.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
};

/**
 * Indexed lookup structure grouping rules by type and target/category attribute.
 */
export type RuleIndex = {
  /** `enrichment` rules keyed by `target_attribute`. */
  enrichmentByTarget: Map<string, Rule[]>;
  /** `acceptance` rules keyed by `target_attribute`. */
  acceptanceByTarget: Map<string, Rule[]>;
  /** Same-category `expansion` rules keyed by `target_attribute`. */
  expansionByCategory: Map<string, Rule[]>;
  /** Same-category `cross_match` rules keyed by `target_attribute`. */
  crossMatchByCategory: Map<string, Rule[]>;
  /** All `exclusion` rules in declaration order. */
  exclusion: Rule[];
};

const parsedTargetsCache = new WeakMap<Rule, string[]>();
const getParsedTargets = (rule: Rule): string[] => {
  let parsed = parsedTargetsCache.get(rule);
  if (!parsed) {
    parsed = (rule.target_value || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    parsedTargetsCache.set(rule, parsed);
  }
  return parsed;
};

const parsedTriggersCache = new WeakMap<Rule, string[]>();
const getParsedTriggers = (rule: Rule): string[] => {
  let parsed = parsedTriggersCache.get(rule);
  if (!parsed) {
    parsed = (rule.trigger_value || '')
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    parsedTriggersCache.set(rule, parsed);
  }
  return parsed;
};

/**
 * ⚡ OPTIMIZATION: Index dynamic rule evaluation.
 *
 * Instead of performing an O(N) `rules.filter()` operation on the entire rules
 * array multiple times per attribute category during matching evaluations, this
 * WeakMap caches an indexed representation of the rules array grouped by type and target.
 *
 * Impact: ~20% faster execution for large rule sets (1000+ rules).
 * This optimization takes the benchmark from ~871ms down to ~696ms.
 */
const ruleIndexCache = new WeakMap<Rule[], RuleIndex>();

/**
 * Builds and WeakMap-caches a {@link RuleIndex} for fast rule lookup by type and category.
 *
 * Only same-category `expansion` and `cross_match` rules (`trigger_attribute === target_attribute`)
 * are included in `expansionByCategory` and `crossMatchByCategory`.
 *
 * @param rules - Array of dynamic matching rules.
 * @returns Cached or newly constructed {@link RuleIndex} for `rules`.
 */
export const getRuleIndex = (rules: Rule[]): RuleIndex => {
  let index = ruleIndexCache.get(rules);
  if (index) return index;

  index = {
    enrichmentByTarget: new Map(),
    acceptanceByTarget: new Map(),
    expansionByCategory: new Map(),
    crossMatchByCategory: new Map(),
    exclusion: [],
  };

  for (const r of rules) {
    if (r.rule_type === 'exclusion') {
      index.exclusion.push(r);
    } else if (r.rule_type === 'enrichment') {
      const arr = index.enrichmentByTarget.get(r.target_attribute) || [];
      arr.push(r);
      index.enrichmentByTarget.set(r.target_attribute, arr);
    } else if (r.rule_type === 'acceptance') {
      const arr = index.acceptanceByTarget.get(r.target_attribute) || [];
      arr.push(r);
      index.acceptanceByTarget.set(r.target_attribute, arr);
    } else if (r.rule_type === 'expansion' && r.trigger_attribute === r.target_attribute) {
      const arr = index.expansionByCategory.get(r.target_attribute) || [];
      arr.push(r);
      index.expansionByCategory.set(r.target_attribute, arr);
    } else if (r.rule_type === 'cross_match' && r.trigger_attribute === r.target_attribute) {
      const arr = index.crossMatchByCategory.get(r.target_attribute) || [];
      arr.push(r);
      index.crossMatchByCategory.set(r.target_attribute, arr);
    }
  }

  ruleIndexCache.set(rules, index);
  return index;
};

const MAX_CACHE_SIZE = 1000;
const tokenRegExpCache = new Map<string, RegExp>();

/**
 * Checks whether a value contains a standalone token using case-insensitive non-word boundaries
 * (`(?<!\w)<token>(?!\w)`).
 *
 * Using non-word lookarounds rather than `\b` ensures tokens containing punctuation or symbols
 * (such as `non-binary`, `lgbtq+`, or `c++`) match reliably without matching substrings inside
 * larger word tokens. Returns `false` if `token` is empty or whitespace-only.
 *
 * @param str - Input value to test (normalized via {@link normalizeToken}).
 * @param token - Token to search for.
 * @returns `true` if `token` appears as a standalone token in `str`.
 */
export const hasToken = (str: unknown, token: string): boolean => {
  if (!token || !token.trim()) return false;
  let regex = tokenRegExpCache.get(token);
  if (!regex) {
    if (tokenRegExpCache.size >= MAX_CACHE_SIZE) {
      // Prevent unbounded memory growth by clearing cache when it gets too large
      tokenRegExpCache.clear();
    }
    const escapedToken = escapeRegExp(token.trim());
    regex = new RegExp(String.raw`(?<!\w)${escapedToken}(?!\w)`, 'i');
    tokenRegExpCache.set(token, regex);
  }
  return regex.test(normalizeToken(str));
};

/**
 * Safely parses a JSON string into an object, falling back to `{}` on falsy or invalid input.
 * Non-string values are returned as-is (or `{}` if falsy).
 *
 * @param str - JSON string or pre-parsed object.
 * @returns Parsed object record, or `{}` if parsing fails.
 */
export const parseJsonSafe = (str: unknown): Record<string, unknown> => {
  if (!str) return {};
  if (typeof str !== 'string') return (str as Record<string, unknown>) || {};
  try {
    return JSON.parse(str);
  } catch {
    return {};
  }
};

/**
 * Normalizes a string, array, or arbitrary value into a flat array of trimmed, non-empty strings,
 * splitting any comma-delimited entries.
 *
 * @param value - Raw attribute value (single string, comma-separated string, array, or nullish).
 * @returns Flat array of trimmed, non-empty string tokens.
 */
export const normalizeArrayInput = (value: unknown): string[] => {
  if (!value) return [];

  const array = Array.isArray(value) ? value : [value];
  const result: string[] = [];

  // Use a simple loop to avoid multiple intermediate array allocations from flatMap, map, and filter
  for (const rawItem of array) {
    const item = typeof rawItem === 'string' ? rawItem : String(rawItem ?? '');
    if (item.includes(',')) {
      const parts = item.split(',');
      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed) result.push(trimmed);
      }
    } else {
      const trimmed = item.trim();
      if (trimmed) result.push(trimmed);
    }
  }

  return result;
};

/**
 * Parses raw attribute input (a JSON string or attribute map object) into a normalized
 * `Record<string, string[]>` map where each category's values are normalized via
 * {@link normalizeArrayInput}.
 *
 * @param rawAttrs - JSON string or attribute map object.
 * @returns Normalized map of attribute categories to string arrays (empty object for invalid input).
 */
export const parseAttributesInput = (rawAttrs: unknown): Record<string, string[]> => {
  const result: Record<string, string[]> = {};
  if (!rawAttrs) return result;

  let parsed = rawAttrs;
  if (typeof rawAttrs === 'string') {
    parsed = parseJsonSafe(rawAttrs);
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    for (const key of Object.keys(parsed as Record<string, unknown>)) {
      result[key] = normalizeArrayInput((parsed as Record<string, unknown>)[key]);
    }
  }
  return result;
};

/**
 * Evaluates whether a rule's optional `context_attribute` / `context_value` condition is
 * satisfied by `contextProfile`.
 *
 * Returns `true` if the rule has no context condition, and `false` if `contextProfile` is
 * `undefined` when a context condition is present. Context attribute values are expanded via
 * {@link getExpandedDesired} before token matching.
 *
 * @param rule - Rule whose context condition is being checked.
 * @param contextProfile - Normalized attribute map of the profile providing context.
 * @param rules - Active ruleset used to expand context attribute values. Defaults to `[]`.
 * @returns `true` if the rule's context condition is met (or absent).
 */
export const matchesContext = (
  rule: Rule,
  contextProfile: Record<string, string[]> | undefined,
  rules: Rule[] = []
): boolean => {
  if (!rule.context_attribute || !rule.context_value) return true;
  if (!contextProfile) return false;

  const ctxVals = contextProfile[rule.context_attribute] || [];
  const expandedCtxVals = getExpandedDesired(ctxVals, rule.context_attribute, rules, undefined);
  return expandedCtxVals.some((v) => hasToken(v, rule.context_value!));
};

/**
 * Expands a list of desired or attribute values for a given category using matching same-category
 * `expansion` rules (synonyms and variants).
 *
 * @param desiredVals - Raw attribute values for `category`.
 * @param category - Attribute category name (e.g., `'gender'`, `'role'`).
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @param contextProfile - Optional normalized profile used to evaluate contextual expansion rules.
 * @returns Deduplicated array of normalized lowercase values including originals and expansions.
 */
export const getExpandedDesired = (
  desiredVals: string[],
  category: string,
  rules: Rule[] = [],
  contextProfile: Record<string, string[]> | undefined = undefined
): string[] => {
  const result = new Set(desiredVals.map(normalizeToken));
  const expandRules = getRuleIndex(rules).expansionByCategory.get(category) || [];

  const parsedTargets = expandRules.map(getParsedTargets);

  for (const val of desiredVals) {
    for (const [i, rule] of expandRules.entries()) {
      if (!hasToken(val, rule.trigger_value)) continue;
      if (contextProfile !== undefined && !matchesContext(rule, contextProfile, rules)) continue;

      const targets = parsedTargets[i];
      for (const target of targets) {
        if (target) result.add(target);
      }
    }
  }
  return Array.from(result);
};

/**
 * Identifies mutually exclusive attribute conflicts in `attributes` based on `exclusion` rules.
 *
 * Each attribute category is first expanded via {@link getExpandedDesired} (using `attributes`
 * as the context profile). Supports comma-separated trigger, target, and context values.
 *
 * @param attributes - Normalized attribute map to check for conflicts.
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @returns Array of {@link Conflict} objects describing every triggered exclusion rule.
 */
export const getExclusionConflicts = (
  attributes: Record<string, string[]>,
  rules: Rule[] = []
): Conflict[] => {
  const conflicts: Conflict[] = [];
  const expandedAttrs: Record<string, string[]> = {};
  for (const key of Object.keys(attributes)) {
    const vals = attributes[key] || [];
    expandedAttrs[key] = getExpandedDesired(vals, key, rules, attributes);
  }

  const exclusionRules = getRuleIndex(rules).exclusion;

  for (const rule of exclusionRules) {
    const triggerTokens = getParsedTriggers(rule);
    const targetTokens = getParsedTargets(rule);

    const hasTrigger = triggerTokens.some((token) =>
      expandedAttrs[rule.trigger_attribute]?.some((attrVal) => hasToken(attrVal, token))
    );

    let hasContext = true;
    if (rule.context_attribute && rule.context_value) {
      const ctxAttr = rule.context_attribute;
      const contextTokens = rule.context_value
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      hasContext = contextTokens.some((token) =>
        expandedAttrs[ctxAttr]?.some((attrVal: string) => hasToken(attrVal, token))
      );
    }

    const hasTarget = targetTokens.some((token) =>
      expandedAttrs[rule.target_attribute]?.some((attrVal: string) => hasToken(attrVal, token))
    );

    if (hasTrigger && hasContext && hasTarget) {
      conflicts.push({
        rule_id: rule.id,
        trigger_attribute: rule.trigger_attribute,
        trigger_value: rule.trigger_value,
        context_attribute: rule.context_attribute || null,
        context_value: rule.context_value || null,
        target_attribute: rule.target_attribute,
        target_value: rule.target_value,
        message: `"${rule.trigger_value}" and "${rule.target_value}" are mutually exclusive.`,
      });
    }
  }

  return conflicts;
};

/**
 * Evaluates whether a rule's trigger and optional context conditions match `userAttributes`.
 *
 * Short-circuits when the trigger does not match. Context values are expanded via
 * {@link getExpandedDesired} before token matching.
 *
 * @param rule - Rule to evaluate.
 * @param userAttributes - Normalized attribute map of the user.
 * @param rules - Active ruleset used for context expansion. Defaults to `[]`.
 * @returns `true` if both trigger and optional context conditions match.
 */
export const evaluateRuleConditions = (
  rule: Rule,
  userAttributes: Record<string, string[]>,
  rules: Rule[] = []
): boolean => {
  const triggerVals = userAttributes[rule.trigger_attribute] || [];
  const triggerMatch = triggerVals.some((v) => hasToken(v, rule.trigger_value));

  // ⚡ OPTIMIZATION: Short-circuit evaluation
  // If the trigger does not match, there's no need to evaluate the context.
  // Evaluating rule contexts via `getExpandedDesired` is computationally expensive.
  // Early return prevents this when it's already guaranteed to fail.
  if (!triggerMatch) return false;

  let contextMatch = true;
  if (rule.context_attribute && rule.context_value) {
    const ctxVal = rule.context_value;
    const ctxVals = userAttributes[rule.context_attribute] || [];
    const expandedCtxVals = getExpandedDesired(ctxVals, rule.context_attribute, rules);
    contextMatch = expandedCtxVals.some((v) => hasToken(v, ctxVal));
  }

  return contextMatch;
};

/**
 * Enriches a user's attribute values for `targetCategory` by applying matching `enrichment` rules
 * (e.g., implicitly adding `'woman'` to `'gender'` when `'orientation'` contains `'lesbian'`).
 *
 * @param userAttributes - Normalized attribute map of the user.
 * @param targetCategory - Attribute category to enrich.
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @returns Deduplicated array of normalized lowercase attribute values for `targetCategory`.
 */
export const enrichAttributes = (
  userAttributes: Record<string, string[]>,
  targetCategory: string,
  rules: Rule[] = []
): string[] => {
  const enriched = new Set((userAttributes[targetCategory] || []).map(normalizeToken));
  const enrichmentRules = getRuleIndex(rules).enrichmentByTarget.get(targetCategory) || [];

  for (const rule of enrichmentRules) {
    if (evaluateRuleConditions(rule, userAttributes, rules)) {
      enriched.add(rule.target_value.toLowerCase());
    }
  }
  return Array.from(enriched);
};

/**
 * Builds the set of accepted normalized target values for `targetCategory` from all matching
 * `acceptance` rules (supporting comma-separated `target_value` lists).
 *
 * @param userAttributes - Normalized attribute map of the user.
 * @param targetCategory - Attribute category whose accepted values are computed.
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @returns Set of accepted normalized lowercase values for `targetCategory`.
 */
export const buildAcceptedSet = (
  userAttributes: Record<string, string[]>,
  targetCategory: string,
  rules: Rule[] = []
): Set<string> => {
  const accepted = new Set<string>();
  const acceptanceRules = getRuleIndex(rules).acceptanceByTarget.get(targetCategory) || [];

  for (const rule of acceptanceRules) {
    if (evaluateRuleConditions(rule, userAttributes, rules)) {
      const targets = getParsedTargets(rule);
      targets.forEach((t) => accepted.add(t));
    }
  }
  return accepted;
};

/**
 * Applies a single `cross_match` rule bidirectionally to `val`, mutating `result` with any
 * complementary normalized values when `contextProfile` is omitted or satisfies
 * {@link matchesContext}.
 *
 * @param val - Attribute value being cross-matched.
 * @param rule - `cross_match` rule to apply.
 * @param contextProfile - Optional normalized profile used to evaluate contextual rules.
 * @param rules - Active matching rules array used for context evaluation.
 * @param result - Output set populated with matched complementary values.
 */
export const applyCrossRule = (
  val: string,
  rule: Rule,
  contextProfile: Record<string, string[]> | undefined,
  rules: Rule[],
  result: Set<string>
): void => {
  if (contextProfile !== undefined && !matchesContext(rule, contextProfile, rules)) return;
  if (hasToken(val, rule.trigger_value)) {
    const targets = getParsedTargets(rule);
    targets.forEach((t) => result.add(t));
  }
  if (getParsedTargets(rule).some((t) => hasToken(val, t))) {
    result.add(rule.trigger_value.toLowerCase());
  }
};

/**
 * Computes complementary values for `desiredVals` in `category` using all matching same-category
 * `cross_match` rules.
 *
 * @param desiredVals - Attribute values to cross-match.
 * @param category - Attribute category name (e.g., `'role'`).
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @param contextProfile - Optional normalized profile used to evaluate contextual rules.
 * @returns Deduplicated array of complementary normalized lowercase values.
 */
export const getCrossMatchedDesired = (
  desiredVals: string[],
  category: string,
  rules: Rule[] = [],
  contextProfile: Record<string, string[]> | undefined = undefined
): string[] => {
  const result = new Set<string>();
  const crossRules = getRuleIndex(rules).crossMatchByCategory.get(category) || [];

  for (const val of desiredVals) {
    for (const rule of crossRules) {
      applyCrossRule(val, rule, contextProfile, rules, result);
    }
  }
  return Array.from(result);
};

/**
 * Checks whether `searcherVals` satisfy `desiredVals` for `category` directly, through
 * `expansion` rules, through bidirectional `cross_match` rules, or through `expansion` rules
 * applied to cross-matched values.
 *
 * Returns `true` when `desiredVals` is empty, and `false` when `searcherVals` is empty while
 * `desiredVals` is non-empty.
 *
 * @param searcherVals - Attribute values held by the searcher/candidate.
 * @param desiredVals - Attribute values desired by the counterpart.
 * @param category - Attribute category name.
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @param contextProfile - Optional normalized profile used to evaluate contextual rules.
 * @returns `true` if at least one desired (or expanded/cross-matched) value matches `searcherVals`.
 */
export const matchesAttribute = (
  searcherVals: string[],
  desiredVals: string[],
  category: string,
  rules: Rule[] = [],
  contextProfile: Record<string, string[]> | undefined = undefined
): boolean => {
  if (!desiredVals || desiredVals.length === 0) return true;
  if (!searcherVals || searcherVals.length === 0) return false;

  const normalizedSearcher = new Set(searcherVals.map(normalizeToken));
  const expandRules = getRuleIndex(rules).expansionByCategory.get(category) || [];
  const crossRules = getRuleIndex(rules).crossMatchByCategory.get(category) || [];

  const crossMatchedDesired = new Set<string>();
  const seenTargets = new Set<string>();

  // Layer 0: Original desired values
  for (const val of desiredVals) {
    const normalizedVal = normalizeToken(val);
    if (normalizedSearcher.has(normalizedVal)) return true;
    seenTargets.add(normalizedVal);
  }

  // Evaluate inlined expansion rules
  for (const val of desiredVals) {
    for (const rule of expandRules) {
      if (hasToken(val, rule.trigger_value)) {
        if (contextProfile !== undefined && !matchesContext(rule, contextProfile, rules)) {
          continue;
        }
        const targets = getParsedTargets(rule);
        for (const t of targets) {
          if (normalizedSearcher.has(t)) return true;
          seenTargets.add(t);
        }
      }
    }

    for (const rule of crossRules) {
      applyCrossRule(val, rule, contextProfile, rules, crossMatchedDesired);
    }
  }

  for (const val of crossMatchedDesired) {
    if (normalizedSearcher.has(val)) return true;
    seenTargets.add(val);

    for (const rule of expandRules) {
      if (hasToken(val, rule.trigger_value)) {
        if (contextProfile !== undefined && !matchesContext(rule, contextProfile, rules)) {
          continue;
        }
        const targets = getParsedTargets(rule);
        for (const t of targets) {
          if (normalizedSearcher.has(t)) return true;
          seenTargets.add(t);
        }
      }
    }
  }

  return false;
};

/**
 * Evaluates whether `searcherAttributes` implicitly accept `desiredValues` for `targetCategory`
 * via `acceptance` rules.
 *
 * Returns `true` when `desiredValues` is empty or when no `acceptance` rules exist for
 * `targetCategory`. Otherwise, builds the accepted set via {@link buildAcceptedSet} and verifies
 * compatibility via {@link matchesAttribute}.
 *
 * @param searcherAttributes - Normalized attribute map of the evaluating profile.
 * @param desiredValues - Attribute values of the counterpart in `targetCategory`. Defaults to `[]`.
 * @param targetCategory - Attribute category being evaluated.
 * @param rules - Active matching rules array. Defaults to `[]`.
 * @returns `true` if `searcherAttributes` implicitly accept `desiredValues`.
 */
export const matchesImplicitPreference = (
  searcherAttributes: Record<string, string[]>,
  desiredValues: string[] = [],
  targetCategory: string,
  rules: Rule[] = []
): boolean => {
  if (!desiredValues || desiredValues.length === 0) return true;

  const acceptanceRules = rules.filter(
    (r) => r.rule_type === 'acceptance' && r.target_attribute === targetCategory
  );
  if (acceptanceRules.length === 0) return true;

  const accepted = buildAcceptedSet(searcherAttributes, targetCategory, rules);
  if (accepted.size === 0) return false;

  return matchesAttribute(Array.from(accepted), desiredValues, targetCategory, rules);
};

/**
 * Evaluates bidirectional identity compatibility between a wish and a searcher profile.
 *
 * Parses and enriches both profiles using `enrichment` rules, then verifies across every relevant
 * category that the searcher implicitly accepts the creator's attributes and that the creator
 * accepts the searcher's attributes (via explicit `desired_attributes` when provided, or implicit
 * `acceptance` preferences otherwise).
 *
 * @param wish - The wish object containing `creator_attributes` and `desired_attributes`.
 * @param searcher - The user profile searching or viewing wishes.
 * @param rules - Dynamic matching rules array (`expansion`, `enrichment`, `acceptance`, `exclusion`, `cross_match`). Defaults to `[]`.
 * @returns `true` if creator and searcher are mutually compatible under the rule set.
 */
export const isCompatible = (wish: Wish, searcher: UserProfile, rules: Rule[] = []): boolean => {
  const creatorProfileRaw =
    typeof wish.creator_attributes === 'string'
      ? parseJsonSafe(wish.creator_attributes)
      : wish.creator_attributes || {};

  const desiredProfileRaw =
    typeof wish.desired_attributes === 'string'
      ? parseJsonSafe(wish.desired_attributes)
      : wish.desired_attributes || {};

  const searcherProfileRaw =
    typeof searcher.identity_attributes === 'string'
      ? parseJsonSafe(searcher.identity_attributes)
      : searcher.identity_attributes || {};

  const creatorParsed: Record<string, string[]> = {};
  for (const key of Object.keys(creatorProfileRaw)) {
    creatorParsed[key] = normalizeArrayInput(creatorProfileRaw[key]);
  }

  const desiredParsed: Record<string, string[]> = {};
  for (const key of Object.keys(desiredProfileRaw)) {
    desiredParsed[key] = normalizeArrayInput(desiredProfileRaw[key]);
  }

  const searcherParsed: Record<string, string[]> = {};
  for (const key of Object.keys(searcherProfileRaw)) {
    searcherParsed[key] = normalizeArrayInput(searcherProfileRaw[key]);
  }

  const creatorProfile: Record<string, string[]> = {};
  for (const key of Object.keys(creatorParsed)) {
    creatorProfile[key] = enrichAttributes(creatorParsed, key, rules);
  }

  const searcherProfile: Record<string, string[]> = {};
  for (const key of Object.keys(searcherParsed)) {
    searcherProfile[key] = enrichAttributes(searcherParsed, key, rules);
  }

  const allCategories = new Set<string>([
    ...Object.keys(creatorProfile),
    ...Object.keys(desiredParsed),
    ...Object.keys(searcherProfile),
    ...rules.map((r) => r.target_attribute).filter(Boolean),
  ]);

  for (const cat of allCategories) {
    // 1. Does searcher accept creator's attributes for category `cat`?
    const creatorVals = creatorProfile[cat] || [];
    if (!matchesImplicitPreference(searcherProfile, creatorVals, cat, rules)) {
      return false;
    }

    // 2. Does creator accept searcher's attributes for category `cat`?
    const desiredVals = desiredParsed[cat] || [];
    if (desiredVals.length > 0) {
      if (!matchesAttribute(searcherProfile[cat] || [], desiredVals, cat, rules, searcherProfile)) {
        return false;
      }
    } else {
      const searcherVals = searcherProfile[cat] || [];
      if (!matchesImplicitPreference(creatorProfile, searcherVals, cat, rules)) {
        return false;
      }
    }
  }

  return true;
};
