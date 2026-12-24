import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

import { convertToWebp, uploadRecipeImage } from "./upload-image";

const sample = readFileSync(
  join(import.meta.dir, "../../../apps/web/public/demo/basil-pesto-pasta.jpg"),
);
const expectedHash = createHash("sha256").update(sample).digest("hex");
const cdnUrl = "https://cdn.test";

/** In-memory stand-in for S3Client.send: no AWS calls. */
function stubS3(existingKey?: string) {
  const calls: unknown[] = [];
  const s3 = {
    async send(command: unknown) {
      calls.push(command);
      if (command instanceof ListObjectsV2Command) {
        return existingKey
          ? { KeyCount: 1, Contents: [{ Key: existingKey }] }
          : { KeyCount: 0 };
      }
      if (command instanceof PutObjectCommand) return {};
      throw new Error("unexpected command");
    },
  };
  return { s3: s3 as never, calls };
}

describe("convertToWebp", () => {
  test("names the WebP after the SHA-256 of the original bytes", async () => {
    const { id, key, body } = await convertToWebp(sample);
    expect(id).toBe(expectedHash);
    expect(key).toBe(`${expectedHash}.webp`);
    expect((await sharp(body).metadata()).format).toBe("webp");
  });
});

describe("uploadRecipeImage", () => {
  test("converts and puts a new image", async () => {
    const { s3, calls } = stubS3();
    const result = await uploadRecipeImage(
      { buffer: sample },
      { s3, bucket: "test-bucket", cdnUrl },
    );

    expect(result).toEqual({
      id: expectedHash,
      src: `${cdnUrl}/${expectedHash}.webp`,
    });
    expect(calls).toHaveLength(2);
    const list = calls[0] as ListObjectsV2Command;
    expect(list.input).toMatchObject({
      Bucket: "test-bucket",
      Prefix: expectedHash,
    });
    const put = calls[1] as PutObjectCommand;
    expect(put).toBeInstanceOf(PutObjectCommand);
    expect(put.input).toMatchObject({
      Bucket: "test-bucket",
      Key: `${expectedHash}.webp`,
      ContentType: "image/webp",
    });
  });

  test("skips the upload when the hash already exists", async () => {
    const { s3, calls } = stubS3(`${expectedHash}.webp`);
    const result = await uploadRecipeImage(
      { buffer: sample },
      { s3, bucket: "test-bucket", cdnUrl },
    );

    expect(result.src).toBe(`${cdnUrl}/${expectedHash}.webp`);
    expect(calls).toHaveLength(1);
  });
});
