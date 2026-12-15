import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker, { FIREBASE_HOST } from "../src/index.js";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

function mockUpstream(respond) {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    calls.push({ url: String(input), init });
    return respond(String(input), init);
  };
  return calls;
}

const PUBLIC = "https://salledegarde.online";

test("relaie /__/auth/handler avec la query string vers Firebase", async () => {
  const calls = mockUpstream(() => new Response("ok", { status: 200 }));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/handler?apiKey=abc&authType=signInViaPopup`));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `https://${FIREBASE_HOST}/__/auth/handler?apiKey=abc&authType=signInViaPopup`);
  assert.equal(calls[0].init.redirect, "manual");
});

test("relaie /__/auth/iframe et /__/firebase/init.json", async () => {
  const calls = mockUpstream(() => new Response("{}", { status: 200 }));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/iframe`));
  await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  assert.equal(calls[0].url, `https://${FIREBASE_HOST}/__/auth/iframe`);
  assert.equal(calls[1].url, `https://${FIREBASE_HOST}/__/firebase/init.json`);
});

test("transmet le statut, le corps et le content-type de Firebase", async () => {
  mockUpstream(() => new Response("<html>auth</html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(await res.text(), "<html>auth</html>");
});

test("réécrit la redirection Firebase vers le domaine courant", async () => {
  mockUpstream(() => new Response(null, { status: 302, headers: { location: `https://${FIREBASE_HOST}/__/auth/handler/` } }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`));
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), `${PUBLIC}/__/auth/handler/`);
});

test("laisse intacte une redirection qui ne pointe pas vers Firebase", async () => {
  mockUpstream(() => new Response(null, { status: 302, headers: { location: "https://accounts.google.com/o/oauth2/auth" } }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`));
  assert.equal(res.headers.get("location"), "https://accounts.google.com/o/oauth2/auth");
});

test("réécrit vers workers.dev quand le Worker est testé sur son propre domaine", async () => {
  mockUpstream(() => new Response(null, { status: 301, headers: { location: `https://${FIREBASE_HOST}/__/auth/handler/` } }));
  const res = await worker.fetch(new Request("https://sdg-firebase-auth.exemple.workers.dev/__/auth/handler"));
  assert.equal(res.headers.get("location"), "https://sdg-firebase-auth.exemple.workers.dev/__/auth/handler/");
});

test("transmet le corps d'une requête POST", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`, { method: "POST", body: "a=1&b=2" }));
  assert.equal(calls[0].init.method, "POST");
  assert.equal(await new Response(calls[0].init.body).text(), "a=1&b=2");
});

test("n'envoie pas de corps pour une requête GET", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/iframe`));
  assert.equal(calls[0].init.body, undefined);
});

test("ne transmet pas l'en-tête host d'origine", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`, { headers: { host: "salledegarde.online", "x-test": "1" } }));
  assert.equal(calls[0].init.headers.get("host"), null);
  assert.equal(calls[0].init.headers.get("x-test"), "1");
});

test("renvoie 404 sans appeler Firebase pour un chemin hors /__/", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  const res = await worker.fetch(new Request(`${PUBLIC}/index.html`));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
});

test("renvoie 404 pour un chemin qui ressemble à /__/ sans l'être", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  const res = await worker.fetch(new Request(`${PUBLIC}/__auth/handler`));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
});
