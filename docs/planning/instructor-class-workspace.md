# Instructor workspace, class pages and course grading

Planning branch: `042-chore-demo-teaching-flow-planning`. Decisions agreed December 14, 2026, extending the [demo teaching-release plan](demo-teaching-release.md). This document specifies planned behavior; it does not implement the new pages, grading modes, storage or deployment.

## Workspace and navigation

Make the instructor workspace the home for teaching work. The classes list is an entry point into dedicated class pages rather than a list centered on invitation codes. Keep Problem Library at workspace level because its published problems can be reused across classes. Assignment creation belongs within a selected class's Assignments section, with the class context already established.

Use a consistent workspace shell, a visible current-class identity and clear active navigation. Inside a class, provide Overview, Assignments, Students, Gradebook, Documents and Settings. Overview summarizes relevant class information, upcoming work and progress; it must not reproduce every other section in a crowded dashboard. Invitation-code generation moves into the appropriate class settings/membership area. Keep normal and demo resource scopes distinct while sharing the UI.

Start with view-first detail pages and explicit Edit actions. Links from assignments into problem selection/library and reference editing must preserve the current class and unsaved assignment. Moving an existing editor into contextual navigation does not require redesigning its full contents on the same branch. Review direct URLs, refresh, Back/Forward, inaccessible classes/students and mobile navigation as part of implementation.

## Four implementation branches

Replace the former single broad instructor-workspace branch with these focused outcomes. The first suggested name is `043-feat-instructor-workspace`, subject to checking current history before creation. Assign later sequential numbers at creation; these planning names do not reserve or start branches.

| Order | Suggested suffix                          | Outcome                                                                                                                                                                                                                                                                                                                                                                       |
| ----- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | `feat-instructor-workspace`               | Workspace/class navigation, dedicated class overview/settings, roster and basic individual student identification/contact. Move assignment entry into class context and the shared library into workspace navigation, retaining existing editor/review links. Gradebook/documents remain future capabilities until implemented; do not expose misleading functional controls. |
| 2     | `feat-course-grading-and-scheduling`      | Assignment due dates, explicit class grading-mode selection, percentage weights/total-points calculation and assignment-level overrides with reasons/history, including explicit zeros for unsubmitted work. Establish authoritative contracts, persistence, release projections and calculation tests before the gradebook consumes them.                                    |
| 3     | `feat-class-gradebook-and-student-review` | Class-wide gradebook, per-student submitted work/grades and current course grade. Connect cells to existing submission review and the new assignment-adjustment flow. Display missing, pending, zero and unreleased states clearly, with desktop/mobile and accessible table behavior.                                                                                        |
| 4     | `feat-class-documents`                    | Syllabus/material upload, listing, authorized downloads, replacement and deletion, with bounded files, storage/access rules, demo lifecycle cleanup and reviewed deployment requirements.                                                                                                                                                                                     |

Include representative demo fixtures and focused verification in every branch. A later integrated walkthrough checks the combined experience. Continue with conceptual-answer explanations, student workspace refinements, instructor-review/rubric work, bounded AI assistance and final demo release preparation in the broader plan. Avoid folding full problem-library, assignment-editor or billing redesign into the first workspace branch.

## Individual student page

Limit the initial student page to available identifying information, contact/email action, submitted work and grades within the selected class. Do not build a separate global student CRM or internal messaging system. Use authoritative enrollment and submission data; private assignment-practice drafts remain private and are not instructor-visible submissions.

The instructor can inspect a student's assignment grade and open its submission/review details. Course-grade calculations and richer grade displays arrive with their prerequisite branches; the initial navigation branch does not invent placeholder scores. Limit roster/contact and student-detail reads to authorized class access, including demo workspace/generation checks.

## Course grading modes

Select the grading mode in class settings:

- **Percentage weighting:** assign percentages to included graded assignments, totaling 100%. Allow incomplete settings while editing, but require a valid configuration before applying it. For a current grade, normalize over only the eligible assignments that currently have resolved grades.
- **Total points:** sum earned points and possible points across eligible graded assignments with resolved grades. Assignment maxima naturally determine relative contribution.

These are assignment contributions to the course grade, separate from the existing per-problem point allocations inside each assignment. Initially keep ungraded practice and completion-only work outside the numeric course grade; show their activity/completion separately. There are no automatic late penalties, extra credit, category weights or dropped-lowest rules in this initial model.

For eligible assignments S, percentage mode computes `sum((earned / possible) * configuredPercentage) / sum(configuredPercentage)`; total-points mode computes `sum(earned) / sum(possible)`. Multiply by 100 for the displayed percentage. Agree precision, bounds and rounding during the grading branch, and use one authoritative calculation for all projections. Empty eligibility produces no current grade, not zero or a division result.

Do not include unsubmitted, ungraded or unresolved pending-review assignments in either numerator or denominator. They contribute only after an instructor deliberately records a resolved grade, including zero. A passed due date alone must not create a zero, reject submission or trigger a penalty. If an assignment is missing, recording an instructor zero needs its own authorized grade record and history; do not manufacture a student submission or rewrite immutable attempt evidence to fit the existing submitted-work adjustment endpoint. Clearing that override should restore the actual underlying state, which can be ungraded/excluded.

For example, assignments weighted 20%, 30% and 50% have resolved grades of 80% and 100% on the first two only. The current grade is `(80 * 20 + 100 * 30) / 50 = 92%`, representing 50% of configured assignment weight. Deliberately recording zero on the third changes it to 46%. Do not describe the first result as a final course grade.

Display **Current grade** with understandable coverage: included versus eligible assignment count and, where relevant, included configured weight or possible points. Distinguish unsubmitted work, a submission awaiting grading, an explicit zero and a withheld result. Avoid interpreting every blank gradebook cell as the same state.

### Instructor and student visibility

Instructors see a calculation using all authorized resolved grades. Students see a calculation using only their released resolved grades; never include a hidden grade in a visible aggregate, coverage figure, preview or API payload. Label that student view as based on released grades. Existing grade-release rules also need to govern assignment-level overrides, including an explicit zero without a submission; settle that representation before exposing those values. Do not assume the existing final-submission release projection already covers this new state.

Showing a current grade does not release its component grades or reference answers. Preserve independent answer reveal. Course weights/settings may change the current aggregate, but must not rewrite frozen submission scores or grading history.

## Grade adjustments and course-policy changes

Preserve existing per-problem adjustments and automatic evidence. Add explicit assignment-level point overrides for exceptions such as late penalties, within zero and the assignment maximum initially. Require a reason, actor/time metadata and retained history; distinguish the original/effective item total from a course-grade override. A course override must not silently redistribute points over the submitted problems.

Clear/revert is a deliberate action returning to the underlying effective assignment score or unresolved state. Decide precedence, revision-conflict behavior and what happens when item-level grades change under an existing assignment override during the grading branch. Do not silently erase an override or overwrite another instructor action. Keep earned and possible points distinct so later extra-credit support can be introduced explicitly without redefining current results.

Confirm grading-mode/weight changes with a preview of affected current grades and visibility consequences. The change affects course aggregation, not the stored underlying assignment grades. Draft settings and canceled changes must not affect official aggregates; failed writes retain the previous applied configuration and preserve the user's draft for retry.

## Confirmation and interaction standards

Provide a professional, consistent interface with clear context, view/edit boundaries, visible saved state, meaningful action hierarchy and recoverable errors. Reserve confirmation modals for consequential actions: updating/reverting grades, applying an assignment penalty, changing the applied grading mode/weights, releasing grades/answers and destructive document/class actions. Routine navigation, filtering and sorting should remain quick; use existing unsaved-work protection where navigation would discard edits.

A grade confirmation identifies the student and assignment, old/new points, required adjustment reason and whether the change is immediately visible because grades are already released. Release confirmation identifies the class/assignment, affected audience and exactly what is being released; grades and answers remain separate actions. Recheck the authoritative state/revision when applying the confirmed mutation so stale previews do not silently overwrite newer data.

Confirmations need clear Cancel/Apply wording, keyboard navigation, initial focus, focus containment/restoration and Escape behavior where appropriate. Disable duplicate submissions during an in-flight request. Announce success only after the server confirms the write; retain edits and give a retry path on failure. Test actual dialog behavior in a browser as well as DOM-level regression coverage.

## Class documents

Documents include syllabus and other instructor-provided class materials. Settle initial file types, size/count limits, storage provider, student visibility and replacement/version behavior during that branch. Define ownership and class-scoped download authorization; a browser link or opaque object name alone is not authorization. Avoid public anonymous write access. Agree active-content handling and safe download behavior before accepting arbitrary uploads.

Include upload failure/retry, replacement, confirmed deletion, listing metadata, demo reset/expiry cleanup and abandoned-upload handling. Review file storage/transfer costs and permissions before provisioning. Shared/public sample materials and visitor uploads need distinct lifecycle handling so a reset cannot delete another visitor's or normal class's files. Do not introduce this storage merely to support workspace navigation.

## Explicit follow-ups

- **Extra credit:** later allow deliberate awards above ordinary maxima, with defined assignment/course aggregate behavior, reasons/history, compatible contracts and instructor/student visibility. Current bounded adjustment validation remains unchanged until that feature is implemented.
- **Class announcements and email notifications:** later provide a persistent announcement feed visible to instructors and students, with email notifications to students enrolled in the class. Publishing an announcement and delivering notifications are separate states; failures/retries must not delete or duplicate the announcement. Settle audience snapshots, enrollment changes, edits, delivery history/preferences and duplicate-send protection when scoped. This is a class broadcast feature; direct internal messaging remains deferred.
- **Automatic late policies:** later consider configurable course policies for proposed/calculated penalties. Initial due dates and deliberate overrides do not implicitly implement them.

## Verification and implementation decisions

Use real PostgreSQL tests for weights, overrides, history, revisions, missing-work zeros and release projections. Cover both calculations, denominator normalization, no eligible grades, differing assignment maxima, zeros versus pending/unsubmitted work, withheld results, changed weights/mode, overrides/reverts and rounding boundaries. Verify that student aggregates cannot expose withheld grades and that edits preserve pinned/final evidence. Mocking gradebook cells alone is insufficient for the new grading guarantees.

Verify owner/enrollment/demo isolation, direct-page access, invitation placement, unsaved navigation, stale requests and failed-write retention. Exercise one instructor/class-to-student-to-submission-review browser journey per relevant branch, plus focused keyboard/mobile/dialog checks. Keep fixtures synthetic and record UI scope and verification limits. Documents add file authorization, lifecycle and failure tests when their storage implementation exists.

Before each dependent implementation, settle route/state layout, class-editable fields, roster identifying fields, enrollment display/order, due-date timezone semantics, weight bounds/defaults/rounding, grade-override precedence/release and document limits/access. These are bounded design questions, not a requirement to design every later screen up front. No final visual mockup, route inventory or hosting configuration is claimed by this planning document.

This branch changes planning documentation only. It does not create class settings, calculate course grades, expose contact data, migrate the database, send email, upload files, call an AI provider or deploy the demo. The [current assignment scoring](assignment-scoring.md), [instructor review](derivation-grading-review.md), [results release](instructor-results-release.md) and [public demo lifecycle](public-demo.md) remain the implemented foundations.
