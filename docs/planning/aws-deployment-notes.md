# AWS deployment planning

Requirement: deploy both frontend and backend on AWS at the lowest viable cost for a low-traffic portfolio demo.

The first hosted release is now practice-only; the full account/demo product remains local. See the [practice-first release plan](practice-first-release.md). No AWS hosting resources have been provisioned by this branch.

## Branch 039 — low-cost practice sandbox

The user prefers the lowest reasonable ongoing cost. Target a small portfolio workload within roughly $5/month, excluding domain registration/renewal; this is a planning target, not a spending cap or a verified bill. Keep database, account, billing and scheduled-job services outside the hosted practice deployment.

Proposed architecture:

- Private S3 frontend behind CloudFront, with HTTPS and client-side routing.
- API Gateway **HTTP API** forwarding `/api/*` to a request-driven Lambda function. Keep frontend/API requests on one public hostname. Preserve API errors rather than sending the SPA fallback for failed API requests.
- A dedicated practice-only Lambda entry using the existing Fastify application and its authoritative route guards. Keep ordinary local startup and full-product dependency assembly separate.
- Existing registrar DNS for a `logiclab` subdomain, leaving the root domain available for the separate portfolio. Confirm the exact registered domain and current DNS provider before preparing records. Do not change nameservers merely to host on AWS.
- GitHub OIDC deployment permissions scoped to the intended repository/release flow; deliberate promotion from main rather than automatic deployment of every feature merge.

Avoid always-on servers, a database, a load balancer, a NAT gateway and provisioned Lambda concurrency for this workload. A function URL could remove the small API Gateway request charge; HTTP API is the proposed default for its explicit API routing and throttling controls. Cold-start latency is acceptable provisionally and must be checked during the hosted smoke test.

### Cost observations — checked November 25, 2026

- [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/) offers a $0/month flat-rate plan. Review its feature restrictions and included allowances against the infrastructure template before choosing it over pay-as-you-go; it does not make API Gateway or Lambda free. See [plan details](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html).
- [HTTP API pricing](https://aws.amazon.com/api-gateway/pricing/) shows a $1/million first-tier request example. [Lambda pricing](https://aws.amazon.com/lambda/pricing/) lists $0.20/million requests and an x86 compute example at $0.0000166667/GB-second. Region, request sizes and actual usage matter.
- Illustrative backend arithmetic, before any free allowances: 10,000 requests at 256 MiB and 200 ms average execution use 500 GB-seconds. HTTP API requests cost about $0.01, Lambda requests $0.002 and compute $0.0083: roughly $0.02 for those backend components. Execution time is an assumption, not measured production performance. This excludes frontend/storage operations, logging, deployment artifacts, transfer, taxes and domain costs; it is not a complete monthly estimate.
- Establish the complete estimate and account-specific free-tier eligibility before provisioning. Keep logs bounded and review API throttling/concurrency settings. Billing alerts notify rather than guarantee a hard spending cap. A quiet portfolio should not need a paid CDN plan merely to launch.

### Slice 1 — Lambda entry foundation

`services/api/src/lambda.ts` exports the Lambda handler, reusing its Fastify application across warm invocations without opening a TCP listener. `bootstrap/practice-lambda.ts` explicitly requires `PRODUCT_EXPOSURE=practice-only`; missing, full or invalid exposure cannot enable the wider product through this entry. It does not call database/auth/demo dependency factories. HTTP API payload format 2.0 is the intended integration, using Fastify's maintained [`@fastify/aws-lambda` adapter](https://github.com/fastify/aws-lambda-fastify). Ordinary `server.ts` startup is retained.

This is a local entry-point foundation, not a deployable artifact yet. Next prepare self-contained packaging and infrastructure, including Node.js runtime support, workspace dependency inclusion, SPA/API routing, TLS, log retention, request throttling and a cost review. Then write the concrete GitHub/AWS/DNS walkthrough, deployment promotion and rollback steps. Review those results before creating cloud resources or changing DNS. No infrastructure template, pipeline permissions, deployment branch or hosted endpoint is created in this slice.

Validation: API type checking/build and 33 focused Lambda/exposure/startup tests passed, including 16 new entry/adapter cases. HTTP API v2 tests exercise generation, solution/checking, base64 bodies, malformed JSON, formula errors, credentials on unavailable private paths, and successive warm invocations. A compiled-entry Node smoke also refused missing production exposure and served metadata/private-route responses without starting a server. The sandbox initially prevented the existing startup test from listening; the permitted rerun passed. No database or browser rerun was needed for this entry-only slice. Packaging in a clean Lambda environment and real AWS invocation remain unverified.

The adapter adds no runtime dependencies of its own; Lambda type definitions are a development dependency. An npm audit during installation reported 18 moderate findings in the existing Jest/glob/minimatch development-tool chain, with no finding on the new adapter. No broad dependency update or force fix was included. Review the development advisories separately before release; this check does not establish that the full dependency tree is vulnerability-free.

### Slice 2 — self-contained API package and infrastructure foundation

`npm run sandbox:build:api` builds the matching contracts/engine and bundles the practice Lambda into a single CommonJS `index.js`. ZIP packaging requires `zip` on PATH. Output lives only under ignored `dist/practice-api/`: the ZIP, a SHA-256 manifest, bundle metadata and the unpacked handler. The ZIP contains only the handler, not source maps, `.env` files, development tools or workspace symlinks. The build rejects database/persistence, account-service routes, MikroORM/AWS SDK code and non-builtin external imports. Shared logging/public route composition now lives in `services/api/src/bootstrap/http-app.ts`, preserving full-product registration order while allowing the practice entry to avoid importing the other route groups.

`npm run sandbox:test:api` builds and tests that actual ZIP, using `unzip` on PATH. The test extracts it into a temporary directory outside the repo, with no node_modules or NODE_PATH, then invokes it under production configuration. It exercises table generation/solutions/checking, health/metadata, malformed input, private-route denial, credential logging and invalid exposure. CI now includes this check; no deployment permissions are added.

The reviewable backend template is `infra/practice-sandbox/api.json`, ordinary CloudFormation with no SAM transform. It defines:

- Node.js 24 Lambda, 256 MiB, ten-second timeout, two reserved concurrent executions, and fixed `NODE_ENV=production` / `PRODUCT_EXPOSURE=practice-only`.
- An execution role limited to writing its own precreated log streams. It has no database, Cognito, S3 or other application permissions.
- HTTP API payload format 2.0, `/api/{proxy+}` forwarding, a default stage with two requests/second and a burst of five, and API-scoped Lambda invocation permission. Fastify remains authoritative for its public route allowlist and input validation.
- Function/API logs with seven-day retention. API access logs omit credentials, bodies and query strings. Throttling and concurrency reduce exposure to excess work but are not hard spending caps.
- Parameters for a same-region private artifact bucket, a unique resource prefix and the content-addressed ZIP key from the manifest. The bucket must exist before this stack is created; it is not created by this template. Preserve release objects for rollback rather than overwriting them.

The API's execute-api endpoint remains public for the later CloudFront origin. That is intentional for this anonymous stateless service; hiding it behind a CDN is not authentication. There is no permissive CORS setting. Reserved concurrency requires sufficient available account quota, which must be checked during the walkthrough. These conservative limits are provisional until real hosted latency/capacity is measured.

This template is **not the complete website deployment**: it creates no S3 frontend, CloudFront distribution, certificate, DNS record, artifact bucket or GitHub role. No deploy command has been run. Next prepare the frontend/CDN template and build, choose CDN pricing, then assemble cost review and the explicit GitHub/AWS/DNS walkthrough before provisioning. Real AWS behavior, deployment-role permissions and runtime performance still require a hosted check.

Validation: all 1,284 API tests, API type checking/build, the three real artifact/infrastructure tests, formatting, whitespace and local Markdown targets passed. Repeated local builds produced the same ZIP digest (433,551 bytes). `cfn-lint 1.61.0` validated the backend template locally using an isolated temporary tool installation; no AWS account calls or resource creation were needed. The committed CI step is prepared but remote CI was not queried. No database, frontend/browser or Linux Lambda runtime run was repeated in this backend packaging slice; the isolated artifact smoke used local Node.js 24. Existing Jest VM-module/development dependency advisories remain.

### Slice 3 — frontend package, private S3 and CloudFront

`npm run sandbox:build:web` builds into ignored `dist/practice-web/site/`, separately from the usual frontend output. It forces production/practice-only settings and an empty `VITE_API_URL`, overriding inherited shell or Vite env-file values without editing local configuration. The adjacent manifest inventories upload bytes/digests, content types, cache headers and a release digest. It is not part of the public site directory. The build rejects environment files, source maps, certificate files and symlinks in its output. Full-product client chunks may remain shipped, as documented for the exposure guards; practice-only routing and API registration are the access boundaries, not source confidentiality.

`npm run sandbox:test:web` verifies the package and the actual edge function from `infra/practice-sandbox/site.json`. CI runs it with deliberately conflicting exposure/API-origin settings to check that the sandbox build overrides them. The regular full-mode build remains covered by `npm run check`.

The site template creates a private, encrypted, versioned S3 bucket and a CloudFront distribution. Origin Access Control signs requests; the bucket policy permits object reads only from that distribution and denies insecure transport. There is no S3 website endpoint or public bucket access. The bucket is retained when the stack is deleted; it needs deliberate cleanup afterward. Noncurrent versions expire after 30 days. Old hashed asset objects remain current until deliberately removed; they are not pruned by that rule.

Routing/cache behavior:

- `/api` and `/api/*` forward unchanged to the backend stack's `ApiOrigin`, over HTTPS, with caching disabled. The managed AllViewerExceptHostHeader origin policy avoids forwarding the website hostname to API Gateway. API errors are never replaced with index.html.
- `/assets/*` serves generated files with optimized caching. The upload manifest supplies a year-long immutable cache header for these hashed assets.
- Default UI requests use disabled caching for fresh HTML. The viewer-request function rewrites only GET/HEAD extensionless UI paths to index.html, preserving API/assets/file paths and query data. Unknown/private UI links reach the practice-only not-found page; missing asset responses remain errors. No distribution-wide 403/404-to-HTML fallback is configured.
- HTTPS, compression and the managed security-response-header policy are configured. CORS is not opened to other sites. The package now includes a small SVG favicon, avoiding the missing favicon.ico request observed during browser verification.

Leave `CustomDomainName` and `CertificateArn` empty for the AWS-provided CloudFront URL. Supply both together later to attach an issued ACM certificate in us-east-1 covering the exact hostname, using SNI HTTPS. The template validates the pair and certificate region; it creates no certificate, DNS record or nameserver change. Account ownership, certificate issuance/coverage and DNS routing still require external verification. The same CloudFront distribution can be updated after its initial URL passes smoke testing.

This template currently uses **pay-as-you-go CloudFront, PriceClass_100**, with no paid subscription or standalone WAF resource. [AWS's published monthly allowances](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/) currently include 1 TB transfer, 10 million HTTP/HTTPS requests and 2 million CloudFront Function invocations. Account-wide usage, S3 requests/storage, logs, API/Lambda and excess usage still matter. This is not a hard spending cap. The $0 flat-rate plan remains a candidate at the account/cost review; its WAF association, eligibility and caching restrictions must be checked before switching. Do not assume either model makes the entire deployment free.

No upload/deploy command, GitHub permission change or DNS operation is part of this slice. Next prepare the bootstrap artifact bucket, scoped GitHub OIDC/promotion workflow, complete cost review and step-by-step AWS/GitHub/DNS walkthrough. Deployment remains pending review of those concrete changes.

Validation: the actual `sandbox:test:web` command passed the production frontend build/type check and five artifact/edge/infrastructure tests with conflicting shell exposure/API settings. `cfn-lint 1.61.0` passed both default and custom-domain parameter configurations. Formatting, whitespace and local Markdown targets passed. Local Chrome against the packaged frontend and packaged Lambda verified same-origin requests, table solutions, proof/tree examples, deep links, private/unknown not-found pages, 390px containment and preserved missing-asset/API errors, without private requests or console/page errors after the favicon fix. The HTTP server emulated the template's request rewrite; it did not validate AWS signing, CDN caches, HTTPS, certificates or DNS. Temporary browser/listener processes were cleaned up. Ignored evidence is under `.codex-local/verification/practice-sandbox/`. No API/database regression rerun, remote CI query, hosted test or external configuration change was performed for this frontend packaging slice.

### Slice 4 — scoped release workflow and operator walkthrough

The [deployment walkthrough](../deployment/practice-sandbox-runbook.md) is the primary source for cost assumptions and ordered AWS/GitHub/domain setup. It begins with account/cost/quota review, then manual creation of the artifact/API/site stacks, protected GitHub promotion and exact OIDC identity, the scoped release role, application publication and finally optional DNS/HTTPS. Its commands are instructions for later review, not operations executed by the agent.

`bootstrap.json` prepares a private, encrypted, retained/versioned artifact bucket and requires conditional writes. `github-release.json` defines exact subject/audience trust and a role limited to stack descriptions, one function's code/configuration reads and code updates, and the designated storage. It grants no infrastructure mutation, IAM mutation, Lambda configuration update, DNS/CDN change or object deletion. The operator provisions infrastructure separately; no credentials are stored in the repository.

The manual identity-check workflow reports only trust identifiers. The release workflow runs only on `deployment`, uses the protected `sandbox` environment and requires a main-history commit with successful CI. It builds/tests before requesting OIDC credentials and validates explicit account/role settings. Environment branch restrictions must be configured externally; an environment subject alone does not constrain the branch. Owner/repository IDs in newer GitHub OIDC subjects are retained rather than guessed.

The release script defaults to a local dry-run preview. Apply is reserved for the GitHub workflow. It checks stack/function configuration, validates all upload bytes, checks current code against a retained artifact, uses immutable/checksummed uploads, updates API code with a revision fence, waits/verifies its hash, then uploads assets/root files and HTML last. A job summary records previous code/HTML identities and partial progress; hosted smoke checks exposure, selected HTML, table generation and private-path exclusion. No automatic rollback or atomic publication is claimed.

CloudFormation owns runtime infrastructure; routine code updates deliberately use Lambda's code-only API. The stack's ArtifactKey is therefore an operator baseline, not the current release record. Before any later manual API infrastructure update, synchronize that parameter to the actual current code ZIP as described in the walkthrough. This avoids granting CI the configuration permissions that CloudFormation function updates can require, while making the operational ownership/rollback boundary explicit.

No AWS resources, GitHub settings, deployment branch, credentials or DNS records were created. First live OIDC/IAM/CDN/rollout behavior remains unverified. Templates and workflow operations are concrete review artifacts; the walkthrough does not itself authorize provisioning.

Validation: 19 release tests passed using mocked AWS/smoke operations, covering ordering, hashes, immutable retries, initial/denied reads, revision races, partial failures, stack/configuration boundaries and policy scope. The local plan command passed without AWS credentials or calls. All four sandbox templates passed `cfn-lint 1.61.0`; CI and both new workflows passed `actionlint 1.7.12` (without optional ShellCheck integration). Formatting, whitespace and changed local Markdown file targets passed. No live account-policy simulation, OIDC exchange with AWS, real S3 upload, Lambda update, hosted smoke or remote CI run was performed. Those remain deliberate external steps after review/merge; local mock success does not certify actual cloud permissions or pricing eligibility.

## Branch closeout

Final verification passed workspace type checks, 3,294 tests, full and practice-only frontend builds, 27 artifact/release checks and 348 PostgreSQL checks, plus local Chrome and template/workflow validation. See the [verification record](../verification/practice-sandbox-preparation-verification.md) for actual evidence and limits. After review/merge, follow the [operator walkthrough](../deployment/practice-sandbox-runbook.md) with the user; no provisioning or external configuration has been performed. Suggested rollout-fix branch `040-chore-practice-sandbox-rollout` remains provisional.

## Outputs and runtime requirements

- Frontend: `apps/web/dist`, static assets built by Vite. Configure SPA fallback once client-side routes exist.
- Backend: ordinary Node startup uses `services/api/dist/server.js`; the new practice Lambda entry is `services/api/dist/lambda.js` with export `handler`. Package matching workspace outputs and production dependencies rather than dangling workspace symlinks. Deployment packaging/runtime selection is still pending.
- Health endpoint: `GET /api/health`.
- Runtime settings: `PORT` and `HOST`. The API handles SIGINT/SIGTERM for graceful shutdown.
- Browser routing: use same-origin `/api` routing, or choose an explicit API origin and add scoped CORS. `VITE_API_URL` is fixed at build time.
- Database and durable scheduling exist in the full product but are excluded from this practice-only sandbox. Reassess their costs before exposing account/demo workflows.

## Selected authentication and email direction

The following development planning is historical context for the full product, not a current inventory of the user's AWS account or a requirement to provision Cognito/email for practice. Recheck dated pricing/quotas before any broader release.

See [Cognito development setup](../development/cognito-development.md) for the prepared CloudFormation template, backend session foundation, and provisioning walkthrough. Resources remain unprovisioned by this work.

Use Amazon Cognito user pools for email/password signup, email confirmation/resend, login, and password recovery. Application roles, class ownership, and enrollments remain in PostgreSQL. MFA and institutional SSO are deferred. No Cognito resources have been provisioned as part of this documentation update.

As checked October 12, 2026, Cognito Lite and Essentials include a 10,000 monthly active user allowance for direct/social sign-in, subject to AWS account/organization terms. This is an authentication allowance, not a free allowance for every related AWS service. Email delivery and optional features have separate cost considerations. Recheck [Cognito pricing](https://aws.amazon.com/cognito/pricing/) before provisioning.

Initially use `COGNITO_DEFAULT` for development and a small controlled demo:

- AWS lists a non-adjustable limit of **50 emails daily per AWS account** for the default email feature, shared across users and pools. Confirmation, resends, and recovery consume the allowance; it does not represent 50 guaranteed signups. See [Cognito quotas](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html).
- Without a custom source identity, the sender is `no-reply@verificationemail.com`. See [Cognito email settings](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-email.html).
- Verify confirmation and recovery against a development pool; preconfirmed synthetic accounts can reduce repetitive development sends.
- Configure Cognito to use our SES sending configuration before broader public registration. Plan sender verification, applicable region rules, SES sandbox/production access, quotas, and sending costs. Changing delivery configuration keeps Cognito as the identity provider.

Include confirmation/resend and forgot/reset-password screens in `003-feat-classroom-access`. Recovery responses should avoid disclosing account existence. Decide app-client configuration, token/session handling, environment separation, and application-user provisioning before coding these flows.

## Remaining hosting decisions

1. What demo traffic, response time, and downtime are acceptable?
2. Can the API use request-driven/serverless execution, or does it need a persistent process? A serverless choice needs an adapter and deployment entry point.
3. How will PostgreSQL, background jobs, and demo resets run affordably?
4. What is the monthly budget, including logs, storage, requests, data transfer, and any network infrastructure?
5. Which region, domain, TLS, secret management, and CI deployment permissions are appropriate?

Compare complete monthly costs and operational work for the selected candidates, record the decision, and prepare a reviewable deployment configuration before provisioning. Keep this first scaffold portable until that decision is made.
