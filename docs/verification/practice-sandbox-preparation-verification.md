# Practice sandbox preparation verification

Branch: `039-chore-practice-sandbox-preparation`. Local closeout: November 25, 2026.

## Scope

This branch prepares a deployable practice-only application and a reviewed path to AWS; it does not provision or publish it. Local full-product startup remains available. The sandbox Lambda refuses missing/full/invalid exposure, reuses Fastify across warm invocations and imports only shared HTTP/public-route composition. The restricted bundle excludes database, persistence, account-service routes, MikroORM and AWS SDK code.

The API package contains one bundled CommonJS handler, a content-addressed ZIP and build metadata. The frontend package forces production/practice-only mode and same-origin requests, inventories exact file bytes/content/cache metadata and stays separate from ordinary web output. The site includes a favicon discovered missing during the local smoke test. Client source confidentiality is not an exposure guarantee: full-product client chunks may remain shipped while routes/providers and API registration enforce availability.

Four ordinary CloudFormation templates describe the private artifact bucket, Lambda/HTTP API/logs, private S3/CloudFront website and scoped GitHub OIDC role. There is no database, Cognito, job service, paid WAF or always-on compute. CloudFront leaves API traffic uncached, caches hashed assets, rewrites UI GET/HEAD requests without replacing API/asset errors, and optionally attaches an issued certificate/hostname. DNS/certificate issuance are external steps. Retained/versioned storage and cleanup implications are documented.

Manual GitHub workflows inspect the exact OIDC subject and release only a main-history commit on deployment with successful CI and the sandbox environment. Environment branch restrictions still require external configuration. The release role has no IAM/infrastructure/Lambda-configuration/CDN/DNS mutation or object-deletion permission. Routine publication uses revision-fenced code-only Lambda updates and immutable/checksummed artifacts, then assets/root files and HTML last. The release preview is local by default; a job summary retains previous identities and partial progress. Publication is not atomic and has no automatic rollback.

CloudFormation's API ArtifactKey is an operator baseline rather than the current routine release. Before later manual infrastructure updates, the operator must synchronize it with the actual current code ZIP. The script checks Lambda's real code hash against retained storage. This ownership boundary and recovery steps are explicit in the [deployment walkthrough](../deployment/practice-sandbox-runbook.md).

## Final automated checks

- `PRODUCT_EXPOSURE=full npm run check`: passed workspace type checking, 3,294 tests (1,133 engine, 1,284 API, 877 web) and production builds.
- `npm run db:test`: passed 348 PostgreSQL checks (184 database, 164 API/workflow), using the configured test database and existing isolated fixtures.
- `npm run sandbox:test:api`: passed the standalone API build and three ZIP/runtime/infrastructure checks, including extraction outside the repo with no node_modules.
- `PRODUCT_EXPOSURE=full VITE_API_URL=https://must-not-be-used.example npm run sandbox:test:web`: passed frontend type checking/build and five package/rewrite/cache/storage/domain tests. The deliberately conflicting public build inputs did not replace the fixed sandbox settings.
- `npm run sandbox:test:release`: passed 19 mocked AWS/release tests. Together with the API/web artifact checks, these are 27 additional checks beyond the workspace test count.
- `npm run sandbox:release:plan`: passed as a local preview with no AWS calls. Apply was not invoked.
- `cfn-lint 1.61.0`: all four templates passed; the site template also passed with custom-domain/certificate parameter values.
- `actionlint 1.7.12`: CI and both new workflows passed, without optional ShellCheck integration.
- Formatting, branch/working-tree whitespace and changed local Markdown file targets checked at closeout.

The sandbox initially prevented the existing API watcher/startup tests from completing. The full check was rerun with local permissions and passed. PostgreSQL and temporary-browser listener checks also used local permissions. Initial restricted failures are not counted as passing runs. No application database was reset or migrated; no cloud account was used for these checks.

## Browser evidence

Focused local Chrome used the packaged frontend and packaged Lambda through a temporary HTTP server emulating the template's actual request-rewrite function. It checked forced practice/same-origin settings despite conflicting build inputs, real table exercise/solution calls, proof/tree sample views, deep links, private/unknown not-found pages, 390px containment, and preserved API/missing-asset errors. The final slice run and branch-closeout rerun recorded no private API calls, console errors or uncaught page errors after adding the favicon. Temporary processes were cleaned up.

This is local routing emulation, not AWS signing/cache/TLS/DNS validation or a complete browser/accessibility matrix. Ignored scripts, logs and screenshots are in `.codex-local/verification/practice-sandbox/`; final logs use its `final/` directory. Local browser scripts are evidence rather than committed browser CI.

## Rollout and limits

Review the [cost assumptions and operator runbook](../deployment/practice-sandbox-runbook.md) before creating resources. Use matching artifacts, reviewed templates and the exact OIDC subject. The proposed region is us-east-1; check actual account permissions, concurrency capacity and pricing/free allowances. Pay-as-you-go CloudFront and low-traffic estimates are not hard spending caps. No paid CDN subscription is selected by the templates.

No migration or user application database reset. No new application environment setting; deployment environment variables and an optional issued certificate/hostname are documented separately. Local `.env` values, DNS and account configuration were not changed. The Fastify Lambda adapter and Lambda type definitions were added; esbuild is now a direct build dependency at the existing version. Existing Jest VM-module and development-tool audit advisories remain; installation-time audit findings are recorded in planning notes rather than resolved by a broad dependency update.

No fresh clean installation, remote CI query, AWS provisioning/policy simulation, live OIDC exchange with AWS, real deployment upload/Lambda update, hosted rollout or rollback, certificate issuance, DNS update, load/soak run or full accessibility/browser matrix was performed. Hosted smoke code is prepared but has only mocked invocation coverage here. No deployment branch, role/provider, GitHub setting or external message was created. First real deployment may expose account/service-specific constraints requiring focused fixes.

Next: finish review/merge, then execute the runbook one section at a time with the user. Any rollout fixes should stay focused; suggested follow-up `040-chore-practice-sandbox-rollout` is provisional and creates no branch or resources. Follow the hosted practice release with the separate portfolio project; the wider product stays local until its UI/release work is ready.
