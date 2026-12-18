import {
  Rule,
  RuleType,
  ValidateRulesetOptions,
  ValidationIssue,
  ValidationIssueCode,
  ValidationResult,
  ValidationSeverity,
} from './types.js';

const VALID_RULE_TYPES = new Set<RuleType>([
  'expansion',
  'enrichment',
  'acceptance',
  'exclusion',
  'cross_match',
]);

interface NormalizedRule {
  index: number;
  id: number | string | undefined;
  ruleType: RuleType;
  triggerAttr: string;
  targetAttr: string;
  triggerTokens: string[];
  targetTokens: string[];
  triggerSet: Set<string>;
  targetSet: Set<string>;
  contextAttr: string;
  contextTokens: string[];
  contextSet: Set<string>;
  hasCompleteContext: boolean;
}

const normalizeAttr = (value: unknown): string =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const parseTokens = (value: unknown): string[] => {
  if (typeof value !== 'string') return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of value.split(',')) {
    const token = part.trim().toLowerCase();
    if (token && !seen.has(token)) {
      seen.add(token);
      result.push(token);
    }
  }
  return result;
};

const setsIntersect = (a: Set<string>, b: Set<string>): boolean => {
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const item of smaller) {
    if (larger.has(item)) return true;
  }
  return false;
};

const contextsAreCompatible = (a: NormalizedRule, b: NormalizedRule): boolean => {
  if (!a.hasCompleteContext || !b.hasCompleteContext) return true;
  if (a.contextAttr !== b.contextAttr) return true;
  return setsIntersect(a.contextSet, b.contextSet);
};

const sortIds = (ids: Iterable<number | string>): (number | string)[] => {
  const unique = Array.from(new Set(ids));
  return unique.sort((a, b) => compareStrings(String(a), String(b)));
};

const sortIndices = (indices: Iterable<number>): number[] =>
  Array.from(new Set(indices)).sort((a, b) => a - b);

const compareNumberArrays = (a: number[], b: number[]): number => {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
};

const compareStrings = (a: string, b: string): number => {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
};

const sortIssues = (issues: ValidationIssue[]): void => {
  issues.sort((a, b) => {
    const codeCmp = compareStrings(a.code, b.code);
    if (codeCmp !== 0) return codeCmp;
    const idxCmp = compareNumberArrays(a.ruleIndices, b.ruleIndices);
    if (idxCmp !== 0) return idxCmp;
    const attrCmp = compareStrings(a.attribute ?? '', b.attribute ?? '');
    if (attrCmp !== 0) return attrCmp;
    return compareStrings(a.message, b.message);
  });
};

const buildCanonicalCycle = (cycle: string[]): string[] => {
  if (cycle.length <= 1) return cycle;
  let minIdx = 0;
  for (let i = 1; i < cycle.length; i++) {
    if (compareStrings(cycle[i], cycle[minIdx]) < 0) {
      minIdx = i;
    }
  }
  return [...cycle.slice(minIdx), ...cycle.slice(0, minIdx)];
};

const addNormalizedTerms = (termSet: Set<string>, rawTerms: Iterable<string> | undefined): void => {
  if (!rawTerms) return;
  for (const rawTerm of rawTerms) {
    if (typeof rawTerm !== 'string') continue;
    const token = rawTerm.trim().toLowerCase();
    if (token) termSet.add(token);
  }
};

const buildKnownTermsMap = (
  knownTerms: ValidateRulesetOptions['knownTerms']
): Map<string, Set<string>> | null => {
  if (!knownTerms) return null;
  const map = new Map<string, Set<string>>();
  const entries: Iterable<[string, Iterable<string>]> =
    knownTerms instanceof Map ? knownTerms.entries() : Object.entries(knownTerms);

  for (const [rawAttr, rawTerms] of entries) {
    const attr = normalizeAttr(rawAttr);
    if (!attr) continue;
    let termSet = map.get(attr);
    if (!termSet) {
      termSet = new Set<string>();
      map.set(attr, termSet);
    }
    addNormalizedTerms(termSet, rawTerms);
  }
  return map;
};

const buildKnownAttributesSet = (
  knownAttributes: ValidateRulesetOptions['knownAttributes']
): Set<string> | null => {
  if (!knownAttributes) return null;
  const set = new Set<string>();
  for (const rawAttr of knownAttributes) {
    const attr = normalizeAttr(rawAttr);
    if (attr) set.add(attr);
  }
  return set;
};

const formatRuleRef = (rule: NormalizedRule): string =>
  rule.id !== undefined ? `#${String(rule.id)}` : `[index ${rule.index}]`;

const formatRuleLabel = (ruleId: number | string | undefined, index: number): string =>
  ruleId !== undefined ? `#${String(ruleId)}` : `at index ${index}`;

type IssuePusher = (issue: ValidationIssue) => void;

const checkCrossCategoryRule = (
  ruleType: RuleType,
  triggerAttr: string,
  targetAttr: string,
  ruleLabel: string,
  ruleIds: (number | string)[],
  index: number,
  pushIssue: IssuePusher
): void => {
  if (ruleType === 'expansion' && triggerAttr !== targetAttr) {
    pushIssue({
      code: 'CROSS_CATEGORY_EXPANSION',
      severity: 'error',
      message: `Expansion rule ${ruleLabel} has mismatched attributes ("${triggerAttr}" -> "${targetAttr}"); expansion rules must share the same attribute.`,
      ruleIds,
      ruleIndices: [index],
    });
  }

  if (ruleType === 'cross_match' && triggerAttr !== targetAttr) {
    pushIssue({
      code: 'CROSS_CATEGORY_CROSS_MATCH',
      severity: 'error',
      message: `Cross-match rule ${ruleLabel} has mismatched attributes ("${triggerAttr}" <-> "${targetAttr}"); cross_match rules must share the same attribute.`,
      ruleIds,
      ruleIndices: [index],
    });
  }
};

const validateSingleRule = (
  raw: Rule,
  index: number,
  pushIssue: IssuePusher
): NormalizedRule | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    pushIssue({
      code: 'MALFORMED_RULE',
      severity: 'error',
      message: `Rule at index ${index} is not a valid object.`,
      ruleIds: [],
      ruleIndices: [index],
    });
    return null;
  }

  const ruleId = raw.id ?? undefined;
  const ruleIds = ruleId !== undefined ? [ruleId] : [];
  const ruleLabel = formatRuleLabel(ruleId, index);

  if (!VALID_RULE_TYPES.has(raw.rule_type)) {
    pushIssue({
      code: 'MALFORMED_RULE',
      severity: 'error',
      message: `Rule ${ruleLabel} has invalid rule_type "${String(raw.rule_type)}".`,
      ruleIds,
      ruleIndices: [index],
    });
    return null;
  }

  const triggerAttr = normalizeAttr(raw.trigger_attribute);
  const targetAttr = normalizeAttr(raw.target_attribute);
  const triggerTokens = parseTokens(raw.trigger_value);
  const targetTokens = parseTokens(raw.target_value);
  const contextAttr = normalizeAttr(raw.context_attribute);
  const contextTokens = parseTokens(raw.context_value);

  const hasContextAttr = contextAttr.length > 0;
  const hasContextVal = contextTokens.length > 0;
  const hasCompleteContext = hasContextAttr && hasContextVal;

  if (hasContextAttr !== hasContextVal) {
    pushIssue({
      code: 'INCOMPLETE_CONTEXT',
      severity: 'warning',
      message: `Rule ${ruleLabel} has an incomplete context (both context_attribute and context_value are required).`,
      ruleIds,
      ruleIndices: [index],
    });
  }

  if (!triggerAttr || !targetAttr || triggerTokens.length === 0 || targetTokens.length === 0) {
    pushIssue({
      code: 'EMPTY_RULE',
      severity: 'error',
      message: `Rule ${ruleLabel} is missing required trigger or target attribute/value.`,
      ruleIds,
      ruleIndices: [index],
    });
    return null;
  }

  checkCrossCategoryRule(
    raw.rule_type,
    triggerAttr,
    targetAttr,
    ruleLabel,
    ruleIds,
    index,
    pushIssue
  );

  const ctxTokens = hasCompleteContext ? contextTokens : [];
  return {
    index,
    id: ruleId,
    ruleType: raw.rule_type,
    triggerAttr,
    targetAttr,
    triggerTokens,
    targetTokens,
    triggerSet: new Set(triggerTokens),
    targetSet: new Set(targetTokens),
    contextAttr: hasCompleteContext ? contextAttr : '',
    contextTokens: ctxTokens,
    contextSet: new Set(ctxTokens),
    hasCompleteContext,
  };
};

const validateAndNormalizeRules = (
  rules: Rule[],
  pushIssue: IssuePusher
): { normalizedRules: NormalizedRule[]; ruleByIndex: Map<number, NormalizedRule> } => {
  const normalizedRules: NormalizedRule[] = [];
  const ruleByIndex = new Map<number, NormalizedRule>();

  for (let i = 0; i < rules.length; i++) {
    const norm = validateSingleRule(rules[i], i, pushIssue);
    if (norm) {
      normalizedRules.push(norm);
      ruleByIndex.set(i, norm);
    }
  }

  return { normalizedRules, ruleByIndex };
};

const detectDuplicateRules = (normalizedRules: NormalizedRule[], pushIssue: IssuePusher): void => {
  const duplicateGroups = new Map<string, NormalizedRule[]>();
  for (const rule of normalizedRules) {
    const trigKey = [...rule.triggerTokens].sort(compareStrings).join(',');
    const targKey = [...rule.targetTokens].sort(compareStrings).join(',');
    const ctxKey = rule.hasCompleteContext
      ? `${rule.contextAttr}:${[...rule.contextTokens].sort(compareStrings).join(',')}`
      : '';

    let signature: string;
    if (rule.ruleType === 'cross_match' && rule.triggerAttr === rule.targetAttr) {
      const [first, second] = [trigKey, targKey].sort(compareStrings);
      signature = `${rule.ruleType}|${rule.triggerAttr}|${first}|${second}|${ctxKey}`;
    } else {
      signature = `${rule.ruleType}|${rule.triggerAttr}:${trigKey}|${rule.targetAttr}:${targKey}|${ctxKey}`;
    }

    const group = duplicateGroups.get(signature) ?? [];
    group.push(rule);
    duplicateGroups.set(signature, group);
  }

  for (const group of duplicateGroups.values()) {
    if (group.length > 1) {
      const ruleIndices = sortIndices(group.map((r) => r.index));
      const ruleIds = sortIds(
        group.map((r) => r.id).filter((id): id is number | string => id !== undefined)
      );
      const sortedRefs = group.map(formatRuleRef).sort(compareStrings);
      pushIssue({
        code: 'DUPLICATE_RULE',
        severity: 'warning',
        message: `Duplicate ${group[0].ruleType} rule detected across ${sortedRefs.join(', ')}.`,
        ruleIds,
        ruleIndices,
      });
    }
  }
};

type ExpansionGraph = Map<string, Map<string, Set<number>>>;

interface ExpansionDfsState {
  category: string;
  graph: ExpansionGraph;
  ruleByIndex: Map<number, NormalizedRule>;
  color: Map<string, number>;
  stack: string[];
  seenCycleKeys: Set<string>;
  pushIssue: IssuePusher;
}

const addExpansionEdge = (graph: ExpansionGraph, u: string, v: string, ruleIndex: number): void => {
  let neighbors = graph.get(u);
  if (!neighbors) {
    neighbors = new Map();
    graph.set(u, neighbors);
  }
  let edgeRules = neighbors.get(v);
  if (!edgeRules) {
    edgeRules = new Set();
    neighbors.set(v, edgeRules);
  }
  edgeRules.add(ruleIndex);
};

const buildExpansionGraphs = (normalizedRules: NormalizedRule[]): Map<string, ExpansionGraph> => {
  const expansionGraphs = new Map<string, ExpansionGraph>();
  for (const rule of normalizedRules) {
    if (rule.ruleType !== 'expansion' || rule.triggerAttr !== rule.targetAttr) continue;
    let graph = expansionGraphs.get(rule.triggerAttr);
    if (!graph) {
      graph = new Map();
      expansionGraphs.set(rule.triggerAttr, graph);
    }
    for (const u of rule.triggerTokens) {
      for (const v of rule.targetTokens) {
        addExpansionEdge(graph, u, v, rule.index);
      }
    }
  }
  return expansionGraphs;
};

const collectSortedGraphNodes = (graph: ExpansionGraph): string[] => {
  const allNodesSet = new Set<string>();
  for (const [u, neighbors] of graph.entries()) {
    allNodesSet.add(u);
    for (const v of neighbors.keys()) {
      allNodesSet.add(v);
    }
  }
  return Array.from(allNodesSet).sort(compareStrings);
};

const detectSelfLoops = (
  category: string,
  sortedNodes: string[],
  graph: ExpansionGraph,
  ruleByIndex: Map<number, NormalizedRule>,
  pushIssue: IssuePusher
): void => {
  for (const u of sortedNodes) {
    const selfIndices = graph.get(u)?.get(u);
    if (selfIndices && selfIndices.size > 0) {
      const ruleIndices = sortIndices(selfIndices);
      const ruleIds = sortIds(
        ruleIndices
          .map((idx) => ruleByIndex.get(idx)?.id)
          .filter((id): id is number | string => id !== undefined)
      );
      pushIssue({
        code: 'EXPANSION_SELF_LOOP',
        severity: 'error',
        message: `Expansion self-loop detected in "${category}" for term "${u}".`,
        ruleIds,
        ruleIndices,
        attribute: category,
        terms: [u],
      });
    }
  }
};

const recordCycleIssue = (rawCycle: string[], state: ExpansionDfsState): void => {
  const canonical = buildCanonicalCycle(rawCycle);
  const cycleKey = `${state.category}:${canonical.join('->')}`;
  if (state.seenCycleKeys.has(cycleKey)) return;
  state.seenCycleKeys.add(cycleKey);

  const cycleRuleIndices = new Set<number>();
  for (let k = 0; k < rawCycle.length; k++) {
    const from = rawCycle[k];
    const to = rawCycle[(k + 1) % rawCycle.length];
    const edgeSet = state.graph.get(from)?.get(to);
    if (edgeSet) {
      for (const idx of edgeSet) cycleRuleIndices.add(idx);
    }
  }

  const ruleIndices = sortIndices(cycleRuleIndices);
  const ruleIds = sortIds(
    ruleIndices
      .map((idx) => state.ruleByIndex.get(idx)?.id)
      .filter((id): id is number | string => id !== undefined)
  );
  const displayPath = [...canonical, canonical[0]].join(' -> ');
  state.pushIssue({
    code: 'EXPANSION_CYCLE',
    severity: 'error',
    message: `Expansion cycle detected in "${state.category}": ${displayPath}.`,
    ruleIds,
    ruleIndices,
    attribute: state.category,
    terms: [...canonical].sort(compareStrings),
  });
};

const dfsStep = (u: string, state: ExpansionDfsState): void => {
  state.color.set(u, 1);
  state.stack.push(u);

  const neighborsMap = state.graph.get(u);
  if (neighborsMap) {
    const neighbors = Array.from(neighborsMap.keys()).sort(compareStrings);
    for (const v of neighbors) {
      if (u === v) continue;
      const vColor = state.color.get(v) ?? 0;
      if (vColor === 1) {
        const startIdx = state.stack.indexOf(v);
        recordCycleIssue(state.stack.slice(startIdx), state);
      } else if (vColor === 0) {
        dfsStep(v, state);
      }
    }
  }

  state.stack.pop();
  state.color.set(u, 2);
};

const detectExpansionCycles = (
  normalizedRules: NormalizedRule[],
  ruleByIndex: Map<number, NormalizedRule>,
  pushIssue: IssuePusher
): void => {
  const expansionGraphs = buildExpansionGraphs(normalizedRules);
  const sortedCategories = Array.from(expansionGraphs.keys()).sort(compareStrings);

  for (const category of sortedCategories) {
    const graph = expansionGraphs.get(category)!;
    const sortedNodes = collectSortedGraphNodes(graph);

    detectSelfLoops(category, sortedNodes, graph, ruleByIndex, pushIssue);

    // 3-color DFS: 0 = white (unvisited), 1 = gray (visiting), 2 = black (visited)
    const state: ExpansionDfsState = {
      category,
      graph,
      ruleByIndex,
      color: new Map<string, number>(),
      stack: [],
      seenCycleKeys: new Set<string>(),
      pushIssue,
    };

    for (const node of sortedNodes) {
      if ((state.color.get(node) ?? 0) === 0) {
        dfsStep(node, state);
      }
    }
  }
};

const getExclusionContradictionCode = (ruleType: RuleType): ValidationIssueCode | null => {
  switch (ruleType) {
    case 'cross_match':
      return 'EXCLUSION_CROSS_MATCH_CONTRADICTION';
    case 'acceptance':
      return 'EXCLUSION_ACCEPTANCE_CONTRADICTION';
    case 'enrichment':
      return 'EXCLUSION_ENRICHMENT_CONTRADICTION';
    case 'expansion':
      return 'EXCLUSION_EXPANSION_CONTRADICTION';
    default:
      return null;
  }
};

const checkExclusionSelfContradiction = (ex: NormalizedRule, pushIssue: IssuePusher): void => {
  if (ex.triggerAttr === ex.targetAttr && setsIntersect(ex.triggerSet, ex.targetSet)) {
    const overlapping = [...ex.triggerSet].filter((t) => ex.targetSet.has(t)).sort(compareStrings);
    const ruleIds = ex.id !== undefined ? [ex.id] : [];
    pushIssue({
      code: 'EXCLUSION_SELF_CONTRADICTION',
      severity: 'error',
      message: `Exclusion rule ${formatRuleRef(ex)} excludes term(s) [${overlapping.join(', ')}] in "${ex.triggerAttr}" against themselves.`,
      ruleIds,
      ruleIndices: [ex.index],
      attribute: ex.triggerAttr,
      terms: overlapping,
    });
  }
};

const checkExclusionPair = (
  ex: NormalizedRule,
  other: NormalizedRule,
  pushIssue: IssuePusher
): void => {
  if (!contextsAreCompatible(ex, other)) return;
  if (other.ruleType === 'cross_match' && other.triggerAttr !== other.targetAttr) return;
  if (other.ruleType === 'expansion' && other.triggerAttr !== other.targetAttr) return;

  const forwardMatch =
    ex.triggerAttr === other.triggerAttr &&
    ex.targetAttr === other.targetAttr &&
    setsIntersect(ex.triggerSet, other.triggerSet) &&
    setsIntersect(ex.targetSet, other.targetSet);

  const reverseMatch =
    ex.triggerAttr === other.targetAttr &&
    ex.targetAttr === other.triggerAttr &&
    setsIntersect(ex.triggerSet, other.targetSet) &&
    setsIntersect(ex.targetSet, other.triggerSet);

  if (!forwardMatch && !reverseMatch) return;

  const code = getExclusionContradictionCode(other.ruleType);
  if (!code) return;

  const ruleIndices = sortIndices([ex.index, other.index]);
  const ruleIds = sortIds(
    [ex.id, other.id].filter((id): id is number | string => id !== undefined)
  );

  pushIssue({
    code,
    severity: 'error',
    message: `Exclusion rule ${formatRuleRef(ex)} contradicts ${other.ruleType} rule ${formatRuleRef(other)}.`,
    ruleIds,
    ruleIndices,
  });
};

const detectExclusionContradictions = (
  normalizedRules: NormalizedRule[],
  pushIssue: IssuePusher
): void => {
  const exclusions = normalizedRules.filter((r) => r.ruleType === 'exclusion');
  const nonExclusions = normalizedRules.filter((r) => r.ruleType !== 'exclusion');

  for (const ex of exclusions) {
    checkExclusionSelfContradiction(ex, pushIssue);
    for (const other of nonExclusions) {
      checkExclusionPair(ex, other, pushIssue);
    }
  }
};

const checkOrphanAttributes = (
  rule: NormalizedRule,
  ruleIds: (number | string)[],
  knownAttrs: Set<string>,
  orphanSeverity: ValidationSeverity,
  pushIssue: IssuePusher
): void => {
  const referencedAttrs = new Set<string>([rule.triggerAttr, rule.targetAttr]);
  if (rule.hasCompleteContext) referencedAttrs.add(rule.contextAttr);

  const sortedAttrs = Array.from(referencedAttrs).sort(compareStrings);
  for (const attr of sortedAttrs) {
    if (!knownAttrs.has(attr)) {
      pushIssue({
        code: 'ORPHAN_ATTRIBUTE',
        severity: orphanSeverity,
        message: `Rule ${formatRuleRef(rule)} references unknown attribute "${attr}".`,
        ruleIds,
        ruleIndices: [rule.index],
        attribute: attr,
      });
    }
  }
};

const collectUnknownTerms = (
  attr: string,
  tokens: string[],
  knownTerms: Map<string, Set<string>>,
  unknownByAttr: Map<string, Set<string>>
): void => {
  const validTerms = knownTerms.get(attr);
  if (!validTerms) return;
  for (const token of tokens) {
    if (!validTerms.has(token)) {
      let set = unknownByAttr.get(attr);
      if (!set) {
        set = new Set<string>();
        unknownByAttr.set(attr, set);
      }
      set.add(token);
    }
  }
};

const checkOrphanTerms = (
  rule: NormalizedRule,
  ruleIds: (number | string)[],
  knownTerms: Map<string, Set<string>>,
  orphanSeverity: ValidationSeverity,
  pushIssue: IssuePusher
): void => {
  const unknownByAttr = new Map<string, Set<string>>();

  collectUnknownTerms(rule.triggerAttr, rule.triggerTokens, knownTerms, unknownByAttr);
  collectUnknownTerms(rule.targetAttr, rule.targetTokens, knownTerms, unknownByAttr);
  if (rule.hasCompleteContext) {
    collectUnknownTerms(rule.contextAttr, rule.contextTokens, knownTerms, unknownByAttr);
  }

  const sortedAttrs = Array.from(unknownByAttr.keys()).sort(compareStrings);
  for (const attr of sortedAttrs) {
    const terms = Array.from(unknownByAttr.get(attr)!).sort(compareStrings);
    pushIssue({
      code: 'ORPHAN_TERM',
      severity: orphanSeverity,
      message: `Rule ${formatRuleRef(rule)} references unknown term(s) [${terms.join(', ')}] for attribute "${attr}".`,
      ruleIds,
      ruleIndices: [rule.index],
      attribute: attr,
      terms,
    });
  }
};

const detectOrphanReferences = (
  normalizedRules: NormalizedRule[],
  options: ValidateRulesetOptions,
  pushIssue: IssuePusher
): void => {
  const knownAttrs = buildKnownAttributesSet(options.knownAttributes);
  const knownTerms = buildKnownTermsMap(options.knownTerms);
  const orphanSeverity: ValidationSeverity = options.strictOrphans ? 'error' : 'warning';

  if (!knownAttrs && !knownTerms) return;

  for (const rule of normalizedRules) {
    const ruleIds = rule.id !== undefined ? [rule.id] : [];
    if (knownAttrs) {
      checkOrphanAttributes(rule, ruleIds, knownAttrs, orphanSeverity, pushIssue);
    }
    if (knownTerms) {
      checkOrphanTerms(rule, ruleIds, knownTerms, orphanSeverity, pushIssue);
    }
  }
};

/**
 * Pure, synchronous, deterministic rule-graph linter for `@wishboards/matching-engine`.
 *
 * Inspects a ruleset for structural defects (`MALFORMED_RULE`, `EMPTY_RULE`, `INCOMPLETE_CONTEXT`,
 * `CROSS_CATEGORY_EXPANSION`, `CROSS_CATEGORY_CROSS_MATCH`), semantic duplicates
 * (`DUPLICATE_RULE`), expansion self-loops and cycles (`EXPANSION_SELF_LOOP`, `EXPANSION_CYCLE`),
 * exclusion self-contradictions and cross-rule contradictions
 * (`EXCLUSION_SELF_CONTRADICTION`, `EXCLUSION_CROSS_MATCH_CONTRADICTION`,
 * `EXCLUSION_ACCEPTANCE_CONTRADICTION`, `EXCLUSION_ENRICHMENT_CONTRADICTION`,
 * `EXCLUSION_EXPANSION_CONTRADICTION`), and optional orphan attribute/term references
 * (`ORPHAN_ATTRIBUTE`, `ORPHAN_TERM`).
 *
 * Returned `errors` and `warnings` arrays are deterministically sorted by
 * `(code, ruleIndices, attribute, message)`.
 *
 * @param rules - Array of matching rules to validate.
 * @param options - Optional vocabulary and strictness settings for orphan checks. Defaults to `{}`.
 * @returns Deterministic {@link ValidationResult} containing `valid`, `errors`, and `warnings`.
 */
export const validateRuleset = (
  rules: Rule[],
  options: ValidateRulesetOptions = {}
): ValidationResult => {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const pushIssue: IssuePusher = (issue) => {
    if (issue.severity === 'error') {
      errors.push(issue);
    } else {
      warnings.push(issue);
    }
  };

  if (!Array.isArray(rules)) {
    pushIssue({
      code: 'MALFORMED_RULE',
      severity: 'error',
      message: 'Ruleset must be an array.',
      ruleIds: [],
      ruleIndices: [],
    });
    return { valid: false, errors, warnings };
  }

  // 1. Structural & per-rule validation
  const { normalizedRules, ruleByIndex } = validateAndNormalizeRules(rules, pushIssue);

  // 2. Duplicate rule detection
  detectDuplicateRules(normalizedRules, pushIssue);

  // 3. Expansion self-loops and multi-node cycles (per category, 3-color DFS)
  detectExpansionCycles(normalizedRules, ruleByIndex, pushIssue);

  // 4. Exclusion contradictions
  detectExclusionContradictions(normalizedRules, pushIssue);

  // 5. Orphan attribute and term references
  detectOrphanReferences(normalizedRules, options, pushIssue);

  sortIssues(errors);
  sortIssues(warnings);

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
};
