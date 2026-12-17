# Lambda Packages

This directory contains repo-owned AWS Lambda handlers for KitchenKin.

## App integration (current)

| Function           | Package Folder             | Handler         | Called by app? | App env / module |
| ------------------ | -------------------------- | --------------- | -------------- | ---------------- |
| Image upload       | `lambda/image-upload/`     | `index.handler` | **Yes**        | `IMAGE_UPLOAD_ENDPOINT` via [`packages/domain/src/integrations/lambda.ts`](../packages/domain/src/integrations/lambda.ts), SigV4-signed by [`packages/aws/src/lambda-url.ts`](../packages/aws/src/lambda-url.ts) |
| Allergen detection | `lambda/detect-allergens/` | `index.handler` | **No** (rollback only) | Replaced by `@kk/aws` (`detectAllergens`) |
| Image delete       | `lambda/image-delete/`     | `index.handler` | **No** (rollback only) | Replaced by `@kk/aws` (`deleteImageInS3`) |

`detect-allergens` and `image-delete` remain in this repo for rollback. The live app uses `@kk/aws` (Bedrock + S3 SDK) from `@kk/domain` recipe mutations. You can leave the Function URLs deployed until you are confident with the in-repo path; then decommission those two functions in AWS.

**Image upload:** In AWS, attach the **`S3ImageProcessDeps`** Lambda layer (Node 22.x / x86_64); it provides **`sharp`** at runtime. This repo lists **`sharp`** under **`devDependencies`** so `bun run install:prod` omits it from the deployment zip. The **`bundle`** script passes **`--external:sharp`** so `bun run zip:bundle` inlines the S3 client but leaves `import "sharp"` to the layer. To run `lambda/image-upload/index.mjs` locally, use **`bun install`** (without `--production`) in that folder so `sharp` is installed.

## Image upload: authentication and bucket selection

The Function URL uses **`AuthType: AWS_IAM`**. The web app signs each request with SigV4 using the same IAM user as `@kk/aws`, so only the app server can invoke it. That server sits behind the session check in `/api/image-upload`. Unsigned requests get **403** from AWS before the function runs.

The bucket and CDN host come from the function's **own environment**, not from the request:

| Lambda env var | Production function | Local/dev function |
| --- | --- | --- |
| `BUCKET_NAME` | `kitchenkin` | `kitchenkin-local` |
| `CLOUDFRONT_URL` | `https://d2uormq82zl5xd.cloudfront.net` | `https://d32xnewsgayu64.cloudfront.net` |
| `S3_REGION` (optional) | `us-west-1` | `us-west-1` |

The handler returns 500 if `BUCKET_NAME` or `CLOUDFRONT_URL` is missing. Use one function per environment. Point `IMAGE_UPLOAD_ENDPOINT` in `apps/web/.env` at the dev function, and the Vercel env var at the production function.

### IAM for the app user

Add to the identity policy of the IAM user whose keys are in `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`:

```json
{
  "Effect": "Allow",
  "Action": ["lambda:InvokeFunctionUrl", "lambda:InvokeFunction"],
  "Resource": [
    "arn:aws:lambda:us-west-1:<ACCOUNT_ID>:function:kitchenkin-image-upload",
    "arn:aws:lambda:us-west-1:<ACCOUNT_ID>:function:kitchenkin-image-upload-local"
  ]
}
```

`lambda:InvokeFunctionUrl` is what IAM-auth Function URLs check. `lambda:InvokeFunction` is included because AWS has been tightening Function URL permissions; check the current [Function URL access control docs](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html) when applying this. Same-account callers need no resource-based policy.

### Rollout (no downtime)

1. **Dev function first.** Create `kitchenkin-image-upload-local` from the same zip, with the dev env vars above and the `S3ImageProcessDeps` layer. Point local `IMAGE_UPLOAD_ENDPOINT` at it. After step 2, the production function ignores the old `x-env` header, so local dev must not use the production URL.
2. **Production function code and env.** Set the env vars (this replaces all existing variables on the function):

   ```bash
   aws lambda update-function-configuration --function-name kitchenkin-image-upload \
     --environment "Variables={BUCKET_NAME=kitchenkin,CLOUDFRONT_URL=https://d2uormq82zl5xd.cloudfront.net}"
   cd lambda/image-upload && bun run zip:index
   aws lambda update-function-code --function-name kitchenkin-image-upload \
     --zip-file fileb://dist/function-index.zip
   ```

3. **IAM.** Attach the policy above to the app's IAM user.
4. **App.** Deploy the web app with the signing change. A URL that is still `NONE` accepts signed requests too, so uploads keep working.
5. **Lock the URL.** Switch each function URL to IAM auth and remove the public invoke permission AWS added for `NONE`:

   ```bash
   aws lambda update-function-url-config --function-name kitchenkin-image-upload --auth-type AWS_IAM
   aws lambda get-policy --function-name kitchenkin-image-upload   # find the public statement id
   aws lambda remove-permission --function-name kitchenkin-image-upload \
     --statement-id FunctionURLAllowPublicAccess                    # use the id from get-policy
   ```

6. **Verify.**

   ```bash
   curl -s -o /dev/null -w "%{http_code}\n" -X POST "<function url>" \
     -H "content-type: application/json" -d '{}'                   # expect 403
   ```

   Then upload an image through the app (signed in) on a preview or production deployment and confirm it appears.

**Rollback:** switch the URL back to `--auth-type NONE` and re-add the public permission. The signed app code keeps working against a `NONE` URL.

## Runtime and Packaging

- Target Node runtime: `22.x` (see each package's `engines` field).
- **`bun run zip:index`** (recommended for these functions): writes **`dist/function-index.zip`** containing **only** `index.mjs` at the archive root (handler stays **`index.handler`**). Use this when relying on the **Lambda Node.js 22 runtime–included AWS SDK for JavaScript v3** and any layers (**`S3ImageProcessDeps`** for **`sharp`** on image-upload). No `install:prod` needed to produce the artifact.
- **`bun run zip`**: full deployment package with `node_modules` (after **`bun run install:prod`**).
- **`bun run bundle`** / **`bun run zip:bundle`**: single-file esbuild output + zip (self-contained SDK in the bundle unless externals apply).

See [Runtime-included SDK versions (Node.js)](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html#nodejs-sdk-included) for the pinned SDK v3 minor on Lambda.

## Manual Deployment (Current Scope)

### 1) Build a package

Example for image upload (index-only zip):

```bash
cd lambda/image-upload
bun run zip:index
```

### 2) Upload to AWS Lambda

- Console: Lambda -> Code -> Update -> Update from .zip file
- CLI:

```bash
aws lambda update-function-code \
  --function-name kitchenkin-image-upload \
  --zip-file fileb://dist/function-index.zip
```

Repeat for rollback-only packages (`detect-allergens`, `image-delete`) only if you still need those Function URLs.

## IAM Notes

- All functions: CloudWatch logs permissions (`logs:CreateLogGroup`, `logs:CreateLogStream`, `logs:PutLogEvents`).
- `detect-allergens` (rollback) and Next.js `@kk/aws`: invoke global inference profile **`global.anthropic.claude-haiku-4-5-20251001-v1:0`** (source region typically `us-west-2`). Grant `bedrock:InvokeModel` on:
  - `arn:aws:bedrock:us-west-2:<ACCOUNT_ID>:inference-profile/global.anthropic.claude-haiku-4-5-20251001-v1:0`
  - `arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0` (in-region FM)
  - `arn:aws:bedrock:::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0` (global FM for routed destination Regions)
  - Condition foundation-model access with `bedrock:InferenceProfileArn` set to the inference-profile ARN (plus `aws:RequestedRegion: unspecified` on the global FM statement).
- `image-upload`: S3 permissions for listing and writing objects in its own bucket (`s3:ListBucket`, `s3:PutObject`). Callers need `lambda:InvokeFunctionUrl` (see above).
- `image-delete` (rollback): S3 permissions for listing and deleting objects (`s3:ListBucket`, `s3:DeleteObject`).

For the Next.js app (`@kk/aws`), grant the dedicated IAM user the Bedrock profile/FM permissions above plus S3 delete (`s3:ListBucket` / `s3:DeleteObject` on `kitchenkin` and `kitchenkin-local`). Credentials live in `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` on Vercel / `apps/web/.env`.

## Out of Scope for Now

Automated redeployment (GitHub Actions, SAM/CDK, or CodePipeline) is intentionally out of scope. The current flow is manual packaging plus manual upload per function.
