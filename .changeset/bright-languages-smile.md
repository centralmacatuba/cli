---
"@centralmacatuba/cli": minor
---

Introduce the Central Macatuba CLI foundation and its public command surface: localized Brazilian Portuguese and English interface with persistent language selection; profile-aware configuration, diagnostics, structured output, and safe secret handling; CM ID OAuth 2.0 Device Authorization/OIDC login with an encrypted local credential vault; and complete command coverage for the 31 public API SDK methods across 14 namespaces, including JSON export and calendar file generation.

Harden dependency management and CI with patched test/build dependencies, lockfile overrides, frozen installs, dependency auditing, Node.js 22/24 validation, typechecking, tests, build, smoke tests, and package-content checks. Add Changesets-based release automation, npm Trusted Publishing safeguards, GitHub Packages publication/reconciliation using the exact npm tarball, and pull-request preview publishing through pkg.pr.new. Document installation, commands, security boundaries, external integration prerequisites, and development/release workflows.
