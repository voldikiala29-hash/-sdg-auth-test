import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

// Constantes attendues (identiques à src/index.js ; elles ne sont pas exportées car un Worker ne doit exporter que son handler).
const FIREBASE_HOST = "salledegarde-89dae.firebaseapp.com";
const AUTH_DOMAIN = "salledegarde.online";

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
// Réponse init.json telle que Firebase la renvoie (authDomain = domaine Firebase).
const FIREBASE_INIT = {
  apiKey: "AIzaSyB1xKlA3C5nL1Fs_1bOs12qA1_Wz3_lWXw",
  authDomain: `${FIREBASE_HOST}`,
  projectId: "salledegarde-89dae",
  storageBucket: "salledegarde-89dae.firebasestorage.app",
  messagingSenderId: "565366383143",
  appId: "1:565366383143:web:fb205e7996e202c72b2402",
  measurementId: "G-D3C3XQ66E4",
};
const initResponder = () => new Response(JSON.stringify(FIREBASE_INIT), {
  status: 200,
  headers: { "content-type": "application/json; charset=utf-8", "content-length": "999" },
});

// ---------- Relais général ----------

test("relaie /__/auth/handler avec la query string vers Firebase", async () => {
  const calls = mockUpstream(() => new Response("ok", { status: 200 }));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/handler?apiKey=abc&authType=signInViaPopup`));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `https://${FIREBASE_HOST}/__/auth/handler?apiKey=abc&authType=signInViaPopup`);
  assert.equal(calls[0].init.redirect, "manual");
});

test("relaie /__/auth/iframe", async () => {
  const calls = mockUpstream(() => new Response("iframe", { status: 200 }));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/iframe`));
  assert.equal(calls[0].url, `https://${FIREBASE_HOST}/__/auth/iframe`);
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
  const res = await worker.fetch(new Request("https://sdg-auth-test.exemple.workers.dev/__/auth/handler"));
  assert.equal(res.headers.get("location"), "https://sdg-auth-test.exemple.workers.dev/__/auth/handler/");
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

test("ne transmet pas l'en-tête host d'origine mais transmet les autres en-têtes", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`, { headers: { host: "salledegarde.online", "x-test": "1" } }));
  assert.equal(calls[0].init.headers.get("host"), null);
  assert.equal(calls[0].init.headers.get("x-test"), "1");
});

test("transmet le cookie de la requête vers Firebase", async () => {
  const calls = mockUpstream(() => new Response("ok"));
  await worker.fetch(new Request(`${PUBLIC}/__/auth/iframe`, { headers: { cookie: "sid=abc; theme=dark" } }));
  assert.equal(calls[0].init.headers.get("cookie"), "sid=abc; theme=dark");
});

test("conserve tous les Set-Cookie renvoyés par Firebase", async () => {
  mockUpstream(() => {
    const h = new Headers();
    h.append("set-cookie", "a=1; Path=/; Secure");
    h.append("set-cookie", "b=2; Path=/; Secure");
    return new Response("ok", { headers: h });
  });
  const res = await worker.fetch(new Request(`${PUBLIC}/__/auth/iframe`));
  assert.deepEqual(res.headers.getSetCookie(), ["a=1; Path=/; Secure", "b=2; Path=/; Secure"]);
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

// ---------- init.json : authDomain doit être salledegarde.online ----------

test("init.json renvoie authDomain = salledegarde.online", async () => {
  mockUpstream(initResponder);
  const res = await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.authDomain, "salledegarde.online");
});

test("init.json conserve exactement les autres valeurs Firebase", async () => {
  mockUpstream(initResponder);
  const res = await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  const body = await res.json();
  const { authDomain: _a, ...rest } = body;
  const { authDomain: _b, ...expectedRest } = FIREBASE_INIT;
  assert.deepEqual(rest, expectedRest);
});

test("init.json est servi en JSON sans content-length périmé", async () => {
  mockUpstream(initResponder);
  const res = await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  assert.equal(res.headers.get("content-type"), "application/json; charset=utf-8");
  assert.equal(res.headers.get("content-length"), null);
});

test("init.json transmet une erreur amont sans la réécrire", async () => {
  mockUpstream(() => new Response("introuvable", { status: 404 }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  assert.equal(res.status, 404);
  assert.equal(await res.text(), "introuvable");
});

test("init.json renvoie 502 si la réponse amont n'est pas du JSON", async () => {
  mockUpstream(() => new Response("<html>pas du json</html>", { status: 200 }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/firebase/init.json`));
  assert.equal(res.status, 502);
});

test("FIREBASE_ORIGIN (tests locaux) remplace l'origine amont et la réécriture des redirections", async () => {
  const calls = mockUpstream(() => new Response(null, { status: 302, headers: { location: "http://127.0.0.1:9999/__/auth/handler/" } }));
  const res = await worker.fetch(new Request(`${PUBLIC}/__/auth/handler`), { FIREBASE_ORIGIN: "http://127.0.0.1:9999" });
  assert.equal(calls[0].url, "http://127.0.0.1:9999/__/auth/handler");
  assert.equal(res.headers.get("location"), `${PUBLIC}/__/auth/handler/`);
});
