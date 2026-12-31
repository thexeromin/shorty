process.env.NODE_ENV = "test";

import assert from "node:assert/strict";
import test from "node:test";

import { createApp } from "../src/app.js";
import { openDb } from "../src/db.js";

const ADMIN_PASSWORD = "test-secret-password";

async function startServer(t, { adminPassword = ADMIN_PASSWORD } = {}) {
  const db = openDb(":memory:");
  const app = createApp(db, { adminPassword });

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });

  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  const { port } = server.address();
  return { db, origin: `http://127.0.0.1:${port}` };
}

async function login(origin, password = ADMIN_PASSWORD) {
  const response = await fetch(`${origin}/links/login`, {
    method: "POST",
    body: new URLSearchParams({ password }),
    redirect: "manual",
  });
  const setCookie = response.headers.get("set-cookie");
  const cookie = setCookie ? setCookie.split(";")[0] : "";
  return { response, cookie };
}

function shorten(origin, url) {
  return fetch(`${origin}/shorten`, {
    method: "POST",
    body: new URLSearchParams({ url }),
    redirect: "manual",
  });
}

function createdCode(response, origin) {
  const location = response.headers.get("location");
  assert.ok(location, "expected a redirect location");
  return new URL(location, origin).searchParams.get("created");
}

test("shortens a URL without exposing links on the homepage", async (t) => {
  const { origin } = await startServer(t);

  const response = await shorten(origin, "https://example.com/a/long/path?x=1");
  assert.equal(response.status, 303);

  const code = createdCode(response, origin);
  assert.match(code, /^[A-Za-z0-9_-]{7}$/);

  const homeHtml = await (await fetch(origin)).text();
  assert.ok(!homeHtml.includes(`/${code}`));
  assert.ok(!homeHtml.includes("https://example.com/a/long/path?x=1"));
});

test("protects /links behind ADMIN_PASSWORD", async (t) => {
  const { origin } = await startServer(t);
  const code = createdCode(await shorten(origin, "https://example.com/secret"), origin);

  const unauth = await fetch(`${origin}/links`);
  assert.equal(unauth.status, 401);
  const unauthHtml = await unauth.text();
  assert.ok(unauthHtml.includes('type="password"'));
  assert.ok(!unauthHtml.includes("https://example.com/secret"));

  const badLogin = await login(origin, "wrong-password");
  assert.equal(badLogin.response.status, 401);

  const { response: okLogin, cookie } = await login(origin);
  assert.equal(okLogin.status, 303);
  assert.equal(okLogin.headers.get("location"), "/links");
  assert.ok(cookie);

  const authed = await fetch(`${origin}/links`, { headers: { cookie } });
  assert.equal(authed.status, 200);
  const authedHtml = await authed.text();
  assert.ok(authedHtml.includes(`/${code}`));
  assert.ok(authedHtml.includes("https://example.com/secret"));

  const logout = await fetch(`${origin}/links/logout`, {
    method: "POST",
    headers: { cookie },
    redirect: "manual",
  });
  assert.equal(logout.status, 303);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
});

test("returns 503 for /links when ADMIN_PASSWORD is not configured", async (t) => {
  const { origin } = await startServer(t, { adminPassword: "" });

  const response = await fetch(`${origin}/links`);
  assert.equal(response.status, 503);
});

test("redirects to the original URL and counts clicks", async (t) => {
  const { db, origin } = await startServer(t);
  const code = createdCode(await shorten(origin, "https://example.com/click"), origin);

  const first = await fetch(`${origin}/${code}`, { redirect: "manual" });
  assert.equal(first.status, 302);
  assert.equal(first.headers.get("location"), "https://example.com/click");

  await fetch(`${origin}/${code}`, { redirect: "manual" });
  await fetch(`${origin}/${code}`, { redirect: "manual" });

  const row = db.prepare("SELECT clicks FROM links WHERE code = ?").get(code);
  assert.equal(row.clicks, 3);
});

test("rejects invalid URLs", async (t) => {
  const { origin } = await startServer(t);

  for (const value of ["", "not a url", "javascript:alert(1)", "ftp://example.com/file"]) {
    const response = await shorten(origin, value);
    assert.equal(response.status, 400, `expected 400 for ${JSON.stringify(value)}`);

    const html = await response.text();
    assert.ok(html.includes('role="alert"'));
  }
});

test("returns the existing code for a duplicate URL", async (t) => {
  const { origin } = await startServer(t);

  const first = createdCode(await shorten(origin, "https://example.com/dup"), origin);
  const second = createdCode(await shorten(origin, "https://example.com/dup"), origin);

  assert.equal(first, second);
});

test("requires authentication to delete a link", async (t) => {
  const { origin } = await startServer(t);
  const code = createdCode(await shorten(origin, "https://example.com/delete-me"), origin);

  const unauth = await fetch(`${origin}/${code}/delete`, {
    method: "POST",
    redirect: "manual",
  });
  assert.equal(unauth.status, 401);

  const stillThere = await fetch(`${origin}/${code}`, { redirect: "manual" });
  assert.equal(stillThere.status, 302);

  const { cookie } = await login(origin);
  const response = await fetch(`${origin}/${code}/delete`, {
    method: "POST",
    headers: { cookie },
    redirect: "manual",
  });
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "/links");

  const gone = await fetch(`${origin}/${code}`, { redirect: "manual" });
  assert.equal(gone.status, 404);
});

test("uses https from X-Forwarded-Proto behind a reverse proxy", async (t) => {
  const { origin } = await startServer(t);
  const code = createdCode(await shorten(origin, "https://example.com/proxied"), origin);

  const html = await (
    await fetch(`${origin}/?created=${encodeURIComponent(code)}`, {
      headers: {
        "X-Forwarded-Proto": "https",
      },
    })
  ).text();

  const expectedOrigin = origin.replace("http://", "https://");
  assert.ok(html.includes(`${expectedOrigin}/${code}`));
});

test("returns 404 for an unknown code", async (t) => {
  const { origin } = await startServer(t);

  const response = await fetch(`${origin}/doesnotexist`, { redirect: "manual" });
  assert.equal(response.status, 404);
});
