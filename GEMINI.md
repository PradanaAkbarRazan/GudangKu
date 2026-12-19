
# GudangKu — Project Instructions

## 1. Project Overview
GudangKu is an Inventory Management & Stock Prediction project.

This repository integrates three courses:
- PemWeb: main web application.
- Kriptografi: cryptographic implementation.
- Keamanan Komputasi dan Siber: security implementation.

## 2. Repository Structure
- PemWeb/: active Next.js application.
- Kriptografi/: cryptographic project.
- security/: security documentation and implementation.
- tests/: shared project tests.
- docs/: shared documentation for all courses.
- .github/: GitHub configuration and workflows.

The active web application is inside PemWeb/.
Do not confuse PemWeb-vite-archive with the active application.

## 3. Development Principles
- Continue existing architecture. Do not rebuild the project.
- Preserve existing features and database structure.
- Prefer minimal, targeted changes.
- Avoid unnecessary dependencies and refactoring.
- Read existing implementations before proposing changes.
- Keep implementations consistent with existing conventions.

## 4. Technology
- Next.js, React, TypeScript, Tailwind CSS.
- Prisma and PostgreSQL.
- Better Auth.
- Vitest and Playwright.
- Zod.

Check actual package versions and implementation before making assumptions.

## 5. Security Rules
- Never read or display .env, .env.local, .env.test, or credential files.
- Never expose API keys, passwords, tokens, or database credentials.
- Use synthetic test data only.
- Never reset or migrate a database unless its test environment is verified.
- Enforce authentication, authorization, and ownership on the server.

## 6. Git Restrictions
The repository owner handles all Git operations.

NEVER execute:
- git add
- git commit
- git push
- git pull
- git merge
- git switch / checkout
- git reset
- git stash
- git clean
- git tag

Read-only Git inspection is allowed.

## 7. Agent Working Rules
- Understand existing code before changing it.
- Do not duplicate existing implementations.
- Do not make unrelated changes.
- Run only relevant tests.
- Never claim tests passed unless actually executed.
- Report changed files and actual test results.
- Ask before destructive operations.
- Keep explanations and implementation focused.

## 8. Current Academic Scope
Current priority:
- Modul 12 Praktikum PAW.
- Tugas 3 PemWeb, release v0.3.

Modul 13 and 14 belong to the next development stage and Final Project v1.0.
Do not start those tasks unless explicitly requested.
