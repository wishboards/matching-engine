# Contributing to `@wishboards/matching-engine`

Thank you for your interest in contributing to `@wishboards/matching-engine`!

## Prerequisites

- **Node.js `>=22.0.0`** (CI runs tests on Node.js 22.x, 24.x, and 26.x).

## Development & Setup

1. **Clone the repository**:

   ```bash
   git clone https://github.com/wishboards/matching-engine.git
   cd matching-engine
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Run quality checks, tests, and build**:

   ```bash
   npm run lint           # Run ESLint (use npm run lint:fix to auto-fix)
   npm run type-check     # Type-check source (tsconfig.json) and tests (tsconfig.test.json)
   npm run format:check   # Verify Prettier formatting (use npm run format to write)
   npm test               # Run unit tests once via Vitest
   npm run test:watch     # Run Vitest in watch mode
   npm run test:coverage  # Run unit tests with V8 coverage reporting
   npm run test:mutation  # Run mutation tests via Stryker
   npm run build          # Build ESM JavaScript and .d.ts files into dist/
   ```

> **Pre-commit Hook**: Husky runs `lint-staged` on commit (ESLint `--fix` + Prettier on `*.{ts,tsx}`, and Prettier on `*.{js,jsx,json,css,md,yml,yaml}`).

## Pull Request Guidelines

1. **Conventional Commits**: Commit messages and PR titles must use Conventional Commits format (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) with the type at the very start of the subject (do not lead with an emoji).
2. **Quality Gates**: Ensure `npm run lint`, `npm run type-check`, `npm run format:check`, `npm run build`, and `npm run test:coverage` all pass. Add unit test coverage for any new rule evaluation, validation, or matching behavior.
3. **Zero Dependencies**: `@wishboards/matching-engine` is designed to have zero runtime dependencies. Do not add external npm packages to `dependencies`.
4. **Documentation**: Keep TSDoc comments in `src/*.ts` up to date whenever public exports, signatures, or validation issue codes change, and update `README.md` only for high-level features or quick-start examples. Do not manually edit `CHANGELOG.md` (managed automatically by `release-please`).

## License

By contributing, you agree that your contributions will be licensed under the package's [CC BY-NC 4.0 License](LICENSE).
