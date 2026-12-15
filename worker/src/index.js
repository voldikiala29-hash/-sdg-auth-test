// Relais Firebase Auth : sert /__/* depuis le domaine du Worker et le relaie
// vers le projet Firebase. Aucune donnée n'est stockée, aucun secret n'est utilisé.
export const FIREBASE_HOST = "salledegarde-89dae.firebaseapp.com";
const RELAY_PREFIX = "/__/";

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith(RELAY_PREFIX)) {
      return new Response("Not found", { status: 404 });
    }

    const target = `https://${FIREBASE_HOST}${url.pathname}${url.search}`;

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
      responseHeaders.set(
        "location",
        location.replace(`https://${FIREBASE_HOST}`, url.origin)
      );
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  },
};
