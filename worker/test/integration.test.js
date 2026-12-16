// Test d'intégration : exécute src/index.js dans le runtime workerd réel (Miniflare),
// contre un faux serveur Firebase local. Ne contacte ni Firebase ni Cloudflare.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { Miniflare } from "miniflare";

const PUBLIC = "https://salledegarde.online";
const FAKE_FIREBASE_INIT = {
  apiKey: "K",
  authDomain: "salledegarde-89dae.firebaseapp.com",
  projectId: "salledegarde-89dae",
};

let fake, fakePort, mf;
const received = [];

before(async () => {
  fake = http.createServer((req, res) => {
    let body = "";
    req.on("data", c => { body += c; });
    req.on("end", () => {
      received.push({ method: req.method, url: req.url, cookie: req.headers.cookie, host: req.headers.host, body });
      if (req.url.startsWith("/__/firebase/init.json")) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(FAKE_FIREBASE_INIT));
      } else if (req.url.startsWith("/__/auth/handler")) {
        res.writeHead(302, { location: `http://127.0.0.1:${fakePort}/__/auth/handler/` });
        res.end();
      } else if (req.url.startsWith("/__/auth/iframe")) {
        res.writeHead(200, { "content-type": "text/html", "set-cookie": ["a=1; Path=/; Secure", "b=2; Path=/; Secure"] });
        res.end("iframe:" + req.method + ":" + body);
      } else {
        res.writeHead(404);
        res.end("inconnu");
      }
    });
  });
  await new Promise(r => fake.listen(0, "127.0.0.1", r));
  fakePort = fake.address().port;

  mf = new Miniflare({
    modules: true,
    scriptPath: new URL("../src/index.js", import.meta.url).pathname,
    compatibilityDate: "2026-08-06",
    bindings: { FIREBASE_ORIGIN: `http://127.0.0.1:${fakePort}` },
  });
});

after(async () => {
  if (mf) await mf.dispose();
  if (fake) fake.close();
});

test("runtime : init.json est servi par le Worker avec authDomain = salledegarde.online", async () => {
  const before = received.length;
  const res = await mf.dispatchFetch(`${PUBLIC}/__/firebase/init.json`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    apiKey: "AIzaSyB1xKlA3C5nL1Fs_1bOs12qA1_Wz3_lWXw",
    authDomain: "salledegarde.online",
    projectId: "salledegarde-89dae",
    storageBucket: "salledegarde-89dae.firebasestorage.app",
    messagingSenderId: "565366383143",
    appId: "1:565366383143:web:fb205e7996e202c72b2402",
    measurementId: "G-D3C3XQ66E4",
  });
  assert.equal(received.length, before, "aucune requête init.json ne doit partir vers Firebase");
});

test("runtime : /__/auth/handler est relayé avec la query string et la redirection réécrite", async () => {
  const before = received.length;
  const res = await mf.dispatchFetch(`${PUBLIC}/__/auth/handler?authType=signInViaPopup`, { redirect: "manual" });
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), `${PUBLIC}/__/auth/handler/`);
  const seen = received.slice(before).find(r => r.url.startsWith("/__/auth/handler"));
  assert.equal(seen.url, "/__/auth/handler?authType=signInViaPopup");
});

test("runtime : /__/auth/iframe relaie méthode, corps, cookie et Set-Cookie multiples", async () => {
  const res = await mf.dispatchFetch(`${PUBLIC}/__/auth/iframe`, {
    method: "POST",
    headers: { cookie: "sid=xyz" },
    body: "x=1",
  });
  assert.equal(res.status, 200);
  assert.equal(await res.text(), "iframe:POST:x=1");
  assert.deepEqual(res.headers.getSetCookie(), ["a=1; Path=/; Secure", "b=2; Path=/; Secure"]);
  const seen = received.filter(r => r.url === "/__/auth/iframe").at(-1);
  assert.equal(seen.cookie, "sid=xyz");
  assert.equal(seen.body, "x=1");
  assert.equal(seen.host, `127.0.0.1:${fakePort}`);
});

test("runtime : un chemin hors /__/ renvoie 404 sans appeler Firebase", async () => {
  const before = received.length;
  const res = await mf.dispatchFetch(`${PUBLIC}/index.html`);
  assert.equal(res.status, 404);
  assert.equal(received.length, before);
});
