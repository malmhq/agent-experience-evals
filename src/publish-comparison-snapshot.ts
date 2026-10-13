import {
  S3ServiceException,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";

export const publishComparisonSnapshot = async (
  putObject: (input: PutObjectCommandInput) => Promise<unknown>,
  bucket: string,
  mirrorPrefix: string,
  body: Uint8Array,
): Promise<string> => {
  const hash = createHash("sha256").update(body).digest("hex");
  const key = `writings/comparisons/${hash}/results.json`;
  if (key.startsWith(`${mirrorPrefix}/`)) {
    throw new Error(
      "Comparison snapshots must stay outside the report mirror.",
    );
  }
  try {
    await putObject({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: "application/json",
      CacheControl: "public, max-age=31536000, immutable",
      IfNoneMatch: "*",
    });
  } catch (error) {
    if (!(
      error instanceof S3ServiceException &&
      error.$metadata.httpStatusCode === 412
    )) {
      throw error;
    }
  }
  return key;
};
