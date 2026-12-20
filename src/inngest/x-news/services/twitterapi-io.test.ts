import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { xSearchCredentials } from "../utils/env";
import { fetchTweetsForKeywordQuery, fetchTweetsForSources } from "../operations/fetch-tweets";
import { searchTweets } from "./twitterapi-io";

const env = process.env;
const original = globalThis.fetch;
afterEach(() => {
  process.env = env;
  globalThis.fetch = original;
});

test("a string key always stays on the old host", async () => {
  process.env = { BLIPBIRD_API_KEY: "other", TWITTERAPI_IO_KEY: "old" };
  globalThis.fetch = async (url, init) => {
    assert.equal(new URL(String(url)).hostname, "api.twitterapi.io");
    assert.equal(new Headers(init?.headers).get("X-API-Key"), "old");
    return new Response(null, { status: 410 });
  };
  await assert.rejects(searchTweets(xSearchCredentials(), "q"), /shut down/);
});

test("explicit selection requires its own credential", () => {
  process.env = { X_NEWS_PROVIDER: "blipbird", TWITTERAPI_IO_KEY: "old" };
  assert.throws(xSearchCredentials, /BLIPBIRD_API_KEY/);
});

test("account batching retains handles and isolates the key", async () => {
  process.env = { X_NEWS_PROVIDER: "blipbird", BLIPBIRD_API_KEY: "new" };
  globalThis.fetch = async (url, init) => {
    const request = new URL(String(url));
    assert.equal(request.host, "api.blipbird.com");
    assert.equal(request.searchParams.get("query"), "from:one OR from:two");
    assert.equal(new Headers(init?.headers).get("x-api-key"), "new");
    assert.equal(init?.redirect, "error");
    return Response.json({ tweets: [{ id: "a" }] });
  };
  const result = await fetchTweetsForSources({ apiKey: xSearchCredentials(), sources: ["one", "two"] });
  assert.deepEqual(result.allTweets, [{ id: "a" }]);
});

test("a stale cursor on a final keyword page incurs no second request", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ tweets: [], has_next_page: false, next_cursor: "stale" });
  };
  await fetchTweetsForKeywordQuery({ apiKey: { blipbirdApiKey: "new" }, query: "x" });
  assert.equal(calls, 1);
});
