# Changelog

## [1.3.4](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.3.3...matching-engine-v1.3.4) (2026-12-23)


### Bug Fixes

* **watchdog:** assign tracking issue via WATCHDOG_ASSIGNEE variable ([#127](https://github.com/wishboards/matching-engine/issues/127)) ([87ba169](https://github.com/wishboards/matching-engine/commit/87ba1696984602f824fcdbe090e8ef057a31fbeb))

## [1.3.3](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.3.2...matching-engine-v1.3.3) (2026-12-18)


### Bug Fixes

* **ci:** allow indirect dev-only semver-minor updates to auto-merge ([#121](https://github.com/wishboards/matching-engine/issues/121)) ([b7e595e](https://github.com/wishboards/matching-engine/commit/b7e595ed297045c469b236af03fe366f6a9aa2e9))
* **ci:** fix dependabot-automerge metadata keys, ecosystems, and gh repo flag ([#119](https://github.com/wishboards/matching-engine/issues/119)) ([c4b0a98](https://github.com/wishboards/matching-engine/commit/c4b0a984a4ad4e98f887c6ba7df54101d0258728))
* **deps:** update semver and minimatch@11.x in lockfile ([#123](https://github.com/wishboards/matching-engine/issues/123)) ([5effd3f](https://github.com/wishboards/matching-engine/commit/5effd3f962a3c36f236d93e46f0a596ae66ebb3f))

## [1.3.2](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.3.1...matching-engine-v1.3.2) (2026-11-28)


### Bug Fixes

* harden token boundary matching, deterministic duplicate rule refs, and CI/test coverage ([#109](https://github.com/wishboards/matching-engine/issues/109)) ([7ea0fa8](https://github.com/wishboards/matching-engine/commit/7ea0fa874ff416859a6d384a01ed2895ccf95a15))

## [1.3.1](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.3.0...matching-engine-v1.3.1) (2026-11-26)


### Build System

* **deps-dev:** bump the minor-and-patch group across 1 directory with 5 updates ([#104](https://github.com/wishboards/matching-engine/issues/104)) ([5388568](https://github.com/wishboards/matching-engine/commit/53885680268c784b501325a1f7f9ef56a27db552))

## [1.3.0](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.2.0...matching-engine-v1.3.0) (2026-11-26)


### Features

* add deterministic validateRuleset linter for rule conflicts and cycles ([#106](https://github.com/wishboards/matching-engine/issues/106)) ([c82efd2](https://github.com/wishboards/matching-engine/commit/c82efd2395316d8cacd5f4fdc9bf1616df9db817))

## [1.2.0](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.5...matching-engine-v1.2.0) (2026-10-31)


### Features

* **deps:** package dependency updates for deployment ([66d12cd](https://github.com/wishboards/matching-engine/commit/66d12cd2ed248dfc89f797ce5afdaa6abe0ea36f))

## [1.1.5](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.4...matching-engine-v1.1.5) (2026-10-18)


### Bug Fixes

* guard empty tokens in hasToken and expand mutation test coverage ([#91](https://github.com/wishboards/matching-engine/issues/91)) ([727478d](https://github.com/wishboards/matching-engine/commit/727478debe0e65b77129988b2b478ff167f4f722))

## [1.1.4](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.3...matching-engine-v1.1.4) (2026-10-09)


### Performance Improvements

* ⚡ Bolt: cache parsed triggers and targets to reduce GC overhead ([#56](https://github.com/wishboards/matching-engine/issues/56)) ([92d4927](https://github.com/wishboards/matching-engine/commit/92d4927210cd9e7f56c102789c08ecaacb8fc99f))

## [1.1.3](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.2...matching-engine-v1.1.3) (2026-08-18)


### Performance Improvements

* Index rule lookups to avoid O(N) filtering ([#54](https://github.com/wishboards/matching-engine/issues/54)) ([6ecfba9](https://github.com/wishboards/matching-engine/commit/6ecfba957f980b3635165317ea19c71a6f92522f))

## [1.1.2](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.1...matching-engine-v1.1.2) (2026-08-17)


### Bug Fixes

* 🔒 update Improper RegExp Escaping Leading to Potential Logic Error ([#33](https://github.com/wishboards/matching-engine/issues/33)) ([c5d0c1d](https://github.com/wishboards/matching-engine/commit/c5d0c1dbd8e2913518b0db6e4575cdb882bfca7b))
* mitigate prototype pollution in parseAttributesInput ([#32](https://github.com/wishboards/matching-engine/issues/32)) ([bcb1340](https://github.com/wishboards/matching-engine/commit/bcb134034d46db5131c99d7239a1fa092f4014f4))


### Performance Improvements

* **bolt:** ⚡ Optimize Rule Evaluation Traversal ([#35](https://github.com/wishboards/matching-engine/issues/35)) ([8c50235](https://github.com/wishboards/matching-engine/commit/8c50235ee7d092039b0eb6cbf5266eb83a2d18d2))
* **bolt:** ⚡ Pre-parse rule targets in getExpandedDesired ([#34](https://github.com/wishboards/matching-engine/issues/34)) ([44d8cb3](https://github.com/wishboards/matching-engine/commit/44d8cb348316e0be963b8f18c161f281f670901f))
* **bolt:** ⚡ Remove redundant normalizeToken in hasToken ([#44](https://github.com/wishboards/matching-engine/issues/44)) ([e0b6313](https://github.com/wishboards/matching-engine/commit/e0b63139a1a8a870a6e87768685108cbaa3556a9))
* Caching rules and parsed objects on high frequency `isCompatible` loops ([0266db9](https://github.com/wishboards/matching-engine/commit/0266db9682edaadf36670600affe6e3d65eecef7))
* evaluate expansion layers sequentially with early returns in matchesAttribute ([#52](https://github.com/wishboards/matching-engine/issues/52)) ([eee67a9](https://github.com/wishboards/matching-engine/commit/eee67a9b487d2c2542d65a15a370892f07a6d8f4))
* **matchingEngine:** cache compiled RegExp in hasToken ([#38](https://github.com/wishboards/matching-engine/issues/38)) ([184b22b](https://github.com/wishboards/matching-engine/commit/184b22b9896dd43943fc376c297e6cb23b88feba))
* **matchingEngine:** optimize normalizeArrayInput with native loop ([#48](https://github.com/wishboards/matching-engine/issues/48)) ([f4e599b](https://github.com/wishboards/matching-engine/commit/f4e599b3010598a0ee62e186df7ce88da0309d45))
* Optimize matching engine array operations and inner loops ([#47](https://github.com/wishboards/matching-engine/issues/47)) ([253e118](https://github.com/wishboards/matching-engine/commit/253e118605b791bd7b55dd6dd393619bda0b2728))
* optimize rule condition evaluation to O(1) filtering ([#36](https://github.com/wishboards/matching-engine/issues/36)) ([e7bd67f](https://github.com/wishboards/matching-engine/commit/e7bd67f38f03d1cd6efb4dc8b597935e8007c9e8))

## [1.1.1](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.1.0...matching-engine-v1.1.1) (2026-08-02)


### Bug Fixes

* add RELEASE_PLEASE_PAT token to release-please action ([#20](https://github.com/wishboards/matching-engine/issues/20)) ([323f0df](https://github.com/wishboards/matching-engine/commit/323f0df4873a637dfafa3e7a87b50ae1ca442e7a))
* generalize implicit attribute matching to be configuration-driven ([#18](https://github.com/wishboards/matching-engine/issues/18)) ([373058e](https://github.com/wishboards/matching-engine/commit/373058e29d73768f3b20ca9a0520b1c58807fb1a))

## [1.1.0](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.0.2...matching-engine-v1.1.0) (2026-08-02)


### Features

* align repository & workflow standards with wishboard ([fdf80ea](https://github.com/wishboards/matching-engine/commit/fdf80ea2520662dc94f4a74ae01e922016c9fc2f))

## [1.0.2](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.0.1...matching-engine-v1.0.2) (2026-08-02)


### Bug Fixes

* use npm 11.5.1+ for OIDC trusted publishing support ([0ca917d](https://github.com/wishboards/matching-engine/commit/0ca917d12c0815646afd9c6012261cb74978fcc5))

## [1.0.1](https://github.com/wishboards/matching-engine/compare/matching-engine-v1.0.0...matching-engine-v1.0.1) (2026-08-02)


### Bug Fixes

* establish repository standards and set up CI ([7c970e2](https://github.com/wishboards/matching-engine/commit/7c970e290cf9d4f804fbc331db5621b45bce2b1c))
