import { describe, it, expect } from 'vitest';
import { validateRuleset } from '../src/index.js';
import type { Rule } from '../src/types.js';
import { createRule } from './helpers/ruleFactory.js';

describe('validateRuleset', () => {
  it('returns valid for an empty ruleset', () => {
    const result = validateRuleset([]);
    expect(result).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it('returns valid for a well-formed ruleset covering all 5 rule types', () => {
    const rules: Rule[] = [
      createRule({
        id: 1,
        rule_type: 'expansion',
        trigger_attribute: 'gender',
        trigger_value: 'non-binary',
        target_attribute: 'gender',
        target_value: 'enby, genderqueer',
      }),
      createRule({
        id: 2,
        rule_type: 'enrichment',
        trigger_attribute: 'orientation',
        trigger_value: 'gay',
        target_attribute: 'gender',
        target_value: 'man',
        context_attribute: 'gender',
        context_value: 'cis man',
      }),
      createRule({
        id: 3,
        rule_type: 'acceptance',
        trigger_attribute: 'orientation',
        trigger_value: 'bisexual',
        target_attribute: 'gender',
        target_value: 'man, woman',
      }),
      createRule({
        id: 4,
        rule_type: 'cross_match',
        trigger_attribute: 'relationship_style',
        trigger_value: 'polyamorous',
        target_attribute: 'relationship_style',
        target_value: 'enm',
      }),
      createRule({
        id: 5,
        rule_type: 'exclusion',
        trigger_attribute: 'relationship_style',
        trigger_value: 'monogamous',
        target_attribute: 'relationship_style',
        target_value: 'polyamorous',
      }),
    ];

    const result = validateRuleset(rules);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  describe('malformed, empty, and incomplete rules', () => {
    it('flags non-array input as MALFORMED_RULE', () => {
      const result = validateRuleset(null as unknown as Rule[]);
      expect(result.valid).toBe(false);
      expect(result.warnings).toEqual([]);
      expect(result.errors).toEqual([
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Ruleset must be an array.',
          ruleIds: [],
          ruleIndices: [],
        },
      ]);
    });

    it('flags null, array, primitive entries, and invalid rule_type (with and without id) as MALFORMED_RULE', () => {
      const rules = [
        null as unknown as Rule,
        [] as unknown as Rule,
        42 as unknown as Rule,
        createRule({
          id: 2,
          rule_type: 'unknown_type' as Rule['rule_type'],
        }),
        createRule({
          id: null as unknown as number,
          rule_type: 'bad_type' as Rule['rule_type'],
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(5);
      expect(result.errors).toEqual([
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Rule at index 0 is not a valid object.',
          ruleIds: [],
          ruleIndices: [0],
        },
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Rule at index 1 is not a valid object.',
          ruleIds: [],
          ruleIndices: [1],
        },
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Rule at index 2 is not a valid object.',
          ruleIds: [],
          ruleIndices: [2],
        },
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Rule #2 has invalid rule_type "unknown_type".',
          ruleIds: [2],
          ruleIndices: [3],
        },
        {
          code: 'MALFORMED_RULE',
          severity: 'error',
          message: 'Rule at index 4 has invalid rule_type "bad_type".',
          ruleIds: [],
          ruleIndices: [4],
        },
      ]);
    });

    it('flags missing trigger or target attributes/values as EMPTY_RULE (with and without id)', () => {
      const rules: Rule[] = [
        createRule({ id: 1, trigger_attribute: '' }),
        createRule({ id: 2, trigger_value: '  ,  ' }),
        createRule({ id: 3, rule_type: 'enrichment', target_attribute: '' }),
        createRule({ id: 4, rule_type: 'acceptance', target_value: '' }),
        createRule({ trigger_value: null as unknown as string }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(5);
      expect(result.errors[0]).toEqual({
        code: 'EMPTY_RULE',
        severity: 'error',
        message: 'Rule #1 is missing required trigger or target attribute/value.',
        ruleIds: [1],
        ruleIndices: [0],
      });
      expect(result.errors[4]).toEqual({
        code: 'EMPTY_RULE',
        severity: 'error',
        message: 'Rule at index 4 is missing required trigger or target attribute/value.',
        ruleIds: [],
        ruleIndices: [4],
      });
    });

    it('flags incomplete context (attribute without value or value without attribute) as warning', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'gay',
          target_attribute: 'gender',
          target_value: 'man',
          context_attribute: 'location',
          context_value: null,
        }),
        createRule({
          rule_type: 'acceptance',
          trigger_attribute: 'orientation',
          trigger_value: 'lesbian',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: '',
          context_value: 'nyc',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'INCOMPLETE_CONTEXT',
          severity: 'warning',
          message:
            'Rule #1 has an incomplete context (both context_attribute and context_value are required).',
          ruleIds: [1],
          ruleIndices: [0],
        },
        {
          code: 'INCOMPLETE_CONTEXT',
          severity: 'warning',
          message:
            'Rule at index 1 has an incomplete context (both context_attribute and context_value are required).',
          ruleIds: [],
          ruleIndices: [1],
        },
      ]);
    });

    it('flags cross-category expansion and cross_match rules as errors (with and without id)', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'straight',
        }),
        createRule({
          id: 2,
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
        createRule({
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'woman',
          target_attribute: 'orientation',
          target_value: 'lesbian',
        }),
        createRule({
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'woman',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'CROSS_CATEGORY_CROSS_MATCH',
          severity: 'error',
          message:
            'Cross-match rule #2 has mismatched attributes ("gender" <-> "orientation"); cross_match rules must share the same attribute.',
          ruleIds: [2],
          ruleIndices: [1],
        },
        {
          code: 'CROSS_CATEGORY_CROSS_MATCH',
          severity: 'error',
          message:
            'Cross-match rule at index 3 has mismatched attributes ("gender" <-> "orientation"); cross_match rules must share the same attribute.',
          ruleIds: [],
          ruleIndices: [3],
        },
        {
          code: 'CROSS_CATEGORY_EXPANSION',
          severity: 'error',
          message:
            'Expansion rule #1 has mismatched attributes ("gender" -> "orientation"); expansion rules must share the same attribute.',
          ruleIds: [1],
          ruleIndices: [0],
        },
        {
          code: 'CROSS_CATEGORY_EXPANSION',
          severity: 'error',
          message:
            'Expansion rule at index 2 has mismatched attributes ("gender" -> "orientation"); expansion rules must share the same attribute.',
          ruleIds: [],
          ruleIndices: [2],
        },
      ]);
    });
  });

  describe('duplicate rules', () => {
    it('detects exact duplicates regardless of casing, whitespace, or token order', () => {
      const rules: Rule[] = [
        createRule({
          id: 'b',
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man, woman',
          target_attribute: 'orientation',
          target_value: 'bi, pan',
        }),
        createRule({
          id: 'a',
          rule_type: 'acceptance',
          trigger_attribute: ' GENDER ',
          trigger_value: 'WOMAN, man',
          target_attribute: 'Orientation',
          target_value: 'pan, bi',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'DUPLICATE_RULE',
          severity: 'warning',
          message: 'Duplicate acceptance rule detected across #a, #b.',
          ruleIds: ['a', 'b'],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('detects symmetric cross_match duplicates with unsorted numeric IDs', () => {
      const rules: Rule[] = [
        createRule({
          id: 2,
          rule_type: 'cross_match',
          trigger_attribute: 'relationship_style',
          trigger_value: 'enm',
          target_attribute: 'relationship_style',
          target_value: 'poly',
        }),
        createRule({
          id: 10,
          rule_type: 'cross_match',
          trigger_attribute: 'relationship_style',
          trigger_value: 'poly',
          target_attribute: 'relationship_style',
          target_value: 'enm',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'DUPLICATE_RULE',
          severity: 'warning',
          message: 'Duplicate cross_match rule detected across #10, #2.',
          ruleIds: [10, 2],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('detects duplicates with context (ignoring context token order) and distinguishes differing contexts', () => {
      const rules: Rule[] = [
        createRule({
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
          context_attribute: 'region',
          context_value: 'us, ca',
        }),
        createRule({
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
          context_attribute: 'region',
          context_value: 'ca, us',
        }),
        createRule({
          id: 3,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
          context_attribute: 'region',
          context_value: 'uk',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'DUPLICATE_RULE',
          severity: 'warning',
          message: 'Duplicate acceptance rule detected across [index 0], [index 1].',
          ruleIds: [],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('does NOT treat reversed expansion rules (a -> b vs b -> a) as duplicates', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'a',
          target_attribute: 'gender',
          target_value: 'b',
        }),
        createRule({
          id: 2,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'b',
          target_attribute: 'gender',
          target_value: 'a',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.warnings).toEqual([]);
      expect(result.errors.map((e) => e.code)).toEqual(['EXPANSION_CYCLE']);
    });
  });

  describe('expansion cycle and self-loop detection', () => {
    it('detects direct self-loops in expansion rules (with and without id)', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'man, male',
        }),
        createRule({
          rule_type: 'expansion',
          trigger_attribute: 'orientation',
          trigger_value: 'ace',
          target_attribute: 'orientation',
          target_value: 'ace',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXPANSION_SELF_LOOP',
          severity: 'error',
          message: 'Expansion self-loop detected in "gender" for term "man".',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'gender',
          terms: ['man'],
        },
        {
          code: 'EXPANSION_SELF_LOOP',
          severity: 'error',
          message: 'Expansion self-loop detected in "orientation" for term "ace".',
          ruleIds: [],
          ruleIndices: [1],
          attribute: 'orientation',
          terms: ['ace'],
        },
      ]);
    });

    it('detects 2-node expansion cycles (a -> b -> a)', () => {
      const rules: Rule[] = [
        createRule({ id: 2, trigger_value: 'b', target_value: 'a' }),
        createRule({ id: 1, trigger_value: 'a', target_value: 'b' }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXPANSION_CYCLE',
          severity: 'error',
          message: 'Expansion cycle detected in "gender": a -> b -> a.',
          ruleIds: [1, 2],
          ruleIndices: [0, 1],
          attribute: 'gender',
          terms: ['a', 'b'],
        },
      ]);
    });

    it('detects 3-node expansion cycles (a -> b -> c -> a)', () => {
      const rules: Rule[] = [
        createRule({ id: 1, trigger_value: 'a', target_value: 'b' }),
        createRule({ id: 2, trigger_value: 'b', target_value: 'c' }),
        createRule({ id: 3, trigger_value: 'c', target_value: 'a' }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXPANSION_CYCLE',
          severity: 'error',
          message: 'Expansion cycle detected in "gender": a -> b -> c -> a.',
          ruleIds: [1, 2, 3],
          ruleIndices: [0, 1, 2],
          attribute: 'gender',
          terms: ['a', 'b', 'c'],
        },
      ]);
    });

    it('rotates canonical cycle when entry node is not lexicographically smallest (minIdx > 0)', () => {
      const rules: Rule[] = [
        createRule({ id: 1, trigger_value: 'a', target_value: 'd' }),
        createRule({ id: 2, trigger_value: 'd', target_value: 'b' }),
        createRule({ id: 3, trigger_value: 'b', target_value: 'c' }),
        createRule({ id: 4, trigger_value: 'c', target_value: 'd' }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXPANSION_CYCLE',
          severity: 'error',
          message: 'Expansion cycle detected in "gender": b -> c -> d -> b.',
          ruleIds: [2, 3, 4],
          ruleIndices: [1, 2, 3],
          attribute: 'gender',
          terms: ['b', 'c', 'd'],
        },
      ]);
    });

    it('handles DAG branch before a cycle without leaking stack state (d -> e, then b -> a -> b)', () => {
      const rules: Rule[] = [
        createRule({ id: 1, trigger_value: 'd', target_value: 'e' }),
        createRule({ id: 2, trigger_value: 'b', target_value: 'a' }),
        createRule({ id: 3, trigger_value: 'a', target_value: 'b' }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXPANSION_CYCLE',
          severity: 'error',
          message: 'Expansion cycle detected in "gender": a -> b -> a.',
          ruleIds: [2, 3],
          ruleIndices: [1, 2],
          attribute: 'gender',
          terms: ['a', 'b'],
        },
      ]);
    });

    it('allows diamond DAGs in expansion rules without false positives', () => {
      const rules: Rule[] = [
        createRule({ id: 1, trigger_value: 'a', target_value: 'b, c' }),
        createRule({ id: 2, trigger_value: 'b', target_value: 'd' }),
        createRule({ id: 3, trigger_value: 'c', target_value: 'd' }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('isolates expansion graphs by attribute category', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          trigger_attribute: 'gender',
          trigger_value: 'a',
          target_attribute: 'gender',
          target_value: 'b',
        }),
        createRule({
          id: 2,
          trigger_attribute: 'orientation',
          trigger_value: 'b',
          target_attribute: 'orientation',
          target_value: 'a',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });
  });

  describe('exclusion contradictions', () => {
    it('detects exclusion self-contradiction with sorted multi-term overlap (with and without id)', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'woman, man',
          target_attribute: 'gender',
          target_value: 'man, woman, other',
        }),
        createRule({
          rule_type: 'exclusion',
          trigger_attribute: 'orientation',
          trigger_value: 'bi',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXCLUSION_SELF_CONTRADICTION',
          severity: 'error',
          message:
            'Exclusion rule #1 excludes term(s) [man, woman] in "gender" against themselves.',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'gender',
          terms: ['man', 'woman'],
        },
        {
          code: 'EXCLUSION_SELF_CONTRADICTION',
          severity: 'error',
          message:
            'Exclusion rule [index 1] excludes term(s) [bi] in "orientation" against themselves.',
          ruleIds: [],
          ruleIndices: [1],
          attribute: 'orientation',
          terms: ['bi'],
        },
      ]);
    });

    it('detects exclusion vs cross_match contradiction (forward and reverse)', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'style',
          trigger_value: 'monogamous',
          target_attribute: 'style',
          target_value: 'polyamorous',
        }),
        createRule({
          id: 2,
          rule_type: 'cross_match',
          trigger_attribute: 'style',
          trigger_value: 'polyamorous',
          target_attribute: 'style',
          target_value: 'monogamous',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXCLUSION_CROSS_MATCH_CONTRADICTION',
          severity: 'error',
          message: 'Exclusion rule #1 contradicts cross_match rule #2.',
          ruleIds: [1, 2],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('detects exclusion vs acceptance contradiction across categories', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'orientation',
          trigger_value: 'straight',
          target_attribute: 'gender',
          target_value: 'man',
        }),
        createRule({
          id: 2,
          rule_type: 'acceptance',
          trigger_attribute: 'orientation',
          trigger_value: 'straight',
          target_attribute: 'gender',
          target_value: 'man, woman',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXCLUSION_ACCEPTANCE_CONTRADICTION',
          severity: 'error',
          message: 'Exclusion rule #1 contradicts acceptance rule #2.',
          ruleIds: [1, 2],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('detects exclusion vs enrichment contradiction (including reverse orientation)', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'gay',
          target_attribute: 'gender',
          target_value: 'man',
        }),
        createRule({
          id: 2,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXCLUSION_ENRICHMENT_CONTRADICTION',
          severity: 'error',
          message: 'Exclusion rule #2 contradicts enrichment rule #1.',
          ruleIds: [1, 2],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('detects exclusion vs expansion contradiction', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'trans woman',
          target_attribute: 'gender',
          target_value: 'woman',
        }),
        createRule({
          id: 2,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'trans woman',
          target_attribute: 'gender',
          target_value: 'woman',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        {
          code: 'EXCLUSION_EXPANSION_CONTRADICTION',
          severity: 'error',
          message: 'Exclusion rule #2 contradicts expansion rule #1.',
          ruleIds: [1, 2],
          ruleIndices: [0, 1],
        },
      ]);
    });

    it('does NOT flag contradiction when attributes differ even if term values match', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'a',
          target_attribute: 'style',
          target_value: 'b',
        }),
        createRule({
          id: 2,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'a',
          target_attribute: 'style',
          target_value: 'b',
        }),
        createRule({
          id: 3,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'a',
          target_attribute: 'orientation',
          target_value: 'b',
        }),
        createRule({
          id: 4,
          rule_type: 'cross_match',
          trigger_attribute: 'other',
          trigger_value: 'a',
          target_attribute: 'other',
          target_value: 'b',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('does NOT flag contradiction between exclusion and invalid cross-category expansion/cross_match rules', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
        createRule({
          id: 2,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
        createRule({
          id: 3,
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors.map((e) => e.code)).toEqual([
        'CROSS_CATEGORY_CROSS_MATCH',
        'CROSS_CATEGORY_EXPANSION',
      ]);
    });

    it('does NOT flag contradiction when contexts have the same attribute and disjoint values', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: 'region',
          context_value: 'us',
        }),
        createRule({
          id: 2,
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: 'region',
          context_value: 'eu',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('DOES flag contradiction when contexts overlap, have different attributes, or one is unconditional', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: 'region',
          context_value: 'us, ca',
        }),
        createRule({
          id: 2,
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: 'region',
          context_value: 'ca, uk',
        }),
        createRule({
          id: 3,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
          context_attribute: 'age_group',
          context_value: 'adult',
        }),
        createRule({
          id: 4,
          rule_type: 'enrichment',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'gender',
          target_value: 'woman',
        }),
      ];
      const result = validateRuleset(rules);
      expect(result.valid).toBe(false);
      expect(result.errors.map((e) => e.code)).toEqual([
        'EXCLUSION_ACCEPTANCE_CONTRADICTION',
        'EXCLUSION_CROSS_MATCH_CONTRADICTION',
        'EXCLUSION_ENRICHMENT_CONTRADICTION',
      ]);
    });
  });

  describe('orphan attribute and term references', () => {
    it('checks knownAttributes alone without knownTerms (including empty/whitespace entries)', () => {
      const rules: Rule[] = [
        createRule({
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'gay',
          target_attribute: 'unknown_attr',
          target_value: 'man',
        }),
      ];
      const result = validateRuleset(rules, {
        knownAttributes: ['', '  ', 'orientation', 'gender'],
      });
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'ORPHAN_ATTRIBUTE',
          severity: 'warning',
          message: 'Rule [index 0] references unknown attribute "unknown_attr".',
          ruleIds: [],
          ruleIndices: [0],
          attribute: 'unknown_attr',
        },
      ]);
    });

    it('checks knownTerms alone across trigger, target, and context values (ignoring empty/non-string entries)', () => {
      const rules: Rule[] = [
        createRule({
          id: 7,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'gay, queer',
          target_attribute: 'gender',
          target_value: 'man, alien',
          context_attribute: 'region',
          context_value: 'us, mars',
        }),
      ];
      const result = validateRuleset(rules, {
        knownTerms: {
          '': ['ignored'],
          '  ': ['ignored'],
          Orientation: ['GAY', '  ', 123 as unknown as string],
          orientation: ['straight'], // mixed-case merging
          gender: ['man', 'woman'],
          region: ['us', 'ca'],
        },
      });
      expect(result.valid).toBe(true);
      expect(result.warnings).toEqual([
        {
          code: 'ORPHAN_TERM',
          severity: 'warning',
          message: 'Rule #7 references unknown term(s) [alien] for attribute "gender".',
          ruleIds: [7],
          ruleIndices: [0],
          attribute: 'gender',
          terms: ['alien'],
        },
        {
          code: 'ORPHAN_TERM',
          severity: 'warning',
          message: 'Rule #7 references unknown term(s) [queer] for attribute "orientation".',
          ruleIds: [7],
          ruleIndices: [0],
          attribute: 'orientation',
          terms: ['queer'],
        },
        {
          code: 'ORPHAN_TERM',
          severity: 'warning',
          message: 'Rule #7 references unknown term(s) [mars] for attribute "region".',
          ruleIds: [7],
          ruleIndices: [0],
          attribute: 'region',
          terms: ['mars'],
        },
      ]);
    });

    it('warns on unknown attributes and unknown terms by default', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'gay, queer',
          target_attribute: 'unknown_attr',
          target_value: 'man',
          context_attribute: 'ctx_attr',
          context_value: 'val',
        }),
      ];
      const result = validateRuleset(rules, {
        knownAttributes: ['orientation', 'gender'],
        knownTerms: {
          Orientation: ['GAY'],
          orientation: ['straight'],
        },
      });
      expect(result.valid).toBe(true);
      const attrWarnings = result.warnings.filter((w) => w.code === 'ORPHAN_ATTRIBUTE');
      const termWarnings = result.warnings.filter((w) => w.code === 'ORPHAN_TERM');
      expect(attrWarnings).toEqual([
        {
          code: 'ORPHAN_ATTRIBUTE',
          severity: 'warning',
          message: 'Rule #1 references unknown attribute "ctx_attr".',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'ctx_attr',
        },
        {
          code: 'ORPHAN_ATTRIBUTE',
          severity: 'warning',
          message: 'Rule #1 references unknown attribute "unknown_attr".',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'unknown_attr',
        },
      ]);
      expect(termWarnings).toEqual([
        {
          code: 'ORPHAN_TERM',
          severity: 'warning',
          message: 'Rule #1 references unknown term(s) [queer] for attribute "orientation".',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'orientation',
          terms: ['queer'],
        },
      ]);
    });

    it('elevates orphan issues to errors when strictOrphans is true', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'alien',
          target_attribute: 'gender',
          target_value: 'man',
        }),
      ];
      const result = validateRuleset(rules, {
        knownAttributes: ['gender'],
        knownTerms: new Map([['gender', ['man', 'woman']]]),
        strictOrphans: true,
      });
      expect(result.valid).toBe(false);
      expect(result.warnings).toEqual([]);
      expect(result.errors).toEqual([
        {
          code: 'ORPHAN_TERM',
          severity: 'error',
          message: 'Rule #1 references unknown term(s) [alien] for attribute "gender".',
          ruleIds: [1],
          ruleIndices: [0],
          attribute: 'gender',
          terms: ['alien'],
        },
      ]);
    });
  });

  describe('sorting and tie-breaking', () => {
    it('sorts warnings and errors deterministically by code, ruleIndices, attribute, and message', () => {
      const rules: Rule[] = [
        createRule({
          id: 1,
          rule_type: 'enrichment',
          trigger_attribute: 'z_attr',
          trigger_value: 'z_term',
          target_attribute: 'a_attr',
          target_value: 'a_term',
          context_attribute: 'm_attr',
        }),
        createRule({
          id: 2,
          rule_type: 'enrichment',
          trigger_attribute: 'a_attr',
          trigger_value: 'unknown_t',
          target_attribute: 'b_attr',
          target_value: 'known_t',
        }),
      ];
      const result = validateRuleset(rules, {
        knownAttributes: ['b_attr'],
        knownTerms: { a_attr: ['known_t'] },
      });
      expect(
        result.warnings.map((w) => `${w.code}:${w.ruleIndices.join(',')}:${w.attribute ?? ''}`)
      ).toEqual([
        'INCOMPLETE_CONTEXT:0:',
        'ORPHAN_ATTRIBUTE:0:a_attr',
        'ORPHAN_ATTRIBUTE:0:z_attr',
        'ORPHAN_ATTRIBUTE:1:a_attr',
        'ORPHAN_TERM:0:a_attr',
        'ORPHAN_TERM:1:a_attr',
      ]);
    });
  });

  describe('determinism', () => {
    it('produces identical issue codes, severities, messages, ruleIds, attributes, and terms regardless of input rule order', () => {
      const rulesA: Rule[] = [
        // EXPANSION_CYCLE
        createRule({
          id: 1,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'a',
          target_attribute: 'gender',
          target_value: 'b',
        }),
        createRule({
          id: 2,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'b',
          target_attribute: 'gender',
          target_value: 'a',
        }),
        // EXCLUSION_CROSS_MATCH_CONTRADICTION
        createRule({
          id: 3,
          rule_type: 'exclusion',
          trigger_attribute: 'style',
          trigger_value: 'x',
          target_attribute: 'style',
          target_value: 'y',
        }),
        createRule({
          id: 4,
          rule_type: 'cross_match',
          trigger_attribute: 'style',
          trigger_value: 'x',
          target_attribute: 'style',
          target_value: 'y',
        }),
        // INCOMPLETE_CONTEXT
        createRule({
          id: 5,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'bi',
          context_attribute: 'region',
        }),
        // ORPHAN_ATTRIBUTE
        createRule({
          id: 6,
          rule_type: 'enrichment',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'unknown_attr',
          target_value: 'x',
        }),
        // DUPLICATE_RULE
        createRule({
          id: 7,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'woman',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
        createRule({
          id: 8,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: 'woman',
          target_attribute: 'orientation',
          target_value: 'gay',
        }),
        // EXPANSION_SELF_LOOP
        createRule({
          id: 9,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'self_t',
          target_attribute: 'gender',
          target_value: 'self_t',
        }),
        // EXCLUSION_SELF_CONTRADICTION
        createRule({
          id: 10,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'self_ex',
          target_attribute: 'gender',
          target_value: 'self_ex',
        }),
        // ORPHAN_TERM
        createRule({
          id: 11,
          rule_type: 'enrichment',
          trigger_attribute: 'gender',
          trigger_value: 'orphan_term',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
        // EXCLUSION_ACCEPTANCE_CONTRADICTION
        createRule({
          id: 12,
          rule_type: 'exclusion',
          trigger_attribute: 'orientation',
          trigger_value: 'straight',
          target_attribute: 'gender',
          target_value: 'woman',
        }),
        createRule({
          id: 13,
          rule_type: 'acceptance',
          trigger_attribute: 'orientation',
          trigger_value: 'straight',
          target_attribute: 'gender',
          target_value: 'woman',
        }),
        // EXCLUSION_ENRICHMENT_CONTRADICTION
        createRule({
          id: 14,
          rule_type: 'exclusion',
          trigger_attribute: 'orientation',
          trigger_value: 'ace',
          target_attribute: 'gender',
          target_value: 'nb',
        }),
        createRule({
          id: 15,
          rule_type: 'enrichment',
          trigger_attribute: 'orientation',
          trigger_value: 'ace',
          target_attribute: 'gender',
          target_value: 'nb',
        }),
        // EXCLUSION_EXPANSION_CONTRADICTION
        createRule({
          id: 16,
          rule_type: 'exclusion',
          trigger_attribute: 'gender',
          trigger_value: 'cis',
          target_attribute: 'gender',
          target_value: 'man',
        }),
        createRule({
          id: 17,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'cis',
          target_attribute: 'gender',
          target_value: 'man',
        }),
        // CROSS_CATEGORY_EXPANSION
        createRule({
          id: 18,
          rule_type: 'expansion',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
        // CROSS_CATEGORY_CROSS_MATCH
        createRule({
          id: 19,
          rule_type: 'cross_match',
          trigger_attribute: 'gender',
          trigger_value: 'man',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
        // EMPTY_RULE
        createRule({
          id: 20,
          rule_type: 'acceptance',
          trigger_attribute: 'gender',
          trigger_value: '',
          target_attribute: 'orientation',
          target_value: 'bi',
        }),
        // MALFORMED_RULE (with id)
        createRule({ id: 21, rule_type: 'invalid_type' as Rule['rule_type'] }),
      ];
      const rulesB = [...rulesA].reverse();

      const resA = validateRuleset(rulesA, {
        knownAttributes: ['gender', 'style', 'orientation', 'region'],
        knownTerms: { gender: ['a', 'b', 'man', 'woman', 'self_t', 'self_ex', 'cis', 'nb'] },
      });
      const resB = validateRuleset(rulesB, {
        knownAttributes: ['region', 'orientation', 'style', 'gender'],
        knownTerms: { gender: ['nb', 'cis', 'self_ex', 'self_t', 'woman', 'man', 'b', 'a'] },
      });

      const project = (issues: typeof resA.errors) =>
        issues.map((i) => ({
          code: i.code,
          severity: i.severity,
          message: i.message,
          ruleIds: i.ruleIds,
          attribute: i.attribute,
          terms: i.terms,
        }));

      expect(resA.valid).toBe(resB.valid);
      expect(project(resA.errors)).toEqual(project(resB.errors));
      expect(project(resA.warnings)).toEqual(project(resB.warnings));

      // Verify all 15 expected issue codes are exercised
      const allCodes = new Set([
        ...resA.errors.map((e) => e.code),
        ...resA.warnings.map((w) => w.code),
      ]);
      expect(allCodes).toEqual(
        new Set([
          'MALFORMED_RULE',
          'EMPTY_RULE',
          'INCOMPLETE_CONTEXT',
          'CROSS_CATEGORY_EXPANSION',
          'CROSS_CATEGORY_CROSS_MATCH',
          'DUPLICATE_RULE',
          'EXPANSION_SELF_LOOP',
          'EXPANSION_CYCLE',
          'EXCLUSION_SELF_CONTRADICTION',
          'EXCLUSION_CROSS_MATCH_CONTRADICTION',
          'EXCLUSION_ACCEPTANCE_CONTRADICTION',
          'EXCLUSION_ENRICHMENT_CONTRADICTION',
          'EXCLUSION_EXPANSION_CONTRADICTION',
          'ORPHAN_ATTRIBUTE',
          'ORPHAN_TERM',
        ])
      );
    });
  });
});
