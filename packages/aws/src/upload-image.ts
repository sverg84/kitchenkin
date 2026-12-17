import "server-only";

import { createHash } from "node:crypto";

import {
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getS3Client } from "./clients";
import { getCloudFrontUrl, getS3Bucket } from "./env";

export type UploadedImage = {
  /** SHA-256 (hex) of the original upload bytes; also the S3 key prefix. */
  id: string;
  /** CloudFront URL of the stored WebP. */
  src: string;
};

type UploadTarget = {
  s3: Pick<S3Client, "send">;
  bucket: string;
  cdnUrl: string;
};

/**
 * Content hash used as the image id and S3 key prefix.
 *
 * @param buffer - The original upload bytes (before conversion)
 * @returns The hex SHA-256 digest
 */
export function hashImage(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

/**
 * Converts an image to WebP and names it after the hash of the original bytes.
 *
 * @param buffer - The original upload bytes
 * @returns The image id, the S3 key (`<hash>.webp`) and the WebP bytes
 */
export async function convertToWebp(
  buffer: Buffer,
): Promise<{ id: string; key: string; body: Buffer }> {
  const id = hashImage(buffer);
  // Loaded on first use: @kk/domain re-exports this package, so a top-level
  // import would load sharp's native libvips in every route that reads
  // recipes, and a sharp load failure would break them all (not just upload).
  const { default: sharp } = await import("sharp");
  const body = await sharp(buffer).toFormat("webp").toBuffer();
  return { id, key: `${id}.webp`, body };
}

/**
 * Stores a recipe image in S3 as WebP, content-addressed by the SHA-256 of the
 * original bytes. If an object with that hash prefix already exists, nothing
 * is converted or written and the existing object's URL is returned.
 *
 * @param input.buffer - The original upload bytes
 * @param target - S3 client, bucket and CDN base URL; defaults to the app's env
 * @returns The image id and its CloudFront URL
 */
export async function uploadRecipeImage(
  { buffer }: { buffer: Buffer },
  target?: UploadTarget,
): Promise<UploadedImage> {
  const { s3, bucket, cdnUrl } = target ?? {
    s3: getS3Client(),
    bucket: getS3Bucket(),
    cdnUrl: getCloudFrontUrl(),
  };

  const id = hashImage(buffer);

  const existing = await s3.send(
    new ListObjectsV2Command({ Bucket: bucket, Prefix: id, MaxKeys: 1 }),
  );
  const existingKey = existing.Contents?.[0]?.Key;
  if (existingKey) {
    return { id, src: `${cdnUrl}/${existingKey}` };
  }

  const { key, body } = await convertToWebp(buffer);

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: "image/webp",
    }),
  );

  return { id, src: `${cdnUrl}/${key}` };
}
