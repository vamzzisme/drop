// Run: npm test. Proves the app rejects AI output that breaks YouTube's limits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Copy, Release, videoIdFrom } from "./schema.ts";

const good = {
  titles: ["Monsoon Letters | Lo-fi Telugu Love Song", "b", "c", "d", "e"],
  description: "A slow, rain-soaked love song about two people and one city. ".repeat(3),
  hashtags: ["#lofi", "#telugu", "#lovesong"],
  hook: "Rain, chai and a love letter you never sent.",
  credits: [{ role: "Music", name: "Someone Real" }],
};

test("accepts output inside YouTube's limits", () => {
  assert.equal(Copy.safeParse(good).success, true);
});

test("rejects a title over 100 characters", () => {
  assert.equal(Copy.safeParse({ ...good, titles: ["x".repeat(101), "b", "c", "d", "e"] }).success, false);
});

test("rejects 70 hashtags (YouTube ignores them all past 60)", () => {
  assert.equal(Copy.safeParse({ ...good, hashtags: Array.from({ length: 70 }, (_, i) => `#tag${i}`) }).success, false);
});

test("rejects a hashtag with a space or no #", () => {
  assert.equal(Copy.safeParse({ ...good, hashtags: ["#lo fi", "#a", "#b"] }).success, false);
  assert.equal(Copy.safeParse({ ...good, hashtags: ["lofi", "#a", "#b"] }).success, false);
});

test("rejects the wrong number of titles", () => {
  assert.equal(Copy.safeParse({ ...good, titles: ["only one"] }).success, false);
});

test("reads video IDs from every YouTube link shape", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=Cf0EYuSHFNY&t=3",
    "https://youtu.be/Cf0EYuSHFNY",
    "https://www.youtube.com/shorts/Cf0EYuSHFNY",
    "https://www.youtube.com/embed/Cf0EYuSHFNY",
    "Cf0EYuSHFNY",
  ]) assert.equal(videoIdFrom(url), "Cf0EYuSHFNY", url);
  assert.equal(videoIdFrom("https://example.com/not-a-video"), null);
});

test("release links must be http(s)", () => {
  const page = { id: "Cf0EYuSHFNY", videoId: "Cf0EYuSHFNY", title: "t", artist: "", hook: "", about: "", hashtags: [], credits: [], source: "manual", createdAt: 0 };
  assert.ok(Release.safeParse({ ...page, links: [{ label: "Spotify", url: "https://open.spotify.com/x" }] }).success);
  for (const url of ["javascript:alert(1)", "data:text/html,hi"])
    assert.ok(!Release.safeParse({ ...page, links: [{ label: "x", url }] }).success, url);
});
