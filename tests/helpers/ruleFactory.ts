import type { Rule } from '../../src/index.js';

export function createRule(overrides: Partial<Rule> = {}): Rule {
  return {
    rule_type: 'expansion',
    trigger_attribute: 'gender',
    trigger_value: 'man',
    target_attribute: 'gender',
    target_value: 'male',
    ...overrides,
  };
}
