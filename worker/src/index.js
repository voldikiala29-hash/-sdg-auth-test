// Relais Firebase Auth : sert /__/* depuis le domaine du Worker et le relaie
// vers le projet Firebase. Aucune donnée n'est stockée, aucun secret n'est utilisé.
const FIREBASE_HOST = "salledegarde-89dae.firebaseapp.com";
// Domaine public utilisé par le site : c'est la valeur renvoyée comme authDomain dans init.json.
const AUTH_DOMAIN = "salledegarde.online";
const RELAY_PREFIX = "/__/";
const INIT_CONFIG_PATH = "/__/firebase/init.json";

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

    if (url.pathname === INIT_CONFIG_PATH) {
      return initConfigResponse(upstream);
    }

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

// Remplace uniquement authDomain ; les autres valeurs de la configuration Firebase restent exactes.
// Si la réponse amont n'est pas un JSON valide, le relais échoue explicitement au lieu de renvoyer une configuration fausse.
async function initConfigResponse(upstream) {
  if (!upstream.ok) {
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: upstream.headers,
    });
  }

  let config;
  try {
    config = JSON.parse(await upstream.text());
  } catch {
    return new Response("Configuration Firebase init.json invalide", { status: 502 });
  }

  config.authDomain = AUTH_DOMAIN;

  const headers = new Headers(upstream.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.set("content-type", "application/json; charset=utf-8");

  return new Response(JSON.stringify(config, null, 2), {
    status: upstream.status,
    headers,
  });
}
