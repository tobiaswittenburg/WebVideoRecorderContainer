import { test } from "node:test";
import assert from "node:assert/strict";
import { isFfmpegProblem } from "../server/ffmpeg-job.js";

test("FFmpeg source diagnostics are distinguished from actual corruption", () => {
  assert.equal(isFfmpegProblem("[h264 @ 1] Increasing reorder buffer to 2\n"), false);
  assert.equal(isFfmpegProblem("[https @ 1] mime type is not rfc8216 compliant\n"), false);
  assert.equal(isFfmpegProblem("[https @ 1] Stream ends prematurely at 163283, should be 848256\n"), true);
  assert.equal(isFfmpegProblem("[mpegts @ 1] Packet corrupt (stream = 0, dts = 8356165412).\n"), true);
});
