import {
  S3ServiceException,
  type PutObjectCommandInput,
} from "@aws-sdk/client-s3";
import assert from "node:assert/strict";
import test from "node:test";
import { publishComparisonSnapshot } from "../src/publish-comparison-snapshot.ts";

const body = Buffer.from("{}");
const key =
  "writings/comparisons/44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a/results.json";
const serviceError = (status: number) =>
  new S3ServiceException({
    name: status === 412 ? "PreconditionFailed" : "AccessDenied",
    $fault: "client",
    $metadata: { httpStatusCode: status },
  });

test("uploads exact bytes once under a hash key outside the mirror", async () => {
  const uploads: PutObjectCommandInput[] = [];
  const upload = async (input: PutObjectCommandInput) => {
    uploads.push(input);
  };
  assert.equal(
    await publishComparisonSnapshot(upload, "reports", "evaluations", body),
    key,
  );
  assert.deepStrictEqual(uploads, [
    {
      Bucket: "reports",
      Key: key,
      Body: body,
      ContentType: "application/json",
      CacheControl: "public, max-age=31536000, immutable",
      IfNoneMatch: "*",
    },
  ]);
  const nextKey = await publishComparisonSnapshot(
    upload,
    "reports",
    "evaluations",
    Buffer.from('{"updated":true}'),
  );
  assert.notEqual(nextKey, key);
  assert.equal(uploads.length, 2);
});

test("reuses an existing snapshot but propagates other upload failures", async () => {
  assert.equal(
    await publishComparisonSnapshot(
      async () => {
        throw serviceError(412);
      },
      "reports",
      "evaluations",
      body,
    ),
    key,
  );
  for (const error of [serviceError(403), new Error("connection lost")]) {
    await assert.rejects(
      publishComparisonSnapshot(
        async () => {
          throw error;
        },
        "reports",
        "evaluations",
        body,
      ),
      (actual) => actual === error,
    );
  }
});

test("rejects a mirror prefix that would delete snapshots", async () => {
  for (const prefix of [
    "writings",
    "writings/comparisons",
    key.slice(0, key.lastIndexOf("/")),
  ]) {
    await assert.rejects(
      publishComparisonSnapshot(
        async () => {
          assert.fail("must not upload");
        },
        "reports",
        prefix,
        body,
      ),
      /outside the report mirror/,
    );
  }
});
