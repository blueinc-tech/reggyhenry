import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { verifyTurnstile } from "../lib/turnstile.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = realFetch;
	delete process.env.TURNSTILE_SECRET_KEY;
});

function mockSiteverify(success: boolean) {
	const calls: [string, RequestInit][] = [];
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		calls.push([url, init]);
		return new Response(JSON.stringify({ success, "error-codes": success ? [] : ["invalid-input-response"] }));
	}) as typeof fetch;
	return calls;
}

test("turnstile check is skipped when no secret key is set", async () => {
	const calls = mockSiteverify(false);
	assert.equal(await verifyTurnstile(undefined), true);
	assert.equal(calls.length, 0);
});

test("turnstile rejects a missing token without calling Cloudflare", async () => {
	process.env.TURNSTILE_SECRET_KEY = "secret";
	const calls = mockSiteverify(true);
	assert.equal(await verifyTurnstile(""), false);
	assert.equal(await verifyTurnstile(null), false);
	assert.equal(calls.length, 0);
});

test("turnstile sends the token, secret and IP to siteverify", async () => {
	process.env.TURNSTILE_SECRET_KEY = "secret";
	const calls = mockSiteverify(true);
	assert.equal(await verifyTurnstile("tok", "203.0.113.9"), true);
	const [url, init] = calls[0];
	assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
	const body = init.body as URLSearchParams;
	assert.equal(body.get("secret"), "secret");
	assert.equal(body.get("response"), "tok");
	assert.equal(body.get("remoteip"), "203.0.113.9");
});

test("turnstile fails when Cloudflare rejects the token or is unreachable", async () => {
	process.env.TURNSTILE_SECRET_KEY = "secret";
	mockSiteverify(false);
	assert.equal(await verifyTurnstile("bad"), false);
	globalThis.fetch = (async () => Promise.reject(new Error("offline"))) as typeof fetch;
	assert.equal(await verifyTurnstile("tok"), false);
});
