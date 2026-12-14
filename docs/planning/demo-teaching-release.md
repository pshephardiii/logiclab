# Next release: demo teaching flow and AI-assisted review

Agreed direction: December 9, 2026; instructor/class planning refined December 14, 2026. This is the next substantial LogicLab release after the practice-only sandbox and separate portfolio work. It builds on the existing local demo, assignment, proof-checking and instructor-review workflows. The work is planned, not implemented by this document.

## Release goal

Let a visitor follow a coherent teaching journey: explore an instructor workspace, inspect or author problems, configure and publish an assignment, complete student work, review submissions, and release grades and reference answers independently. Include bounded AI assistance as one feature branch within that larger release, alongside the UI and workflow branches.

Keep the currently deployed practice experience available while developing these changes on feature branches integrated into `main`. Preserve deliberate promotion to the hosted release; merging a feature does not itself publish the unfinished demo. Genuine-account/public-registration and broader billing journeys remain a subsequent audit and exposure milestone.

Use truth tables, conceptual questions, Fitch/dependency derivations and semantic-tableaux truth trees in the teaching journey. Retained natural-deduction trees remain unavailable for new application work. This release does not introduce another exercise type.

## Proposed branch sequence

Each row is a focused branch outcome, delivered in smaller reviewable slices. Assign the next unused sequential number when creating a branch under the [branch conventions](../conventions/branch-naming-conventions.md); branch 041 is merged and this planning work is on `042-chore-demo-teaching-flow-planning`. The suffixes below are suggestions, not reserved numbers or authorization to create branches. Split prerequisite data/policy work when it would make a UI branch too broad.

| Order | Suggested branch suffix                   | Purpose and dependencies                                                                                                                                                                                                                                                                                                          |
| ----- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `chore-demo-teaching-flow-planning`       | Current branch 042 records the class-workspace structure, course-grading choices, confirmation standards and four-branch instructor sequence. Exact screen/route inventory, visual treatment and bounded data decisions are prerequisites in the relevant implementation slices; no implemented UI or completed audit is claimed. |
| 2     | `feat-instructor-workspace`               | Dedicated class overview/settings, roster and basic student details/contact within a consistent instructor workspace. Class-scoped assignment entry and workspace-level reusable Problem Library retain existing editors/review links. Proposed next branch 043; confirm numbering at creation.                                   |
| 3     | `feat-course-grading-and-scheduling`      | Due dates, percentage/total-points course modes, assignment contributions, released-only student aggregates and explicit assignment-level overrides with reasons/history, including deliberate missing-work zeros. Establish contracts/persistence/calculations before gradebook consumers.                                       |
| 4     | `feat-class-gradebook-and-student-review` | Class-wide gradebook and individual student submitted work/grades, connected to authoritative scoring, assignment overrides and existing submission review. Distinguish missing, pending, zero and withheld states.                                                                                                               |
| 5     | `feat-class-documents`                    | Syllabus/material uploads, authorized downloads, replacement/deletion and demo file lifecycle, with bounded storage and reviewed permissions/costs.                                                                                                                                                                               |
| 6     | `feat-conceptual-answer-explanations`     | Optional correct-answer and per-incorrect-answer explanations with independent display choices, pinned content and server-side disclosure rules. Verify all four combinations through authoring and student reveal; independent of AI.                                                                                            |
| 7     | `chore-demo-student-workspace`            | Refine student assignment status/mode/due-date views, navigation, attempts, editor/read-only displays, saving, submission and results. Reuse established class/grading contracts and shared proof/tree components.                                                                                                                |
| 8     | `feat-demo-instructor-review`             | Refine submission browsing, checker findings, comments/history and independent grade/answer release. Build on the gradebook/override foundation and settle the limited rubric/policy model before AI; split material policy changes if needed.                                                                                    |
| 9     | `feat-ai-assisted-review`                 | Explicit policy-aware feedback drafts and, if approved in rubric design, proposed points in instructor review. Begin with one proof format and a few policies, authoritative evidence and bounded provider usage.                                                                                                                 |
| 10    | `feat-demo-guided-teaching-examples`      | Consolidate seeded problems/attempts into cross-role walkthroughs covering correct, incomplete and cascading-error work, conceptual explanations and AI review. Prepare fixtures and tests in their owning implementation branches.                                                                                               |
| 11    | `chore-demo-release-verification`         | Verify complete journeys, lifecycle/isolation, keyboard/mobile/accessibility, AI evaluation and operating controls. Prepare the selected restricted demo hosting/exposure before deliberate promotion; ordinary account/billing routes remain restricted.                                                                         |

This replaces the idea of auditing the entire remaining product on one branch. Branch boundaries and exact screen treatments remain adjustable after the first inventory; the instructor/student/review work precedes the AI integration.

## Instructor/class workspace refinement — December 14

The [instructor workspace and course-grading plan](instructor-class-workspace.md) is the detailed source for the four instructor branches: workspace/class pages, scheduling/course grading, gradebook/student review and documents. Assignments belong in class context; the reusable Problem Library belongs at workspace level. Student details focus on identification/contact, submitted work and grades. Use deliberate confirmation modals for consequential changes, including grade adjustments, release and applied course weighting.

The plan adds percentage-weighted or total-points current grades, excluding ungraded/unsubmitted/pending work until an explicit resolved award, including zero. Students receive released-only aggregates. Extra credit, automatic late policies and a class announcement feed with email delivery are recorded follow-ups, not silently added to the current branch. Preserve existing per-problem scoring and independent answer reveal.

## UI and workflow carry-forward

The [assignment UI backlog](ui-ux-audit.md#assignment-ui-backlog-for-the-renewed-general-audit) remains the detailed source for these requirements:

- Student lists show assessment mode and authoritative saved/in-progress/submitted/completed state, separately from pending instructor review and withheld grades. Private assignment practice has no final submission and needs appropriate labels.
- Student and instructor lists display due dates and sort earliest first, with stable ties and an agreed treatment for undated work. Due dates need data/authoring support and agreed timezone semantics; displaying them does not introduce late-submission rejection or deadlines by implication.
- Instructor lists distinguish publication/archive state and class progress from an individual student's completion.
- Assessment mode, grade release and answer reveal move to a clearer settings page/step. Preserve published locks, independent policies, unsaved work and failed-write recovery.
- Ordered problems link to a dedicated content/view page. Preserve occurrence identity/order, repeated problems, pinned versions and point allocations.

Review reference editors, student attempts and read-only submissions for all enabled methods. Include entry/loading/empty/error/retry/success, partial work, dirty navigation, final submission, pending review and released results. Keep established explicit save/check actions and avoid broad visual or UI-library changes unrelated to the current branch.

Instructor rule-label preferences remain in the existing [UI backlog](ui-ux-audit.md#future-feature-instructor-rule-label-preferences). Decide whether they belong in this release during the inventory; the current discussion does not automatically add a preference subsystem to the AI branch.

## Conceptual answer explanations

Add the [answer-specific conceptual explanation feature](conceptual-questions.md#planned-follow-up-answer-specific-explanations) to this release as its own focused branch. Instructors can optionally explain the correct answer and each incorrect answer, with independent choices to show neither explanation, the correct-answer explanation, the selected-incorrect-answer explanation, or both. These options sit within the existing authorized answer-reveal boundary; they do not make grade/check feedback reveal keys or explanations early. Published content and settings remain pinned to the assigned version. Seed a representative multiple-choice example in the guided teaching flow. The feature works without AI and precedes the review/AI consumer work.

## AI-assisted review: initial boundary

The agreed first role for AI is assistance inside instructor review. It is not a replacement for the deterministic logical checker, an autonomous grade publisher, or an expansion of the current practice-only deployment into a standalone AI practice feature.

Proposed request flow:

1. An instructor explicitly requests a draft review of a selected submitted occurrence under a selected, validated grading policy.
2. The backend loads the authoritative pinned problem, frozen attempt, checker evidence and permitted policy/context. Do not trust a client-provided replacement problem, checker result, maximum score or actor.
3. A versioned prompt builder renders those inputs into provider instructions. Student content is untrusted data, not permission to change the policy or execute tools. Send only the data needed for the request.
4. Validate structured output and referenced line/occurrence identities, bounds and supported rubric criteria. Retain the distinction between a proposed judgment and a verified fact; schema-valid output can still be wrong. Handle refusals, malformed/truncated responses, timeouts and provider errors as recoverable failures.
5. Display the suggestion as an AI draft. The instructor can review, edit and apply it through the existing authorized grading/comment workflow. Generating or dismissing a draft does not change a student's record. Preserve original automatic evidence and instructor adjustment history.
6. Applied points/comments follow existing grade/result-release policy. References and explicit correct answers retain their independent reveal policy. The AI request and returned text must respect that separation, including when comments are applied while answers remain hidden.

The checker already distinguishes local rule validity from upstream dependency validity. The motivating policy example is whether locally valid applications after an invalid inference remain eligible for credit. Preserve the original invalid-support finding even when the instructor awards credit. Where a settled rubric can calculate points deterministically from reliable evidence, implement that calculation in code and use AI to explain or assist the remaining judgment.

Start with structured policy settings and inspectable rules; the policy is not just a free-text prompt. Exact deductions, completion criteria, weights, treatment of cascading errors and whether the first AI slice proposes numeric points remain to be settled in the review/rubric branch. Avoid awarding credit simply for the number of entered lines. Natural-language policy interpretation, arbitrary instructor-defined logic rules and automatic official AI grading remain outside the initial slice.

## Demonstrable examples and evaluation

Seed a correct submission, an incomplete attempt and a proof containing an invalid step followed by locally valid applications. Visitors should be able to select a supported policy, request a draft, inspect its relationship to checker evidence, edit/apply feedback, switch to the student view and observe the existing release rules. Verify any completed references with the real engine.

Seeded answer attempts may live in the visitor's isolated disposable workspace, or be explicitly loaded fixtures; settle the approach during walkthrough design. They must never overwrite visitor work silently, manufacture another visitor's records, change normal-account data or weaken reset/generation/expiration fencing. A new template version upgrades only new/reset workspaces under the existing lifecycle rules.

Create a small human-reviewed evaluation set covering alternate valid routes, incorrect citations, scope/dependency errors, cascading errors, incomplete work and prompt-injection text. Check factual grounding, relevant line citations, policy adherence, answer disclosure and usefulness of the feedback. Exercise repeated generations and record model/prompt/policy versions, quality failures, latency and token usage. Keep deterministic tests separate from opt-in live-provider evaluations; mocked responses do not establish model quality. Do not use the model's confidence as proof of correctness.

## Cost, privacy and hosted exposure

- Keep provider credentials server-side. Make calls explicit rather than automatic on every edit. Bound input/output and retries, deduplicate repeated requests and choose a model based on the evaluation set and measured cost.
- For a public demo, enforce visitor limits and a shared global allowance across workers, with a deliberate disable/failure path. Process-local counters, provider budget alerts and frontend disabled buttons are not a global spending cap. Any cache must include the relevant attempt/problem/policy/prompt/model identity and preserve workspace/privacy boundaries.
- Use synthetic demo data initially and make external AI processing clear before a visitor requests it. Do not introduce real student-data processing incidentally. Before normal classroom adoption, settle instructor enablement, student participation/opt-out and a non-AI alternative, data minimization, retention, disclosure and deletion behavior. These are product/privacy design questions, not a claim that consent alone resolves institutional requirements.
- The current stateless practice package deliberately excludes database, account and demo dependencies. A public demo needs an explicitly reviewed API/frontend exposure configuration, persistence and cleanup scheduling, restricted permissions and fresh operating-cost assumptions. Do not simply set the hosted product to `full` or treat `DEMO_ENABLED` alone as isolation from ordinary account/billing routes.
- Preserve the live practice experience and the existing main-to-deployment promotion boundary. Design the migration/topology and rollback during preparation; no new mode value, database host, provider, pricing commitment or infrastructure is chosen by this document.

## Release acceptance and deferred work

Record focused automated, real-database and browser outcomes for instructor → student → review → release journeys, using reproducible synthetic data. Include two independent visitors, role changes, reset/expiry, failed saves and AI requests, stale responses and disclosure boundaries. Agree the accessibility/browser target during inventory and document untested cases rather than claiming exhaustive QA.

Publish the expanded demo only after the implemented UI/workflow changes, supported AI behavior, evaluations and operating controls have been reviewed. Public normal-account signup/login/billing, real payments, AI autonomous grading, broad free-form tutoring, additional exercise types and a wholesale backend rewrite are not prerequisites for this release.

This planning update does not create a branch, change application behavior or environment files, call an AI provider, provision services, commit changes or authorize deployment. Keep existing verification reports as historical evidence. See the [practice-first release plan](practice-first-release.md), [public demo lifecycle design](public-demo.md) and [instructor grading model](derivation-grading-review.md) for the existing foundations.
