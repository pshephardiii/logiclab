# LogicLab — Initial Implementation Plan

Status: active plan; truth-table milestone implemented · October 12, 2026

Current roadmap — December 14, 2026: the next substantial release is the [demo teaching flow and AI-assisted review](demo-teaching-release.md), following the deployed practice sandbox and separate portfolio. Branch 042 refines the [instructor/class workspace and course-grading plan](instructor-class-workspace.md); proposed next is `043-feat-instructor-workspace`, subject to numbering review. Follow with separate scheduling/course-grading, gradebook/student-review and document branches, then the remaining conceptual/student/review/AI and guided-release work. Genuine-account product audits remain a subsequent milestone. Historical proposals below retain their original context; no implementation or deployment is claimed by this planning update.

Product decisions: see [Product Direction](product-direction.md) for the agreed account roles, instructor preview, assigned-work privacy, truth-table interaction, exercise order, and future problem-set settings. Those decisions supersede any corresponding open questions below.

Data direction: see [Data Design](data-design.md) for the reusable problem library, separate definitions and attempts, immutable problem versions, and proposed persistence model.

Setup update: the initial scaffold uses npm workspaces with `apps/web` (React/TypeScript + Vite), `services/api` (Node.js/TypeScript + Fastify, tested with Jest), and `tools/contracts` (shared Zod contracts). Both applications will eventually deploy to AWS; the cheapest viable topology remains to be evaluated. These confirmed setup choices supersede the pnpm/Turborepo and directory suggestions below. See the root README for current commands and structure.

Source: `LogicLab_Get_Started_Plan.docx`, version 0.1. This plan translates the starter document into reviewable implementation branches. Its recommendations are planning inputs, not settled requirements or authorization to publish, provision services, or implement every feature. The repository now contains the scaffold and truth-table vertical slice; later milestones remain planned.

## Purpose and intended experience

Build a public, portfolio-quality formal-logic learning project that potential employers can understand, run, and evaluate. The product should demonstrate both thoughtful interaction design and reliable full-stack engineering: scoped permissions, deterministic grading, transactional state changes, verified payment events, and durable scheduled work.

The proposed first complete journey is: an instructor creates a class and publishes truth-table exercises; a student joins and submits answers; the instructor reviews progress; simulated checkout changes class entitlements through a verified event; scheduled reminders appear in an observable outbox.

Deliver a polished truth-table vertical slice before expanding into the complete journey. Proof checking, adaptive learning, real payments, a course catalog, separate admin applications, and microservices remain later possibilities.

## Beginning steps

1. Confirm the initial audience, learning objective, and smallest truth-table exercise experience. Sketch the student exercise screen and instructor assignment flow before building them.
2. Choose a project license and public repository identity. Initialize Git locally, then prepare a concise README explaining the problem, proposed scope, and local setup. Creating the public remote is a separate publication step.
3. Record initial architectural decisions: a modular monolith, a pure TypeScript logic engine, and simulated payments. Authentication now uses Cognito email/password with confirmation and recovery; AWS application hosting remains unresolved.
4. Bootstrap the workspace, frontend, API, shared configuration, contracts, and logic-engine package. Add a local Postgres service and a documented development command.
5. Deliver a small browser-to-API truth-table flow with meaningful engine tests. Use it to validate notation, input behavior, feedback, and visual design.
6. Add classroom workflows and persistence incrementally. Introduce migrations when the first persisted domain model is defined; avoid creating every suggested table upfront.
7. Keep setup instructions, screenshots, decision records, and evidence of important tests current as branches land.

Local database direction: run PostgreSQL in Docker Compose and expose a local connection for DBeaver. Document the host, port, database, development credentials, and volume/reset commands when persistence is introduced. The first truth-table slice can run without a database; retain database setup as foundation work before classroom persistence.

## Proposed architecture

Use npm workspaces; React, Vite, and TypeScript for the web app; Fastify for the API; Jest for engine/backend tests; and Zod for boundary validation. PostgreSQL in Docker with DBeaver access is planned; MikroORM/PostgreSQL is selected for persistence; Cognito integration details remain future decisions.

```text
apps/web                 Student and instructor interface
services/api             Modular REST API
services/worker          Job execution entry point, introduced when needed
tools/logic-engine    Pure parser, evaluator, and truth-table generator
tools/contracts             Request/response schemas and shared types
packages/db              Schema, migrations, and seed data
tsconfig.base.json       Current shared TypeScript configuration
packages/payments        Provider boundary and simulator, introduced with billing
infra                    Local services and deployment configuration
docs                     Plan, architecture decisions, and portfolio evidence
```

Keep identity, classes, memberships, exercises, submissions, billing, event ingestion, and notifications as explicit API modules. Start with one API deployment and one database. Durable jobs may initially run through an API command or protected trigger; a separate always-on worker is not required for the first demo.

## Preliminary branch plans

Branch names follow [the numbered naming convention](../conventions/branch-naming-conventions.md). Branch `002-feat-truth-table-practice` is implemented; other entries describe proposed work. The bootstrap is intended for the initial `main` commit; its proposed `001` branch can be used for remaining foundation work. Merge each into `main` after its acceptance checks pass. Create dependent branches from the updated `main`; split a branch further if it becomes difficult to review. Each branch should include its relevant documentation and tests.

### 1. `001-chore-project-foundation` — A reproducible starting point

Depends on: initial repository and license decisions.

- Establish workspace tooling, web/API shells, shared configuration, and package boundaries.
- Add `/health`, local Postgres configuration, `.env.example`, and CI for linting, type checking, tests, and builds.
- Write the README and initial architecture decisions. Keep secrets and private data out of tracked files.

Done when: a fresh checkout can follow documented setup commands, render the web shell, reach API health, and pass CI. Empty packages need no placeholder tests.

Open product/design questions:

- Who is the first learner: an introductory college student, a self-directed learner, or another audience?
- Which employer audience should the presentation emphasize: frontend, backend, or full-stack roles?
- What visual tone, naming, and accessibility baseline should guide the interface?
- Which license and contribution expectations fit a public portfolio project?

### 2. `002-feat-truth-table-practice` — The first usable vertical slice

Depends on: foundation.

Implemented as the first feature branch after the scaffold. Begin with one formula, a documented grammar, and a deterministic truth table; then connect the engine to the API and browser. No accounts or database are required for this slice.

- Define a small grammar for negation, conjunction, disjunction, and implication, with explicit precedence and associativity.
- Implement parsing, evaluation, and truth-table generation in the pure engine package.
- Connect an API endpoint to an interactive practice screen with clear syntax errors and answer feedback.
- Test parser/evaluator edge cases, malformed inputs, and known truth tables; cap formula size to bound work.

Done when: a visitor can enter or select a formula, complete a truth-table exercise, and receive deterministic feedback through the real API. The UI handles loading, empty, invalid, and error states and works with keyboard input.

Implementation outcome: parser, evaluator, deterministic tables, independent-practice API, feature-based browser components, Check answers, and Show/Hide solution. See [verification and walkthrough](../verification/truth-table-verification.md) for evidence and remaining limitations.

Resolved defaults: given variable columns; all distinct compound subexpressions as answer columns; symbols plus `! & | ->`; checking on request; solutions alongside entries; four variables, 256 characters, and 32 recursive nesting levels. Practice is currently anonymous and not persisted. Future assignment defaults, saved practice, and authentication remain in [Product Direction](product-direction.md).

### 3. `003-feat-classroom-access` — Users, classes, and scoped permissions

Auth foundation slice: development CloudFormation template, Cognito adapter, role-preserving signup provisioning/cleanup, encrypted persistent sessions, and cookie/origin helpers. Auth HTTP routes now include strict validation, origin checks, cookies, rate limiting, and confirmation/recovery operations. Account screens now support signup, confirmation/resend, login, recovery/reset, logout, and session restoration. The developer provisioned Cognito and verified core live flows; resend and token refresh remain to verify. Instructor class creation/listing/detail and its frontend screen are implemented with scoped access checks. Invitation generation and student redemption/enrollment are implemented, with scoped reads and duplicate/race handling. See [instructor classes](../api/classroom-api.md). See [Cognito development guide](../development/cognito-development.md).

First slice: Docker PostgreSQL configuration, the `tools/db` MikroORM workspace, initial users migration, DBeaver instructions, and CI database tests. Docker is configured locally; the migration and three database integration checks passed against a fresh disposable PostgreSQL database.

Depends on: truth-table practice.

- Integrate Cognito email/password signup, email confirmation/resend, login, logout, sessions, and password recovery/reset. Avoid account-enumeration responses.
- Add instructor class creation, invitation codes, student enrollment, and role-specific navigation.
- Add Docker PostgreSQL, DBeaver connection documentation, initial migrations, and synthetic application users linked to development Cognito identities. Enforce permissions on the server for each resource.
- Test unauthorized access, cross-class access, and cross-organization isolation if organizations are introduced here.

Done when: an instructor can create a class, a student can join, and requests cannot access another instructor's resources or instructor-only actions. Demo accounts can reproduce the flow.

Agreed defaults: anyone can register as an instructor; separate student/instructor roles; one instructor owner per class; invitation-code enrollment; students may join multiple classes across instructors. Institutions, co-instructors, MFA, and SSO are deferred. Include email verification and password recovery now. Use Cognito's default email sender for development/controlled demo and SES before broader public registration.

Open implementation/design questions:

- How will Cognito tokens/session cookies be handled, and how will app users and roles be provisioned consistently?
- Which development user-pool/app-client configuration, region, and environment separation should we use?
- How do invitation codes expire, get replaced, and communicate invalid or expired states?
- How should future class archival and enrollment removal interact with retained work? The class/enrollment schema is implemented with MikroORM/PostgreSQL.
- Which SES identity, delivery setup, and production-access steps are needed before public registration?
- Should employers use isolated seeded accounts, a guest demo session, or self-registration?

### 4. `004-refactor-codebase` — Structure and maintainability

Depends on: the completed classroom-access branch.

- Review feature boundaries, shared frontend state, route composition, and backend route/handler/service/store responsibilities.
- Reduce duplication in API clients, request handling, role guards, and class-list state where a common abstraction is justified.
- Make naming and file organization consistent; preserve the API contracts, database mappings, user workflows, and permission boundaries.
- Improve regression coverage where needed to prove behavior remains unchanged. Keep migration generation unchanged unless a concrete defect requires repair.

Done when: the agreed restructuring is reviewable and existing behavior passes verification. Add no new product features or intended behavior changes. Decide the precise refactor slices after reviewing this branch; assignments remain subsequent work.

### 5. `005-feat-problem-library` — Reusable instructor-authored problems

Depends on: completed classroom access and codebase refactoring.

Build a private instructor-owned truth-table library. Problems are independent of classrooms: later sharing/assignment records connect specific published versions to classes. Publishing does not grant student access. Classroom practice sharing, assignments, grading, derivations, and student-saved personal problems are deferred.

Commit-sized slices:

1. **Persistence foundation (implemented):** mutable `Problem` drafts, immutable `ProblemVersion` snapshots, ownership, archive timestamps, migrations, and database behavior tests.
2. **Private library API (implemented):** shared contracts, owner-scoped create/list/detail/update operations, formula validation using the existing engine, and authorization tests.
3. **Publishing and archiving (implemented):** atomic version numbering/snapshot creation, published-version reads, archive/restore operations, and concurrency/history tests. Archived drafts cannot be edited/published until restored; archived records remain readable to their owner.
4. **Instructor library pages (implemented):** navigation, create/edit forms, draft and version views, preview using existing truth-table components, archive/restore controls, and regression tests.
5. **Verification/documentation (completed locally):** automated checks, PostgreSQL integration tests, a synthetic-session browser workflow, verification evidence, and a local PR draft. See [verification](../verification/problem-library-verification.md).

Agreed content: title, optional instructions, truth-table formula, and instructor owner. Drafts remain mutable after publishing; each publication creates a new immutable content snapshot. Archive hides the problem from the active library without deleting its versions or future classroom references. No classroom ID belongs directly on a reusable problem.

Publishing uses the recommended default: each explicit publish creates a new version, even for unchanged content. The UI offers preview for both drafts and published versions. Saved definitions use an explicit data-format version; historical engine/grammar compatibility remains a requirement before graded assignments.

Done when: instructors can manage only their own library, publish and retain stable snapshots, preview tables, archive/restore problems, and retain data after reloads. Students receive no new library access in this branch.

### 6. `006-feat-assignments-and-progress` — Assign work and review submissions

Depends on: classroom access and the reusable problem library.

Agreed defaults: one class per assignment; title, optional instructions, and ordered published problem versions; immutable content/policy after publication; reversible archiving; mutable saved student work followed by one final submission; feedback on submission; instructor-controlled solution access off by default. Deadlines and late-work rules are deferred.

Keep assessment, feedback timing, and solution access independent. Future completion-only/ungraded work and immediate wrong-answer feedback are documented directions, not implemented modes. See [Product Direction](product-direction.md) and [Data Design](data-design.md).

Commit-sized slices:

1. **Persistence foundation (implemented):** assignment and ordered-item entities, independent policy defaults, additive migration/snapshot, and database constraint/retention tests. No student work or HTTP endpoints yet.
2. **Instructor assignment API (implemented):** scoped draft authoring, ordered item replacement, transactional publication/archiving, ownership validation, and published-content locks.
3. **Instructor assignment pages (implemented):** class-scoped authoring and publication controls using the library's immutable versions.
4. **Student attempts/submission (implemented):** enrollment-scoped assignment reads, saved incomplete answers, one final submission, server evaluation, and backend feedback/solution policy.
5. **Student/instructor pages (implemented):** completion workflow, persisted state after reload, and assigned submission review.
6. **Final verification/documentation (completed):** authorization/lifecycle/concurrency checks, browser walkthrough, and local PR draft.

Done when: instructors assign pinned content to enrolled students, students save and submit work, instructors review scoped results, and invalid transitions/access are rejected. Student work uses one revisioned attempt per student/assignment, item-keyed answers, a frozen final evaluation, and solution release only after submission when enabled; do not expand into instant feedback or completion-only grading in this branch.

### 7. `007-feat-simulated-billing-and-entitlements` — Reliable event-driven access

Depends on: classroom access and assignments/submissions. Current branch: `007-feat-simulated-billing-and-entitlements`.

Scope: individual instructor **one-time payments per class**, simulated with no real charges. Institution subscriptions remain a future branch. Unlock new assignment publication; keep existing published work and student/instructor access after expiration or refund. Start with a configurable 180-day period from verified payment; pricing is demo configuration, not a commercial decision. See [agreed billing direction](product-direction.md#agreed-individual-class-simulator-scope).

Commit-sized slices:

1. **Persistence foundation (implemented):** shared billing plans, plan-linked class purchases with purchased-term snapshots, capability grants, and provider event receipts; exact field interfaces/enums; additive migration/snapshot and database constraints/retention tests. No checkout, webhook, or publication enforcement yet.
2. **Provider simulator (implemented):** provider boundary, server-selected plan-term snapshots, local checkout sessions, signed success/failure/refund events, strict verification, and clearly labeled no-charge notices. HTTP endpoints, persisted checkout creation, and scenario controls are implemented in slice 3. See [simulator development](../development/simulated-billing.md).
3. **Transactional event processing (implemented):** owned idempotent checkout persistence, signed raw-body webhook and owned simulator controls, atomic receipt/grant writes, duplicate/hash conflict detection, source ordering, terminal refunds, rollback/retry coverage, and opt-in bootstrap. See [billing API](../api/billing-api.md).
4. **Publication entitlement enforcement (implemented):** new publication requires a currently valid class capability grant, independently of funding type and billing-route configuration. Class locks serialize the decision with refunds. Existing publications, student work, review, and archive/restore remain available.
5. **Instructor billing UI (implemented):** instructor-only `/billing`, paginated active plan/history reads, class coverage snapshots, retry-safe checkout intents, explicit success/failure/refund controls, loading/error/reload states, and a repeatable local demo-plan seed. No real charges or institution subscriptions.
6. **Verification/documentation (completed):** lifecycle/concurrency and retained-work checks, Chrome desktop/mobile walkthrough, public [verification evidence](../verification/simulated-billing-verification.md), and ignored local PR draft.

Done when: a verified simulated payment activates class coverage, expiration/refund prevents new publication while retaining existing work, and duplicate/out-of-order delivery cannot incorrectly grant or restore access. Browser success cannot authorize access. A future subscription can issue/renew grants without rewriting assignment authorization.

`BillingPlan` is implemented and referenced by individual `ClassPurchase` records with purchased-term snapshots. It supports one-time or recurring catalog terms; checkout will only allow active one-time plans in this branch. A later institution/subscription branch will add `Institution`, `InstitutionMembership`, and institution-owned `Subscription` records referencing the same plans and supplying class entitlements. Membership is separate from instructor class ownership and funding coverage. Recurring payment processing and institution management remain outside branch 007.

Open later product questions: real pricing, commercial duration/refund rules, repeat-course handling, and institution subscription allocation/membership/renewal. These do not authorize implementing real charges or institution management in this branch.

### 8. `008-feat-durable-jobs-and-history` — Observable background work

Depends on: simulated billing and its coverage model. No assignment deadline feature is required.

Agreed scope: **operator-only, report-only billing reconciliation**, with durable schedules, jobs, execution attempts, and findings. The job inspects billing across the platform; instructors do not trigger it or see operational findings by default. No public job endpoints, instructor job page, admin account role/UI, repairs, email, notification outbox, or assignment reminders in this branch.

Commit-sized slices:

1. **Persistence foundation (implemented):** disabled-by-default interval schedules, distinct scheduled/manual jobs, lease and retry fields, execution history, structured findings, enum/field interfaces, additive migration/snapshot, and database constraint/retention tests. No scheduling or execution yet.
2. **Scheduler and worker cycles (implemented):** per-job registry defaults (hourly reconciliation initially), idempotent disabled setup preserving operator edits, bounded occurrence enqueueing/catch-up, concurrent `SKIP LOCKED` claims, timed handlers outside claim transactions, bounded retries, expired-lease recovery, and fenced atomic finalization. Reusable cycle functions return counts; CLI entry points follow in slice 4. No always-on process or AWS resource.
3. **Billing reconciliation (implemented):** operator runtime with a real report-only handler, bounded repeatable-read/read-only financial scans, explicit discrepancy predicates and limit errors, fenced atomic findings/results, snapshot concurrency tests, no financial mutations, and deduplicated retry reports.
4. **Operator CLI and automation wiring (implemented):** idempotent setup, enable/pause preserving timing, manual enqueue, bounded scheduler/worker commands, paginated list/findings, consistent attempt inspection, safe JSON/error output and cleanup, explicit exit codes, and compiled entry points for external automation. No automatic trigger is installed. See the [operator CLI](../development/operator-jobs.md).
5. **Verification/documentation (completed):** automated concurrency/recovery/rollback checks, fresh compiled CLI walkthrough, report-only financial-state verification, public [verification evidence](../verification/durable-jobs-verification.md), and ignored local PR draft.

Done when: reconciliation can be manually enqueued or scheduled, executes reliably across retries/restarts, records inspectable database-backed findings, and changes no billing/access state. CLI prints a summary and job/run identifiers; logs are diagnostic rather than the authoritative history. Build automation-ready cycles now, without enabling automatic execution. See [background-job design](background-jobs.md).

Later decisions: production trigger/hosting, longer-term retention, automated repair policy, notifications, and an authorized admin UI for schedule enablement/interval changes. That UI needs backend permissions, per-job interval bounds, audit history, and a defined `nextRunAt` recalculation policy; queued jobs remain unchanged. Institution subscriptions remain separate work.

### 9. `009-chore-public-demo-and-portfolio` — An employer-ready release

Depends on: the complete student/instructor journey and durable jobs. Current branch: `009-chore-public-demo-and-portfolio`.

Agreed direction: per-visitor isolated demo workspaces with synthetic instructor/student identities, same-workspace role switching, resettable assignments, and unpaid/funded simulated billing scenarios. Expiration blocks access independently of scheduled cleanup. No per-visitor Cognito accounts or real charges. The existing portfolio will link to the application; low-cost hosting is still to be selected rather than assuming AWS now.

Follow the commit-sized sequence and isolation/reset design in [Public Demo Direction](public-demo.md). Slice 1 implements only the workspace persistence root, lifecycle fields/checks, expiry indexes, migration/snapshot, and database tests. Slice 2 adds the internal demo identity/session foundation and policy/isolation tests. Slice 3 adds transactional seed/reset, unpaid/funded simulator scenarios, published sample work, narrow demo-only deletion guards, and concurrency/rollback tests. Slice 4 adds opt-in demo lifecycle/resource HTTP access, the demo UI, request-local transaction binding, invitation isolation, cookie/rate policies, and storage capacity enforcement. Slice 5 adds bounded expired-workspace deletion, concurrency/retention tests, and the disabled-by-default demo_cleanup durable job with operator commands and retry/history coverage. The next documentation slice adds a reviewer walkthrough and architecture overview, linked from the README. External trigger installation, final deployment/browser verification, shared production limits, and hosting remain later work.

Done when: a reviewer can run the project locally and explore an isolated hosted instructor/student journey without personal classroom data or payment details. Verify cross-workspace isolation, reset/cleanup behavior, resource limits, the walkthrough, and published links before claiming completion.

Remaining decisions: configurable idle/absolute lifetime defaults and capacity limits; acceptable cold starts; hosting budget/provider/automation trigger; demo history retention and screenshots. Prepare deployment for review before provisioning paid resources or publishing.

## Scope and decision checkpoints

Resolve exercise interaction and notation before branch 2; identity, instructor eligibility, and tenancy before branch 3; grading/retry/deadline semantics before branch 4; billing ownership and entitlement policy before branch 5; and demo isolation plus hosting costs before branch 7. Record settled decisions in short ADRs rather than treating this plan as a permanent specification.

If scope grows, release the polished logic-practice experience first and keep classroom, billing, and jobs as explicit follow-up milestones. Do not claim the full portfolio acceptance criteria until those flows are implemented and verified.

## Portfolio release acceptance

- Documented local startup works from a fresh checkout with migrations, synthetic seeds, and a demo login path.
- The public demo presents a coherent student/instructor journey and clearly identified simulated billing.
- Tests demonstrate resource isolation, deterministic grading, verified and idempotent payment events, refunds, and reconciliation.
- Scheduled work survives retries and restarts and exposes useful execution history.
- The interface has clear feedback, keyboard usability, responsive layouts, and useful loading/error states.
- The repository explains what was built, why key decisions were made, how to verify behavior, and what remains limited.
- Public artifacts contain no secrets, real payment credentials, or real student/customer data.

Implementation dates and hosting commitments remain open. Sequence work by completed, reviewable behavior rather than committing to a calendar before the early product decisions are settled.

## Next branch scope

After finishing `003-feat-classroom-access` (including student invitation redemption/enrollment and final verification), the agreed next branch is `004-refactor-codebase`. Focus solely on structure, consistency, and maintainability, with no new features or intended behavior changes. Include this direction in the classroom-access branch's local PR draft.

### Completed problem-library branch

`004-refactor-codebase` and `005-feat-problem-library` are complete. The first slice adds problem/version entities, additive migrations and a snapshot, publication immutability checks, and persistence tests. Local development/test databases have the migration applied. The second slice adds owner-scoped private-library contracts/API, formula validation, and access/persistence tests. The third slice adds publishing, owner-scoped version history, archive/restore, archive filters, and concurrency checks. The fourth slice adds the instructor library page, saved-draft publication, paginated history, isolated previews, and archive/restore controls. Final local verification is complete and the ignored PR draft is prepared. See [verification evidence](../verification/problem-library-verification.md) for checks and limits. No new student access exists.

### Completed assignment branch

`006-feat-assignments-and-progress` is complete. The first slice adds assignment/item entities, an additive migration and snapshot, independent policy defaults, and ten new database tests. The test database has the migration applied; existing development checkouts should run `npm run db:migrate`. The second slice adds scoped instructor assignment authoring, pinned ordered occurrences, transactional publication/content locks, archive/restore, and route/PostgreSQL tests. See the [assignment API](../api/assignment-api.md). The third slice adds instructor-only `/assignments` navigation, class selection, ordered published-version selection, draft authoring, publication, archive/restore, pagination/retries, and frontend regression coverage. A local synthetic-session Chrome/PostgreSQL walkthrough passed desktop/mobile workflows. The fourth slice adds enrollment-scoped student reads, revisioned per-item saves, one immutable final submission/result, after-submission feedback and optional solutions, retention, and concurrency tests. See the [student-work API](../api/student-work-api.md). The fifth slice adds `/work` for student completion, explicit per-item saving and final confirmation, read-only result restoration and protected solutions, plus final-only instructor submission review and owner-scoped review endpoints. Automated and synthetic-session Chrome/PostgreSQL checks passed desktop/mobile workflows. Final branch verification/documentation is complete and the ignored local PR draft is prepared. See [verification evidence](../verification/assignments-and-progress-verification.md) for checks and limitations.

### Completed durable-jobs branch

`007-feat-simulated-billing-and-entitlements` is complete; see [billing verification](../verification/simulated-billing-verification.md). `008-feat-durable-jobs-and-history` is complete. Scheduler/worker cycles and policy/setup foundations are implemented; the reconciliation handler and operator runtime are also implemented. Operator CLI commands are implemented; final branch verification and documentation are complete, with the ignored local PR draft prepared. See [verification evidence](../verification/durable-jobs-verification.md). Existing development checkouts should apply the additive migration with `npm run db:migrate`; no schedules or jobs are seeded or started by this slice.

## Completed feature: 010-feat-assignment-learning-modes

Branch 010 now implements all-mode authoring/publication, transient checks, private practice saves, complete-cell finalization, independent solution release, instructor/student controls and demo template 2. See [learning-mode verification](../verification/assignment-learning-modes-verification.md). The temporary publication gates are removed.

Next: `011-feat-immediate-answer-feedback`, following the small slices in [assignment learning modes](assignment-learning-modes.md#immediate-feedback-011-feat-immediate-answer-feedback). Slice 1 adds shared policy/capability rules. Slice 2 adds the immediate-feedback persistence enum/checks, preserving migration and guarded rollback; slice 3 enables API authoring, reads and transient checking with immediate policies. UI controls and automatic feedback follow separately. Deliberate local demo QA, a correctness/structure/readability audit, and a costed deployment follow this feature on separately numbered branches. No hosting is part of branch 011.

## Completed feature: 011-feat-immediate-answer-feedback

Immediate feedback now supports instructor authoring, persisted policies, authorized transient checks, debounced student feedback, cancellation and manual retries, and resettable demo template 3. Final automated and focused local Chrome checks passed; see [verification evidence](../verification/immediate-answer-feedback-verification.md). Apply the additive migration before rollout; rollback cannot discard active immediate policies.

Completed branch: `012-feat-unsaved-work-protection`, following the [small-slice plan](unsaved-work-protection.md). Slice 1 adds the shared registration/dialog/navigation foundation. Slice 2 protects dirty student answers, same-page class/assignment changes and reloads; slice 3 protects instructor assignment and problem-library drafts. Slice 4 protects deliberate session/demo controls and preserves forced expiry redirects. Automated branch verification and the ignored PR draft are complete; [manual QA remains deferred](../verification/unsaved-work-protection-verification.md). The subsequent duplication feature moved the QA/audit/deployment sequence; use the current sequence below. Do not treat focused feature verification as exhaustive demo QA or a hosted release.

## Completed feature: 013-feat-duplicate-assignment

Before the dedicated QA pass, implement same-class duplication into a fresh draft. Slice 1 adds the owner-scoped transactional persistence operation, saved-source locking and PostgreSQL coverage. Slice 2 adds the instructor-only normal/demo duplication endpoint and HTTP/access regression checks. Slice 3 adds the editor action, scoped client support, unsaved-work confirmation, and explicit recovery without automatic retries. Final automated verification and local PR notes are complete; see the [feature plan](duplicate-assignment.md) and [verification evidence](../verification/duplicate-assignment-verification.md). Explicit saves, publication checks and unsaved-work protection are retained. The focused `014` QA pass and `015` results-release branch supersede the earlier audit/deployment numbering. Remaining MVP features precede the UI/visual audit and portfolio sandbox; comprehensive manual QA remains deferred.

## Current branch: 014-test-demo-qa

Use the [manual QA runbook](../qa/manual-qa-runbook.md) for explicit actions/expected results and the [results, findings and change ledger](../qa/findings-and-changes.md) for run/commit/browser evidence, reproducible issues, fix commits and retests. The plan starts with every manual case Not run. Document fixes in small slices even if the full branch becomes large; preserve failed-run history and distinguish automated evidence from manual results. The code audit and sandbox deployment remain later branches.

## Completed feature: instructor-authored conceptual questions (`017`)

Branch `017-feat-conceptual-questions` implements instructor-authored true/false and single-answer multiple-choice questions using existing immutable problem versions, mixed assignments and independent grade/answer release. Student saves/checks, completion-only and private-practice flows, instructor final review and demo template 4 are implemented. Final automated checks and focused real-API Chrome journeys passed; see [feature decisions](conceptual-questions.md) and [verification evidence](../verification/conceptual-questions-verification.md). No schema migration or semantic reasoning engine is required. The branch also fixes the reproduced development watcher shutdown issue. The user subsequently chose `018-docs-derivation-planning` before the UI/visual audit and portfolio sandbox; see [derivation planning](logical-derivations.md). Earlier audit branch numbers are superseded.

## Small feature candidate: biconditional support

Branch `016-feat-biconditional-support` implements `↔`/`<->` and `~` across the shared engine, API workflows, local validation and keyboard guide. Biconditional binds below implication and repeated biconditionals require explicit grouping; old identifiers and resource bounds are preserved. No migration or derivation rules. Automated checks and a focused local Chrome walkthrough passed; see the [notation plan](biconditional-support.md) and [verification evidence](../verification/biconditional-verification.md). Next proposed feature: `017-feat-conceptual-questions`, followed by the UI/visual audit and portfolio sandbox.

## Pre-deployment UI and UX audit

After functional QA, complete a dedicated UI/UX audit before public deployment, separate from the planned code correctness/maintainability audit. Assess visual consistency, accessibility, navigation/task flow, all interface states and responsive layouts across student, instructor, anonymous and demo experiences. Agree the visual direction and accessibility target first, then deliver focused fixes with before/after evidence and regression checks. See [audit scope and completion criteria](ui-ux-audit.md). Assign an unused numbered branch when scheduled; this additional release-readiness step supersedes any earlier shorthand implying deployment immediately follows the code audit.

## Required before initial deployment: instructor-controlled results release

Active branch `015-feat-instructor-controlled-results-release`: introduce independent grade-release and answer-reveal controls for graded work, with server-enforced withholding and a student pending-grade state. Completion-only acknowledges completion immediately and has only answer-reveal controls. Answer access remains separately controlled, as decided October 29. Slice 1 adds the standalone timing contract and visibility predicate; subsequent slices add persistence, compatibility, disclosure enforcement and UI. Preserve historical result visibility and existing published completion-only assistance. See [release decisions, compatibility and slices](instructor-results-release.md).

The instructor-results-release branch is an explicit prerequisite for initial deployment, including the public demo. Complete its design decisions, implementation and verification before the deployment branch proceeds to publishing. Previously suggested branch numbers do not determine this dependency; update final sequencing when scheduling the work.

## Portfolio sandbox sequencing — October 29

The agreed target is a presentable portfolio MVP, not exhaustive contingency certification. Independent results release (`015`), biconditional/tilde notation (`016`) and instructor-authored conceptual questions (`017`) are implemented. The user has moved propositional derivations ahead of the UI audit and sandbox. Use `018-docs-derivation-planning` to settle proof formats, configurable rule sets, terminology and reference-proof solvability, then divide implementation into feature branches. Follow derivation implementation with UI/visual QA and inexpensive sandbox deployment; assign unused branch numbers when scheduling. Verify core instructor/student/demo journeys, isolation, retained work, answer visibility and simulated billing. Keep the larger manual matrix as a reference and record omissions explicitly; no claim of full product QA is required for the sandbox. Assign fresh numbers to audits/deployment when scheduled. Institutions/subscriptions, predicate logic, truth trees/tableaux, autosave and exam-browser integration remain outside the current target.

## Current planning branch: 018-docs-derivation-planning

The user chose to design propositional derivations before deployment. [Logical derivation planning](logical-derivations.md) records agreed directions and open questions: Fitch, dependency-style numbered proofs and natural-deduction proof trees; rule permissions independent of display format; instructor-selected labels; and checked reference proofs under the permitted rules. Truth trees/tableaux and predicates are deferred. This branch is for discussion/documentation, not implementation or provisioning. The user accepted the provisional `019`–`027` sequence in the [derivation branch breakdown](logical-derivations.md#agreed-implementation-sequence): assignment scoring, proof checker, authoring, student work, grading review, dependency format, proof trees, then student-created practice/demo verification. Graded student work and instructor review are one guarded release milestone. Larger authoring/student-work branches have small delivery slices; remaining semantic/schema choices are assigned to explicit design checkpoints. Verify numbering before creation; this does not start implementation.

## Assignment scoring foundation (019)

`019-feat-assignment-scoring` adds instructor-controlled problem allocations, frozen graded point snapshots and weighted totals, authoring/display controls and weighted demo template 5. Practice/completion remain score-free, grade release gates points independently of answer reveal, and pending review is distinct from zero. Existing pre-launch unscored finals require disposable-data reset rather than silent regrading. See [scoring policy](assignment-scoring.md) and [verification](../verification/assignment-scoring-verification.md). Next planned branch: `020-feat-propositional-proof-checker`; begin by agreeing the precise rule catalog and structural semantics. No proof editor, live proof submissions or instructor grade adjustments are enabled by 019.

## Proof-checker foundation (020, first slice)

The user confirmed classical propositional natural deduction with individually selectable classical rules. The [proof-checker specification](propositional-proof-checker.md) proposes exact initial variants and Fitch conventions for review. The engine now exposes an immutable versioned catalog and structural equality through `@logiclab/logic-engine/proof`, keeping existing truth-table imports separate. Slice 2 adds proof-only `⊥`/`_|_` parsing and bounded flat Fitch input/report contracts. No proof validator, live derivation assignment or grading operation is enabled. Slice 3 implements all 19 local rule patterns, explicit permission/version/citation-count checks and distinct local outcomes. Slice 4 adds bounded Fitch identity/block/scope validation and safe line/closed-child reference resolution, preserving incomplete drafts and failing explicitly on limits. Slice 5 combines bounded unknown-input handling, premise correspondence, local checks, dependency propagation and target/report orchestration in `checkProof`. Acceptance requires the entire submission to be error-free; unused errors still require review. Resource/configuration failures are unassessable, not zero grades. Final verification passed 1,257 tests, type checks/builds, 212 PostgreSQL regressions and built ESM/CommonJS smoke; see [evidence and limits](../verification/propositional-proof-checker-verification.md). Next is the planned 021 authoring branch. No live derivation definition, endpoint or assigned grading is enabled.

## Derivation authoring (021, complete)

The [authoring foundation](derivation-authoring.md) adds staged private derivation/reference contracts and exact database JSON types, fresh reference checking and separate ordinary-content/privileged-solution projections. Pin format, checker/catalog versions, enabled IDs and effective labels; reject enabled-label collisions after Unicode/case/whitespace normalization as confirmed by the user. Existing JSONB storage/immutable snapshot triggers require no migration. The owner store now supports incomplete drafts, saved-reference preview and checked immutable publication under the parent lock, with ownership, concurrency and demo rollback coverage. Private owner HTTP workflows and saved-reference checking now have matching frontend consumers, private history and assignment-picker filtering. The statement editor supports incomplete premises/conclusions, explicit rule permissions/labels, preserved reference JSON and unsaved-work protection. Fitch reference-line/citation/subproof editing and explicit local checks are now implemented with stable identities, resource bounds and confirmed deletion. Assignment/student admission stays guarded. Final automated and focused real-API browser checks passed; see [authoring verification](../verification/derivation-authoring-verification.md). Next is 022 student work, with graded derivations guarded through 024 review. No student proof workflow or grading is enabled.

## Derivation student work (022)

The [student-work implementation](derivation-student-work.md) now enables instructor-assigned Fitch practice and completion-only work across normal/demo flows. Strict pinned-content projections, explicit revisioned saves, manual practice checks, independent reference reveal and post-submission completion diagnostics preserve existing access/transaction boundaries. Completion requires a finished attempt, not a verified proof; owner lists/detail retain verification flags and actual submitted work without points. Graded mixed proof results/scores are stored and tested internally, but graded proof admission remains guarded until 024 instructor grading/review. See [verification and rollout](../verification/derivation-student-work-verification.md). Next is the agreed 023 explicit-context-assembly refactor, then 024.

## Dependency proof format delivered (025)

[Dependency proof implementation](dependency-proof-format.md) completes the second assigned natural-deduction format: explicit source-set checking and discharge, checked private references, published instructor-selected formats/labels, student editing/saving/checking, graded/completion finalization and retained instructor review/adjustments. It shares formula/rule/report machinery with Fitch while keeping structural code and editor behavior separate. Template 6 adds both formats in practice, graded and completion examples; authentication never upgrades existing visitor data.

No migration, environment change or new result version is required. Deploy matching package/API/frontend builds; older applications cannot read dependency work. Final [verification](../verification/dependency-proof-format-verification.md) covers public normal/demo admission, weighted mixed-format publication, frozen evidence, release, demo reset and cleanup. The planned next feature remains `026-feat-natural-deduction-trees`; settle exact tree/assumption/discharge semantics first. `027` still covers student-created proof practice and the remaining cross-format/demo verification, building on the now-seeded Fitch/dependency examples. UI/visual audit and sandbox preparation follow those features.

### 026 closeout and next delivery

Natural-deduction tree authoring/checking, public assignment admission, student editing/save/check/finalization and retained grading/review are implemented alongside Fitch/dependency workflows. See [tree verification](../verification/natural-deduction-trees-verification.md). No migration or demo template change is introduced. The next reserved feature is `027-feat-derivation-practice-and-demo` for student-created practice and remaining cross-format seeds/verification, then the required UI/proof-interaction audit and sandbox preparation. This updates the older sequencing notes above; no next branch or deployment is started here.

### 027 readability cleanup and updated sequence

The readability branch applies logical-stage spacing and clarifying JSX comments, and renames objective-only, truth-table-only and Fitch-only code symbols to reflect their actual scope. Runtime payloads and persisted versions are unchanged; matching workspace builds are required for the renamed package exports. See [verification](../verification/code-readability-verification.md). The unstarted practice/demo feature moves to proposed `028-feat-derivation-practice-and-demo`, followed by the required UI/proof-interaction audit and sandbox preparation. Earlier numbered reservations are historical; no next branch or deployment is started here.

### 028 closeout and next delivery

Independent derivation practice and template-7 three-format demo examples are implemented; see [verification](../verification/derivation-practice-and-demo-verification.md). Page-local work uses explicit checking and confirmed full reset without account/browser-storage persistence. Existing demo visitors retain their graph until reset. Branch 029 began as `029-chore-ui-ux-audit` and is closing as `029-chore-dependency-proof-ui`, delivering dependency editor/authoring/review and shared/library UI improvements. Continue with `030-chore-fitch-proof-ui`, `031-chore-tree-proof-ui`, then `032-chore-ui-ux-audit` before inexpensive portfolio sandbox preparation. The [UI plan](ui-ux-audit.md#assignment-ui-backlog-for-the-renewed-general-audit) records the new assignment completion/due-date/mode list requirements and separate settings/content-view work. Broader contingency QA remains a reference, not a claim of completed certification.

## Fitch UI delivered (030)

Fitch editing now follows the dependency UI with a growing proof, confirmed entries and focused line/subproof actions. Instructor authoring uses details/reference steps and deliberate source reset; read-only work/references share the visual display. Pending entries retain navigation/save/check/submission protections. See [verification and limits](../verification/fitch-proof-ui-verification.md). Next is `031-chore-tree-proof-ui`, followed by `032-chore-ui-ux-audit`; the user defers visual QA until the general audit after trees. The assignment-list/settings/content backlog remains in the [UI plan](ui-ux-audit.md#assignment-ui-backlog-for-the-renewed-general-audit). No next branch or deployment is started.

## Practice UI audit closeout (032) and remaining release sequence

The user accepted truth-table, Fitch and dependency independent-practice UI for the current pass. Branch 032 adds discoverable practice navigation, clearer Fitch scope/entry/repair controls, grouped menus/range deletion, editable self-created statements and complete-entry guards. Dependency practice now uses explicit support sets without Fitch-style assumption guides. Shared controls also benefit instructor/assigned work, but those full journeys await their dedicated audits. See [verification](../verification/practice-ui-audit-verification.md).

Next is `033-chore-disable-natural-deduction-trees`, preserving the underlying implementation/history while guarding new app use and clarifying names. Proposed `034-feat-semantic-tableaux` adds truth trees as a distinct method; proposed `035-chore-truth-tree-practice-ui-audit` then refines its practice UX. Resume demo teaching-flow and genuine-account product audits afterward, followed by portfolio sandbox preparation. Confirm numbers if tableaux delivery requires additional branches. The [proof-method plan](proof-method-availability.md) and [UI sequence](ui-ux-audit.md) are current; older reservations above are historical. No next branch or deployment is started here.

## Natural-deduction tree availability delivered (033)

Fitch/dependency remain active. New natural-deduction tree work is guarded in normal/demo UI and server admission; authorized retained history remains read-only, with review/release/lifecycle access preserved. Explicit module/symbol names distinguish the retained implementation from semantic tableaux. Template 8 seeds supported methods only; existing visitors upgrade on reset. See [verification](../verification/natural-deduction-tree-availability-verification.md).

Next: proposed `034-feat-semantic-tableaux`, with semantics settled before implementation and delivery split if needed; then a dedicated truth-tree practice UI audit, followed by demo teaching-flow and genuine-account audits and portfolio sandbox preparation. Confirm numbering if delivery splits. No tableaux, new branch or deployment is started here.

## Truth-tree foundation delivered (034)

Unsigned propositional truth trees (semantic tableaux) now support instructor authoring, verified publication, assigned private practice, graded review, completion-only verification and anonymous page-session practice. Template 9 adds two branching examples across three assignment modes; existing visitors upgrade only on explicit reset. Natural-deduction trees remain separately retained and unavailable for new work. See [implementation decisions](truth-trees.md) and [verification and limits](../verification/truth-trees-verification.md).

Next is proposed `035-chore-truth-tree-practice-ui-audit`, followed by the demo teaching-flow and genuine-account UI audits, then inexpensive portfolio sandbox preparation. This supersedes earlier reservations that defer tableaux beyond the target release. The current editor is a foundation, not visual sign-off. No next branch or deployment is started here.

## Truth-tree practice UI closeout and shared formula syntax (035–036)

Branch `035-chore-truth-tree-practice-ui-audit` delivers visual branch-local tree construction, explicit student Valid/Invalid choices through assigned workflows, construction-use markers, readable check feedback, terminal-path numbering, long-formula containment and `^` conjunction notation. Demo template 10 uses neutral problem titles and verdict instructions; existing visitors upgrade only on reset. See [final verification](../verification/truth-tree-practice-ui-audit-verification.md). This is focused feature/UI evidence rather than full product QA.

Branch `036-feat-formula-grouping-and-decomposition` implements explicit author grouping across truth tables, Fitch/dependency proofs and truth trees. New input requires mixed binary operators to be grouped. Catalog 2 adds separately permitted conjunct extraction and ordered truth-tree disjunction cuts, preserving inherited boundaries, per-path completeness, stable table IDs and retained catalog-1 work. Demo template 11 upgrades only new/reset visitors. See the [feature plan](formula-grouping-and-decomposition.md) and [verification](../verification/formula-grouping-and-decomposition-verification.md). The user completed the brief practice checklist with the documented fixes; wider product QA remains deferred. Next is proposed `037-feat-practice-only-exposure`, followed by inexpensive sandbox preparation. No branch creation or deployment is authorized by these notes.

## Practice-first portfolio release — November 23, 2026

Branch 036 delivers source-aware grouping/decomposition and the brief user-led practice checklist. Next add explicit practice-only environment guards at frontend/navigation and backend route boundaries. Keep the complete product available locally and restrict the initial hosted sandbox to practice. The remaining demo teaching-flow/account audits are deferred before public exposure of those areas rather than blocking the first practice release.

Keep main as the integration branch and use deliberate promotion to a deployment branch (or equivalent manually selected commit) so feature merges do not automatically redeploy the sandbox. Follow with a separate portfolio repo featuring LogicLab and authorized descriptions of professional work. See the [release plan](practice-first-release.md) for scope, sequencing and source-control boundaries. No deployment branch, exposure guards, infrastructure or portfolio repository is created by this planning update.

## Recruiter-friendly practice samples before hosting

After `037-feat-practice-only-exposure`, proposed `038-feat-practice-sample-problems` adds clearly labeled sample loading across truth tables, Fitch/dependency derivations and truth trees, plus separate verified completed proof/tree displays and the correct sample-tree validity verdict. Use public hardcoded samples, real-checker tests and existing reset/navigation protections. Include a curated click-through layer on the same branch: Back/Next/Restart, direct access to the completed example and brief step explanations using the existing renderers. Keep walkthrough state separate from the visitor's editable attempt, respect reduced motion and verify every completed example with the engine. Exact content remains to be reviewed; videos are deferred. Complete this branch before sandbox preparation/deployment. See the [sample-practice plan](practice-sample-problems.md) and updated [release sequence](practice-first-release.md). This update does not start another branch or authorize deployment.

### Branch 037 closeout — practice-only exposure

`037-feat-practice-only-exposure` adds validated API/frontend exposure settings, private HTTP registration/startup guards, restricted anonymous routing and an initial frontend/API agreement check. Full local product behavior remains available; the public practice mode starts without account/demo/database dependencies. Every frontend build now needs an explicit `PRODUCT_EXPOSURE`, and production API startup needs `PRODUCT_EXPOSURE`. See the [exposure API](../api/product-exposure-api.md) and [verification](../verification/practice-only-exposure-verification.md) for rollout and actual checks.

Next is proposed `038-feat-practice-sample-problems`: curated samples, separate completed examples and click-through stages for tables, Fitch/dependency and semantic tableaux, before reviewed sandbox preparation. Wider product UI audits remain deferred before exposing account/demo work. No deployment branch, hosting or next feature branch is created by this closeout.

### 038 closeout — guided practice samples

Public practice samples now cover truth tables, Fitch/dependency proofs and valid/invalid truth trees, with separate completed examples, curated walkthroughs and confirmed exits back to custom setup. See the [verification record](../verification/practice-sample-problems-verification.md). Suggested next is `039-chore-practice-sandbox-preparation`: review hosting/costs and prepare explicit practice-only deployment configuration, promotion and rollback before provisioning. The separate portfolio follows the initial sandbox; full-product UI audits remain deferred before those areas become public. No hosting, deployment branch or next branch is created here.

### 039 closeout — local sandbox deployment preparation

The practice-only Lambda/frontend artifacts, four reviewed CloudFormation templates, manual scoped GitHub release workflows and ordered cost/AWS/GitHub/DNS walkthrough are prepared. See [verification and limits](../verification/practice-sandbox-preparation-verification.md) and the [operator runbook](../deployment/practice-sandbox-runbook.md). No cloud provisioning, live deployment/rollback, branch promotion or external setting change is claimed. After review/merge, execute the runbook with the user; keep any real rollout fixes focused in proposed `040-chore-practice-sandbox-rollout` if a separate branch is useful. Follow the hosted practice sandbox with the separate portfolio; wider product UI work remains deferred before public exposure.
