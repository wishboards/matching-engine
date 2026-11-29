# @wishboards/matching-engine

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc/4.0/)
[![Node.js CI](https://github.com/wishboards/matching-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/wishboards/matching-engine/actions/workflows/ci.yml)
[![Mutation Status](https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub%2Fwishboards%2Fmatching-engine%2Fmain)](https://dashboard.stryker-mutator.io/reports/github.com/wishboards/matching-engine/main)
[![npm version](https://img.shields.io/npm/v/@wishboards/matching-engine.svg)](https://www.npmjs.com/package/@wishboards/matching-engine)

A zero-dependency, identity-based dynamic matchmaking and rules evaluation engine.

> **License & Non-Commercial Notice**: This software is licensed under the **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)** license. Free for non-commercial, personal, open-source, and educational use. Commercial use requires prior authorization.

---

## Features

- **Pure & Framework-Agnostic**: Zero runtime dependencies. Accepts standard JavaScript/TypeScript objects and returns deterministic match decisions.
- **Dynamic Rule System**: All identity, role, orientation, and preference logic is driven by data rules (DB or YAML), rather than hardcoded `if/else` logic.
- **5 Core Rule Engine Types**:
  1. `expansion`: Synonym & variant mapping (e.g., `enby` → `nonbinary`).
  2. `enrichment`: Implicit attribute additions (e.g., `lesbian` → `woman`).
  3. `acceptance`: Broad target acceptance overrides (e.g., `pansexual` → `man, woman, nonbinary`).
  4. `exclusion`: Mutually exclusive attribute detection (e.g., `monogamous` vs `polyamorous`).
  5. `cross_match`: Complementary role & preference matching (e.g., `switch` ↔ `top, bottom`).
- **Context-Aware Rules**: Evaluate optional `context_attribute` / `context_value` conditions dynamically against user profiles.
- **Boundary-Safe Token Matching**: Matches standalone tokens with non-word-character boundaries (`(?<!\w)...(?!\w)`), keeping hyphenated and symbol-bearing terms (e.g., `non-binary`, `lgbtq+`) accurate.
- **Deterministic Ruleset Linter (`validateRuleset`)**: Pure, synchronous validation that catches malformed/empty rules, incomplete contexts, cross-category misuse, duplicate rules, expansion cycles/self-loops, exclusion contradictions, and optional orphan attributes/terms.
- **Full TypeScript Support**: Written in TypeScript with complete ESM and `.d.ts` type definitions included (Node.js `>=22.0.0`).

---

## Installation

```bash
npm install @wishboards/matching-engine
```

---

## Quick Start

### Evaluating Compatibility

```typescript
import { isCompatible, Rule, Wish, UserProfile } from '@wishboards/matching-engine';

// 1. Define active rule set (from DB or config file)
const rules: Rule[] = [
  {
    id: 1,
    rule_type: 'enrichment',
    trigger_attribute: 'orientation',
    trigger_value: 'lesbian',
    target_attribute: 'gender',
    target_value: 'woman',
  },
  {
    id: 2,
    rule_type: 'acceptance',
    trigger_attribute: 'orientation',
    trigger_value: 'lesbian',
    target_attribute: 'gender',
    target_value: 'woman',
  },
];

// 2. Define Wish creator and searcher profiles
const wish: Wish = {
  creator_attributes: { gender: ['woman'], orientation: ['lesbian'] },
  desired_attributes: { gender: ['woman'] },
};

const searcher: UserProfile = {
  identity_attributes: { gender: ['woman'], orientation: ['lesbian'] },
};

// 3. Evaluate bidirectional compatibility
const compatible = isCompatible(wish, searcher, rules);
console.log('Is Compatible:', compatible); // true
```

### Validating a Ruleset

```typescript
import { validateRuleset, Rule } from '@wishboards/matching-engine';

const rules: Rule[] = [
  {
    id: 1,
    rule_type: 'expansion',
    trigger_attribute: 'gender',
    trigger_value: 'enby',
    target_attribute: 'gender',
    target_value: 'nonbinary',
  },
];

const result = validateRuleset(rules, {
  knownAttributes: ['gender', 'orientation'],
  knownTerms: {
    gender: ['woman', 'man', 'nonbinary', 'enby'],
  },
  strictOrphans: false,
});

console.log(result.valid); // true
console.log(result.errors); // []
console.log(result.warnings); // []
```

---

## API Reference

### Core Matching Functions

#### `isCompatible(wish, searcher, rules = [])`

```typescript
declare function isCompatible(wish: Wish, searcher: UserProfile, rules?: Rule[]): boolean;
```

Evaluates bidirectional identity compatibility between a `Wish` and a `UserProfile`. Parses and enriches both profiles using `enrichment` rules, then checks across all relevant categories that:

1. The searcher implicitly accepts the creator's attributes via `matchesImplicitPreference`.
2. The creator accepts the searcher's attributes — via `matchesAttribute` when `wish.desired_attributes[category]` is non-empty, or via `matchesImplicitPreference` otherwise.

#### `enrichAttributes(userAttributes, targetCategory, rules = [])`

```typescript
declare function enrichAttributes(
  userAttributes: Record<string, string[]>,
  targetCategory: string,
  rules?: Rule[]
): string[];
```

Returns a deduplicated array of normalized lowercase values for `targetCategory`, starting from `userAttributes[targetCategory]` and adding `rule.target_value.toLowerCase()` for every matching `enrichment` rule targeting `targetCategory`.

#### `buildAcceptedSet(userAttributes, targetCategory, rules = [])`

```typescript
declare function buildAcceptedSet(
  userAttributes: Record<string, string[]>,
  targetCategory: string,
  rules?: Rule[]
): Set<string>;
```

Builds a `Set<string>` of accepted normalized lowercase values for `targetCategory` from all matching `acceptance` rules (supporting comma-separated `target_value` lists).

#### `getExpandedDesired(desiredVals, category, rules = [], contextProfile = undefined)`

```typescript
declare function getExpandedDesired(
  desiredVals: string[],
  category: string,
  rules?: Rule[],
  contextProfile?: Record<string, string[]>
): string[];
```

Expands `desiredVals` for `category` by applying matching same-category `expansion` rules (synonyms and variants). When `contextProfile` is provided, contextual `expansion` rules are gated through `matchesContext`. Returns deduplicated normalized lowercase values including the original inputs.

#### `getCrossMatchedDesired(desiredVals, category, rules = [], contextProfile = undefined)`

```typescript
declare function getCrossMatchedDesired(
  desiredVals: string[],
  category: string,
  rules?: Rule[],
  contextProfile?: Record<string, string[]>
): string[];
```

Evaluates all same-category `cross_match` rules for `category` bidirectionally against `desiredVals` (optionally gated by `contextProfile`) and returns deduplicated complementary normalized lowercase values.

#### `getExclusionConflicts(attributes, rules = [])`

```typescript
declare function getExclusionConflicts(
  attributes: Record<string, string[]>,
  rules?: Rule[]
): Conflict[];
```

Expands each category in `attributes` via `getExpandedDesired` (using `attributes` as context) and evaluates all `exclusion` rules (supporting comma-separated trigger, target, and context values). Returns an array of `Conflict` objects for every triggered mutual exclusion.

#### `matchesAttribute(searcherVals, desiredVals, category, rules = [], contextProfile = undefined)`

```typescript
declare function matchesAttribute(
  searcherVals: string[],
  desiredVals: string[],
  category: string,
  rules?: Rule[],
  contextProfile?: Record<string, string[]>
): boolean;
```

Checks whether `searcherVals` satisfy `desiredVals` for `category` via:

- Direct normalized value matching,
- `expansion` rules on `desiredVals`,
- Bidirectional `cross_match` rules on `desiredVals`, or
- `expansion` rules applied to cross-matched values.

Returns `true` if `desiredVals` is empty, and `false` if `searcherVals` is empty while `desiredVals` is non-empty.

#### `matchesImplicitPreference(searcherAttributes, desiredValues = [], targetCategory, rules = [])`

```typescript
declare function matchesImplicitPreference(
  searcherAttributes: Record<string, string[]>,
  desiredValues: string[] | undefined,
  targetCategory: string,
  rules?: Rule[]
): boolean;
```

Checks whether `searcherAttributes` implicitly accept `desiredValues` for `targetCategory` via `acceptance` rules. Returns `true` if `desiredValues` is empty or if no `acceptance` rules exist for `targetCategory`. Otherwise builds the accepted set via `buildAcceptedSet` and checks compatibility via `matchesAttribute`.

---

### Ruleset Validation

#### `validateRuleset(rules, options = {})`

```typescript
declare function validateRuleset(rules: Rule[], options?: ValidateRulesetOptions): ValidationResult;
```

Pure, synchronous, deterministic rule-graph linter. Both `result.errors` and `result.warnings` are deterministically sorted by `(code, ruleIndices, attribute, message)`. `result.valid` is `true` when `result.errors.length === 0` (warnings alone do not mark a ruleset invalid).

#### `ValidateRulesetOptions`

| Option            | Type                                                                | Default     | Description                                                                                                          |
| ----------------- | ------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `knownAttributes` | `Iterable<string>`                                                  | `undefined` | Known valid attribute names. When provided, rules referencing unknown attributes emit `ORPHAN_ATTRIBUTE`.            |
| `knownTerms`      | `Record<string, Iterable<string>> \| Map<string, Iterable<string>>` | `undefined` | Known valid terms per attribute (merged case-insensitively). Unknown terms for listed attributes emit `ORPHAN_TERM`. |
| `strictOrphans`   | `boolean`                                                           | `false`     | When `true`, `ORPHAN_ATTRIBUTE` and `ORPHAN_TERM` are emitted with severity `'error'` instead of `'warning'`.        |

#### `ValidationResult` & `ValidationIssue`

```typescript
interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

interface ValidationIssue {
  code: ValidationIssueCode;
  severity: ValidationSeverity; // 'error' | 'warning'
  message: string;
  ruleIds: (number | string)[];
  ruleIndices: number[];
  attribute?: string;
  terms?: string[];
}
```

#### `ValidationIssueCode` Reference

| Code                                  | Default Severity | Description                                                                                                                        |
| ------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `MALFORMED_RULE`                      | `error`          | `rules` is not an array, an entry is not a plain object, or `rule_type` is not a valid `RuleType`.                                 |
| `EMPTY_RULE`                          | `error`          | Rule is missing a non-empty `trigger_attribute`, `target_attribute`, `trigger_value`, or `target_value`.                           |
| `INCOMPLETE_CONTEXT`                  | `warning`        | Only one of `context_attribute` or `context_value` is populated (both are required for a contextual rule).                         |
| `CROSS_CATEGORY_EXPANSION`            | `error`          | An `expansion` rule specifies different `trigger_attribute` and `target_attribute` categories.                                     |
| `CROSS_CATEGORY_CROSS_MATCH`          | `error`          | A `cross_match` rule specifies different `trigger_attribute` and `target_attribute` categories.                                    |
| `DUPLICATE_RULE`                      | `warning`        | Multiple rules are semantically identical after token normalization and sorting (including symmetric same-category `cross_match`). |
| `EXPANSION_SELF_LOOP`                 | `error`          | An `expansion` rule maps a term directly to itself within a category.                                                              |
| `EXPANSION_CYCLE`                     | `error`          | Two or more `expansion` rules form a directed cycle within a category (detected via 3-color DFS).                                  |
| `EXCLUSION_SELF_CONTRADICTION`        | `error`          | An `exclusion` rule excludes one or more terms against themselves in the same attribute.                                           |
| `EXCLUSION_CROSS_MATCH_CONTRADICTION` | `error`          | An `exclusion` rule contradicts a same-category `cross_match` rule with a compatible context.                                      |
| `EXCLUSION_ACCEPTANCE_CONTRADICTION`  | `error`          | An `exclusion` rule contradicts an `acceptance` rule with a compatible context.                                                    |
| `EXCLUSION_ENRICHMENT_CONTRADICTION`  | `error`          | An `exclusion` rule contradicts an `enrichment` rule with a compatible context.                                                    |
| `EXCLUSION_EXPANSION_CONTRADICTION`   | `error`          | An `exclusion` rule contradicts a same-category `expansion` rule with a compatible context.                                        |
| `ORPHAN_ATTRIBUTE`                    | `warning`\*      | Rule references an attribute not listed in `options.knownAttributes`.                                                              |
| `ORPHAN_TERM`                         | `warning`\*      | Rule references a term not listed in `options.knownTerms` for a configured attribute.                                              |

\* Reported as `'error'` when `options.strictOrphans` is `true`.

---

### Rule Evaluation & Indexing Helpers

#### `evaluateRuleConditions(rule, userAttributes, rules = [])`

```typescript
declare function evaluateRuleConditions(
  rule: Rule,
  userAttributes: Record<string, string[]>,
  rules?: Rule[]
): boolean;
```

Evaluates whether `rule`'s trigger and optional context conditions match `userAttributes` (short-circuiting on a trigger mismatch and expanding context values via `getExpandedDesired`).

#### `matchesContext(rule, contextProfile, rules = [])`

```typescript
declare function matchesContext(
  rule: Rule,
  contextProfile: Record<string, string[]> | undefined,
  rules?: Rule[]
): boolean;
```

Evaluates whether `rule`'s optional `context_attribute` / `context_value` condition is satisfied by `contextProfile`. Returns `true` for unconditional rules and `false` when `contextProfile` is `undefined` for a contextual rule.

#### `applyCrossRule(val, rule, contextProfile, rules, result)`

```typescript
declare function applyCrossRule(
  val: string,
  rule: Rule,
  contextProfile: Record<string, string[]> | undefined,
  rules: Rule[],
  result: Set<string>
): void;
```

Applies a single `cross_match` rule bidirectionally to `val`, adding matching complementary normalized values into `result` when `contextProfile` is omitted or satisfies `matchesContext`.

#### `getRuleIndex(rules)`

```typescript
declare function getRuleIndex(rules: Rule[]): RuleIndex;
```

Builds and `WeakMap`-caches a `RuleIndex` grouping rules into `enrichmentByTarget`, `acceptanceByTarget`, `expansionByCategory` (same-category only), `crossMatchByCategory` (same-category only), and `exclusion`.

---

### Token & Input Utilities

#### `hasToken(str, token)`

```typescript
declare function hasToken(str: unknown, token: string): boolean;
```

Checks whether normalized `str` contains `token` as a standalone token using case-insensitive non-word-character boundaries (`(?<!\w)<escapedToken>(?!\w)`). Returns `false` if `token` is empty or whitespace-only. Because boundaries check against `\w` rather than `\b`, tokens containing punctuation or symbols (such as `non-binary`, `lgbtq+`, or `c++`) match safely without false positives inside larger word tokens. Compiled regular expressions are cached (up to 1,000 entries).

#### `normalizeToken(value)`

```typescript
declare function normalizeToken(value: unknown): string;
```

Normalizes a value to a trimmed, lowercase string (`''` for falsy values).

#### `escapeRegExp(string)`

```typescript
declare function escapeRegExp(string: string): string;
```

Escapes regular expression metacharacters in `string` for safe literal matching in `RegExp`.

#### `parseAttributesInput(rawAttrs)`

```typescript
declare function parseAttributesInput(rawAttrs: unknown): Record<string, string[]>;
```

Parses a JSON string or attribute map object into a normalized `Record<string, string[]>` map where each category's values are processed by `normalizeArrayInput`.

#### `normalizeArrayInput(value)`

```typescript
declare function normalizeArrayInput(value: unknown): string[];
```

Normalizes a single string, comma-delimited string, or array into a flat array of trimmed, non-empty strings. Returns `[]` for falsy values.

#### `parseJsonSafe(str)`

```typescript
declare function parseJsonSafe(str: unknown): Record<string, unknown>;
```

Safely parses a JSON string into an object, returning `{}` for falsy or invalid JSON inputs, or returning non-string objects as-is.

---

### Exported TypeScript Types

All public types are exported from the package root (`@wishboards/matching-engine`):

- `RuleType`
- `Rule`
- `AttributeMap`
- `UserProfile`
- `Wish`
- `Conflict`
- `RuleIndex`
- `ValidationSeverity`
- `ValidationIssueCode`
- `ValidationIssue`
- `ValidateRulesetOptions`
- `ValidationResult`

---

## License

Licensed under the [Creative Commons Attribution-NonCommercial 4.0 International Public License (CC BY-NC 4.0)](LICENSE).
