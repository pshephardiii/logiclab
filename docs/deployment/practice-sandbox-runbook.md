# Practice sandbox deployment walkthrough

Prepared for branch 039. These are reviewed setup instructions, not evidence that the setup has been performed. Work through one section at a time with the agent after reviewing the configuration and costs. No AWS resources, GitHub settings, branch promotions or DNS records were changed while preparing this document.

## Intended setup and cost review

Use `us-east-1` for this sandbox. Host only anonymous truth tables, Fitch/dependency practice, truth trees and their public samples. No PostgreSQL, Cognito, email, billing, scheduled jobs, load balancer, NAT gateway, paid WAF or provisioned Lambda concurrency is included.

Illustrative incremental monthly usage, checked November 25, 2026:

| Component         | Assumption                                                                                                       | Approximate charge                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| CloudFront        | 10 GB transfer, 100,000 requests, 10,000 function invocations; account still within published monthly allowances | $0                                                            |
| HTTP API + Lambda | 10,000 API calls, 256 MiB, 200 ms average execution                                                              | $0.02 before Lambda/API free allowances                       |
| S3                | 1 GB Standard storage including retained releases, 1,000 writes and 20,000 origin reads                          | About $0.04                                                   |
| CloudWatch        | 100 MB log ingestion and small seven-day retained volume                                                         | About $0.06                                                   |
| HTTPS/DNS         | Non-exportable ACM certificate used with CloudFront; existing registrar DNS                                      | No additional certificate or AWS hosted-zone purchase planned |

This low-traffic example totals roughly $0.12, not a quote or measured production bill. Execution time, traffic, region/account allowances, storage accumulation, API request sizes and log volume are assumptions. Domain purchase/renewal, tax, existing AWS resources and any GitHub plan charges are excluded. A $5 monthly alert target leaves substantial room for this scenario, but alerts/throttles are not a hard spending cap. Review the actual account before provisioning. Sources: [CloudFront](https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/), [HTTP API](https://aws.amazon.com/api-gateway/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [S3](https://aws.amazon.com/s3/pricing/), [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/), [ACM](https://aws.amazon.com/certificate-manager/pricing/).

The template uses pay-as-you-go CloudFront with PriceClass_100. Before applying it, compare the account's eligibility for the $0 flat-rate plan and its caching/WAF requirements. No paid subscription or standalone WAF is created by these templates. Do not switch pricing or add paid services merely to get past a setup error.

## 1. Verify account and local preparation

1. Sign in to the intended AWS account using your normal administrative/operator identity. Do not create or share root access keys. Keep account credentials, browser session tokens and OIDC JWTs private.
2. Open Billing and Cost Management. Check the current bill and existing resources so old account charges are not attributed to this sandbox. Review free-tier/credit eligibility. Set an appropriate cost budget and email alerts, such as $5/month with actual/forecast notifications, after reviewing the option's terms. This does not automatically stop charges.
3. Select **US East (N. Virginia), us-east-1** in the AWS console. CloudFront is global; the certificate for a custom CloudFront hostname must also be in us-east-1.
4. In Lambda, check the account's concurrency quota/available reservation capacity. The template reserves two executions. If AWS will not permit that reservation, stop and review the quota/template with the agent rather than silently removing the limit.
5. Confirm the exact registered domain and its current DNS provider. Plan `logiclab.<registered-domain>`; leave the root available for the separate portfolio. Change no DNS records yet.
6. Review/merge the preparation branch and wait for successful CI. Locally use Node.js 24.9+ and the project's required npm version, plus `zip`/`unzip`. Run:

   ```sh
   npm ci
   npm run sandbox:test:api
   npm run sandbox:test:web
   npm run sandbox:test:release
   npm run sandbox:release:plan
   ```

   The last command is a local preview and makes no AWS calls. Before merge, a local preview may include uncommitted work; it is not a hosted release record. The build commands force the sandbox settings without editing `.env`.

7. Read `dist/practice-api/manifest.json`. Keep its `artifact` filename for the following steps. Site files are in `dist/practice-web/site`; do not upload the repository, `.env`, node_modules or the entire dist directory.

## 2. Create the private artifact bucket

1. Open CloudFormation in us-east-1. Choose **Create stack → With new resources (standard)**.
2. Choose an existing template and upload [bootstrap.json](../../infra/practice-sandbox/bootstrap.json).
3. Name the stack `logiclab-sandbox-artifacts`. If that name already exists, inspect it with the agent before changing anything.
4. Leave stack permissions at the operator/default setting; do not introduce an unreviewed service role. Review the resources: one private S3 bucket and its policy, with encryption, versioning and retention. Create the stack only after approving this review.
5. Wait for `CREATE_COMPLETE`. Open **Outputs** and copy `ArtifactBucket`.
6. Open AWS CloudShell in us-east-1. Use **Actions → Upload file** to upload the exact ZIP named by the local API manifest. This avoids setting up local long-lived AWS keys.
7. In CloudShell, fill in these two public identifiers, then upload the immutable object:

   ```sh
   sandbox_bucket='PASTE_ArtifactBucket_OUTPUT'
   sandbox_zip='PASTE_EXACT_MANIFEST_ARTIFACT_FILENAME'
   aws s3api put-object \
     --bucket "$sandbox_bucket" --key "$sandbox_zip" --body "$sandbox_zip" \
     --if-none-match '*' --content-type application/zip \
     --checksum-algorithm SHA256 \
     --checksum-sha256 "$(openssl dgst -sha256 -binary "$sandbox_zip" | openssl base64 -A)" \
     --region us-east-1
   ```

   Conditional writes are required by the bucket policy. A retry of an existing key returns `PreconditionFailed`; verify its checksum instead of overwriting or deleting it. Preserve release objects for rollback.

## 3. Create the backend

1. Create another standard CloudFormation stack using [api.json](../../infra/practice-sandbox/api.json).
2. Name it `logiclab-sandbox-api`. Use `ResourcePrefix=logiclab-sandbox`, `ArtifactBucket` from section 2 and `ArtifactKey` equal to the ZIP filename.
3. Review the Lambda/logs/HTTP API and the execution role. Acknowledge IAM creation only after reviewing the role's own-log permissions. Create the stack with the operator's permissions.
4. Wait for `CREATE_COMPLETE`. Record `ApiOrigin`, `FunctionName`, `ExecutionRoleArn` and `ApiId` from Outputs. These are identifiers, not login credentials.
5. Open `<ApiOrigin>/api/health` and `<ApiOrigin>/api/product-exposure` in the browser. Expect HTTP 200 and exposure exactly `practice-only`. `<ApiOrigin>/api/assignments` must return 404. There is no frontend on this origin.
6. If stack creation fails, inspect Events before retrying. Artifact region/key/checksum, permissions and concurrency capacity are common setup boundaries. Do not replace this with full-product startup or provision a database to fix practice hosting.

## 4. Create the frontend/CDN

1. Create a standard stack using [site.json](../../infra/practice-sandbox/site.json), named `logiclab-sandbox-site`.
2. Use `ResourcePrefix=logiclab-sandbox` and `ApiOrigin` exactly as output by the API stack, including `https://` and no trailing slash.
3. Leave `CustomDomainName` and `CertificateArn` empty for the initial deployment.
4. Review the private S3 bucket, signed CloudFront origin, edge rewrite, HTTPS and cache settings. Confirm the selected pricing approach/cost estimate, then create the stack.
5. Wait for `CREATE_COMPLETE`; CloudFront creation may take several minutes. Record `FrontendBucket`, `DistributionId`, `CloudFrontUrl` and `DnsTarget`.
6. The site bucket is still empty, so a missing-object response at the CloudFront URL is expected until section 7 publishes its files. Do not make the bucket public or add a blanket error-to-HTML fallback.

## 5. Prepare GitHub release promotion and identity

Repository: [pshephardiii/logiclab](https://github.com/pshephardiii/logiclab). These workflows must first exist on main to be available in Actions.

1. From an up-to-date, clean main, create the intended promotion branch if it does not already exist:

   ```sh
   git switch main
   git pull --ff-only
   git switch -c deployment
   git push -u origin deployment
   ```

   If deployment already exists, use the later promotion sequence instead. Do not force-push or create a merge commit only on deployment; the release commit must also be in main's history.

2. In repository **Settings → Environments**, create an environment named exactly `sandbox`.
3. Set its deployment branch policy to **Selected branches and tags**, allowing only branch `deployment`. Do not allow main, arbitrary feature branches or pull-request refs. This restriction is required because the OIDC subject identifies the environment rather than the branch.
4. If available, add a required reviewer. For solo operation, avoid a rule that prevents you from reviewing your own deployment. Regardless, the workflows run only by manual dispatch and the release requires successful CI for the exact commit.
5. Wait for CI on the promoted commit to pass.
6. In **Actions → Sandbox identity check → Run workflow**, choose `deployment`. Approve the environment job if prompted.
7. Read its job summary and copy the **subject** exactly. The audience should be `sts.amazonaws.com`. The subject may include immutable owner/repository IDs; do not guess its format from the repository name. The workflow prints only these trust identifiers, never the JWT. See [GitHub's OIDC guidance](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).

## 6. Configure the scoped AWS release role

1. In AWS IAM, open **Identity providers**. Reuse an existing provider for `https://token.actions.githubusercontent.com` if present. Otherwise choose **Add provider → OpenID Connect**, enter that URL and audience `sts.amazonaws.com`, and follow the console's certificate/provider verification prompts. Do not delete a provider used by other repositories.
2. Copy the provider ARN for this AWS account.
3. Create a CloudFormation stack named `logiclab-sandbox-github` using [github-release.json](../../infra/practice-sandbox/github-release.json).
4. Fill its parameters from the prior outputs: exact provider ARN/subject, API/site stack names, API function name, artifact bucket and frontend bucket. Review the trust condition: exact audience and subject, with no wildcard repository/environment trust.
5. Review permissions: read only the two stack descriptions, read/update code for this one function, and read/write the two designated buckets. It cannot change Lambda configuration, mutate IAM/CloudFormation/CDN/DNS, create infrastructure or delete objects. Approve IAM role creation only after this review.
6. Wait for `CREATE_COMPLETE`; record `ReleaseRoleArn`.
7. Back in GitHub's `sandbox` environment, add these **Variables**, not AWS access-key secrets:

   | Variable                   | Value                        |
   | -------------------------- | ---------------------------- |
   | `SANDBOX_AWS_ACCOUNT_ID`   | Intended 12-digit account ID |
   | `SANDBOX_RELEASE_ROLE_ARN` | ReleaseRoleArn output        |
   | `SANDBOX_API_STACK`        | `logiclab-sandbox-api`       |
   | `SANDBOX_SITE_STACK`       | `logiclab-sandbox-site`      |
   | `SANDBOX_ARTIFACT_BUCKET`  | ArtifactBucket output        |

   The release workflow checks the account/role pairing before requesting AWS credentials. Configure no long-lived access key, database secret or Cognito setting for this deployment.

## 7. Publish and check the first release

1. Open **Actions → Release practice sandbox → Run workflow**, choosing branch `deployment`.
2. Review the selected commit and approve the environment job if required. The workflow verifies that commit is in main and has successful CI, rebuilds/tests both artifacts, tests release behavior and previews its plan before requesting short-lived AWS credentials.
3. It reads the existing stacks/function, verifies practice-only runtime settings and local bytes, stores immutable artifacts, updates API code using its revision ID if needed, then uploads assets/root files and index.html last. It does not update infrastructure stacks. It performs a small hosted smoke check through the CloudFront URL.
4. Read the job summary. Keep its release-manifest key, previous API ZIP, previous/new HTML version IDs and commit. A failed job may have published some changes; it is not an automatic rollback or proof that nothing changed.
5. Open the CloudFront URL. Check table sample/solution, Fitch and dependency sample walkthroughs, both truth-tree examples, a page reload at `/practice/proofs`, and mobile containment. `/account` and `/demo/classes` should show the practice not-found page; private API paths must remain 404.
6. Confirm exposure metadata is `practice-only`, API errors remain JSON, missing assets remain errors, and no account/demo requests occur in DevTools. Check logs and initial cost/usage after traffic arrives. Record the actual deployment commit and findings with the agent.

Local mocks/linting do not establish that AWS IAM, the OIDC subject, account quotas or the real CDN work. If a live permission/setup error appears, stop and inspect the specific error; make a narrow reviewed adjustment rather than granting AdministratorAccess to the workflow.

## 8. Attach the domain after the AWS URL works

1. Confirm the exact hostname, for example `logiclab.<registered-domain>`, and that the intended DNS zone is managed at Namecheap. Domain registration and DNS hosting may be separate.
2. In **ACM, us-east-1**, request a public **non-exportable** certificate for that hostname using DNS validation. No wildcard or paid certificate purchase is needed for this one hostname.
3. Copy the ACM validation CNAME name/value. In Namecheap **Domain List → Manage → Advanced DNS**, add the record if Namecheap is the authoritative DNS provider. Check whether the UI expects only the host portion; do not duplicate the domain suffix. Use the actual provided values and leave existing mail/other records alone. Keep the validation record for certificate renewal. Wait for ACM status **Issued**.
4. Update only the site stack using its current template, setting `CustomDomainName` and `CertificateArn` together. Review the change set: alias/certificate changes should not replace the bucket or API. Wait for completion.
5. Add a CNAME whose host is `logiclab` and whose target is `DnsTarget`, without `https://` or a path. Remove a conflicting record for that same host only after inspecting it. Do not change root-domain records or nameservers to accomplish this subdomain setup.
6. After propagation, open `https://logiclab.<registered-domain>`, inspect the certificate and repeat the short practice check. An HTTP visit should redirect to HTTPS. Keep the AWS-provided URL for diagnosis.

## Future promotion, rollback and cleanup

For an ordinary release, merge the feature work into main and wait for CI. Then deliberately advance deployment:

```sh
git switch main
git pull --ff-only
git switch deployment
git pull --ff-only
git merge --ff-only main
git push origin deployment
```

Run the release workflow manually. Merging to main or pushing deployment alone does not publish. Releases are serialized; avoid simultaneous manual AWS updates.

CloudFormation owns the infrastructure configuration; this workflow owns routine code/content publication. The API stack's `ArtifactKey` records its last operator-supplied code key, **not necessarily the currently released code**. Before any later manual API stack update, read the function's actual CodeSha256/current release summary and set `ArtifactKey` to that retained ZIP in the same reviewed update. Otherwise infrastructure work could reinstall older code. The workflow derives current/previous API identities from Lambda's actual code hash, not that stale parameter. Runtime/configuration changes require separate operator review and matching builds.

For rollback, review the failed run's partial-publication summary first. Re-running a previously successful release workflow uses its original commit and rebuilds both packages; it does not promise byte-for-byte restoration of the original build. For exact recovery, the operator can restore the retained prior API ZIP with `lambda update-function-code` and the prior index.html S3 version, using the recorded identifiers; ask the agent to prepare those exact commands for the actual failed run. Preserve old hashed assets so restored HTML and open browser tabs continue working. API and frontend publication are not atomic, so coordinate compatible changes and check both after recovery. No automatic rollback is implemented.

The S3 buckets are retained after stack deletion, and current hashed asset/release objects are not automatically expired. Retained storage continues to cost money. Decommissioning requires a deliberate inventory and cleanup, including CloudFront, backend/logs, release-role/provider dependencies and retained bucket versions. Do not delete shared OIDC providers or unrelated Cognito resources. Never use `s3 sync --delete` as part of routine release promotion.
