import "server-only";

import { createHash, createHmac, type Hash, type Hmac } from "node:crypto";

import { SignatureV4 } from "@smithy/signature-v4";
import type { Checksum, SourceData } from "@smithy/types";

import { getAwsCredentials } from "./env";

function toBuffer(data: SourceData): Buffer {
  if (typeof data === "string") return Buffer.from(data, "utf8");
  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }
  return Buffer.from(data);
}

/** SHA-256 / HMAC-SHA256 for SignatureV4, backed by node:crypto. */
class NodeSha256 implements Checksum {
  private hash: Hash | Hmac;

  constructor(private readonly secret?: SourceData) {
    this.hash = this.create();
  }

  private create(): Hash | Hmac {
    return this.secret === undefined
      ? createHash("sha256")
      : createHmac("sha256", toBuffer(this.secret));
  }

  update(data: Uint8Array): void {
    this.hash.update(toBuffer(data));
  }

  async digest(): Promise<Uint8Array> {
    return new Uint8Array(this.hash.digest());
  }

  reset(): void {
    this.hash = this.create();
  }
}

/**
 * Region of a Lambda Function URL (`https://<id>.lambda-url.<region>.on.aws/`).
 *
 * @throws If the URL is not a Lambda Function URL.
 */
export function lambdaFunctionUrlRegion(url: URL): string {
  const match = /^[a-z0-9]+\.lambda-url\.([a-z0-9-]+)\.on\.aws$/.exec(
    url.hostname,
  );
  if (!match) {
    throw new Error("Expected a Lambda Function URL (*.lambda-url.<region>.on.aws)");
  }
  return match[1];
}

type SignedPostOptions = {
  /** Overrides the region parsed from the URL (for tests / custom domains). */
  region?: string;
  signal?: AbortSignal;
};

/**
 * POSTs JSON to a Lambda Function URL configured with `AuthType: AWS_IAM`,
 * signing the request with SigV4 using the app's IAM credentials
 * (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`). The caller needs
 * `lambda:InvokeFunctionUrl` (and `lambda:InvokeFunction`) on the function.
 */
export async function postSignedLambdaUrl(
  endpoint: string,
  body: string,
  { region, signal }: SignedPostOptions = {},
): Promise<Response> {
  const url = new URL(endpoint);

  const signer = new SignatureV4({
    service: "lambda",
    region: region ?? lambdaFunctionUrlRegion(url),
    credentials: getAwsCredentials(),
    sha256: NodeSha256,
  });

  const signed = await signer.sign({
    method: "POST",
    protocol: url.protocol,
    hostname: url.hostname,
    port: url.port ? Number(url.port) : undefined,
    path: url.pathname,
    query: Object.fromEntries(url.searchParams),
    headers: {
      host: url.host,
      "content-type": "application/json",
    },
    body,
  });

  // fetch derives Host from the URL; it matches the signed value.
  const { host: _host, ...headers } = signed.headers;

  return fetch(url, { method: "POST", headers, body, signal });
}
