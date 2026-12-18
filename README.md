# @wishboards/matching-engine

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc/4.0/)
[![Node.js CI](https://github.com/wishboards/matching-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/wishboards/matching-engine/actions/workflows/ci.yml)
[![Mutation Status](https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fwishboards%2Fmatching-engine%2Fmain)](https://dashboard.stryker-mutator.io/reports/github.com/wishboards/matching-engine/main)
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

## API Overview

> Full signatures, TSDoc descriptions, and TypeScript types (including `Rule`, `Wish`, `UserProfile`, `Conflict`, `ValidateRulesetOptions`, `ValidationResult`, and all `ValidationIssueCode` values) are exported from the package root and included in `dist/*.d.ts` (see [`src/types.ts`](src/types.ts), [`src/matchingEngine.ts`](src/matchingEngine.ts), and [`src/validateRuleset.ts`](src/validateRuleset.ts)).

- **`isCompatible(wish, searcher, rules = [])`**: Evaluates bidirectional identity compatibility between a `Wish` and a `UserProfile` using `enrichment`, `acceptance`, `expansion`, and `cross_match` rules.
- **`validateRuleset(rules, options = {})`**: Pure, synchronous, deterministic rule-graph linter returning `{ valid, errors, warnings }` (supports `knownAttributes`, `knownTerms`, and `strictOrphans`).
- **`getExclusionConflicts(attributes, rules = [])`**: Identifies mutually exclusive attribute conflicts and returns `Conflict[]`.
- **`enrichAttributes(userAttributes, targetCategory, rules = [])`**: Returns deduplicated lowercase values enriched by matching `enrichment` rules.
- **`buildAcceptedSet(userAttributes, targetCategory, rules = [])`**: Builds a `Set<string>` of accepted values from matching `acceptance` rules.
- **`getExpandedDesired(desiredVals, category, rules = [], contextProfile = undefined)`**: Applies same-category `expansion` rules (optionally gated by `contextProfile`).
- **`getCrossMatchedDesired(desiredVals, category, rules = [], contextProfile = undefined)`**: Evaluates same-category `cross_match` rules bidirectionally.
- **`matchesAttribute(searcherVals, desiredVals, category, rules = [], contextProfile = undefined)`**: Checks attribute compatibility directly and via `expansion` / `cross_match` rules.

---

## License

Licensed under the [Creative Commons Attribution-NonCommercial 4.0 International Public License (CC BY-NC 4.0)](LICENSE).
