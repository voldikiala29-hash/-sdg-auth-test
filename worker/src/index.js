// Relais Firebase Auth : sert /__/* depuis le domaine du Worker et relaie vers le projet Firebase.
// /__/firebase/init.json est servi directement par le Worker : la route est réservée au Hosting Firebase
// et n'est pas garantie sur firebaseapp.com quand le projet n'a pas de site Hosting par défaut.
// Aucune donnée n'est stockée, aucun secret n'est utilisé (configuration Web publique).
const FIREBASE_HOST = "salledegarde-89dae.firebaseapp.com";
const RELAY_PREFIX = "/__/";
const INIT_CONFIG_PATH = "/__/firebase/init.json";

// Identique à firebaseConfig de index.html (droit-ohada), sauf authDomain : domaine public du site.
const FIREBASE_WEB_CONFIG = {
  apiKey: "AIzaSyB1xKlA3C5nL1Fs_1bOs12qA1_Wz3_lWXw",
  authDomain: "salledegarde.online",
  projectId: "salledegarde-89dae",
  storageBucket: "salledegarde-89dae.firebasestorage.app",
  messagingSenderId: "565366383143",
  appId: "1:565366383143:web:fb205e7996e202c72b2402",
  measurementId: "G-D3C3XQ66E4",
};

// FIREBASE_ORIGIN n'est défini que pour les tests locaux ; en production, la valeur par défaut est utilisée.
function firebaseOrigin(env) {
  return (env && env.FIREBASE_ORIGIN) || `https://${FIREBASE_HOST}`;
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith(RELAY_PREFIX)) {
      return new Response("Not found", { status: 404 });
    }

    if (url.pathname === INIT_CONFIG_PATH) {
      return new Response(JSON.stringify(FIREBASE_WEB_CONFIG, null, 2), {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-cache",
        },
      });
    }

    const upstreamOrigin = firebaseOrigin(env);
    const target = `${upstreamOrigin}${url.pathname}${url.search}`;

    // Toutes les en-têtes sont transmises (dont Cookie), sauf host qui est propre à chaque domaine.
    const headers = new Headers(request.headers);
    headers.delete("host");

    const hasBody = !["GET", "HEAD"].includes(request.method);

    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: "manual",
    });

    // Les redirections vers Firebase restent sur le domaine courant (production ou workers.dev).
    const responseHeaders = new Headers(upstream.headers);
    const location = responseHeaders.get("location");
    if (location) {
      responseHeaders.set("location", location.replace(upstreamOrigin, url.origin));
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  },
};
