// Denne uken – Cloudflare Worker
//
// Serverer siden fra ./public og et lite API over KV:
//   GET    /api/uker          -> publiserte uker (nyeste først). Med token og ?alle=1: også kommende.
//   GET    /api/uke/:id       -> menyen for én publisert uke, f.eks. /api/uke/2026-W50
//   POST   /api/meny          -> lagre en meny som «kommende» (token). ?publiser=1 publiserer med en gang.
//   POST   /api/publiser      -> publiser alle kommende menyer nå (token)
//   DELETE /api/uke/:id       -> slett en uke (token)
//
// Fredag ettermiddag (cron i wrangler.jsonc) publiseres alle kommende menyer, så siden bytter til neste uke.
//
// KV-nøkler:  "index" = [{ uke, fra, til, antall, oppdatert, publisert }],  "uke:<id>" = hele menyen.

const UKE_RE = /^\d{4}-W\d{2}$/;
const DATO_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAKS_BYTES = 100_000;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// ISO-8601 ukenummer, f.eks. "2026-W50"
export function isoUke(dato) {
  const d = new Date(dato + "T12:00:00Z");
  const torsdag = new Date(d);
  torsdag.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
  const aar = torsdag.getUTCFullYear();
  const jan4 = new Date(Date.UTC(aar, 0, 4));
  const forsteTorsdag = new Date(jan4);
  forsteTorsdag.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + 3);
  const uke = 1 + Math.round((torsdag - forsteTorsdag) / (7 * 864e5));
  return `${aar}-W${String(uke).padStart(2, "0")}`;
}

async function autorisert(request, env) {
  const gitt = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const forventet = env.MENY_TOKEN || "";
  if (!gitt || !forventet) return false;
  const a = new TextEncoder().encode(gitt);
  const b = new TextEncoder().encode(forventet);
  if (a.byteLength !== b.byteLength) return false;
  return crypto.subtle.timingSafeEqual(a, b);
}

const tekst = (v, maks = 200) => (typeof v === "string" ? v.trim().slice(0, maks) : undefined);
const https = v => (typeof v === "string" && v.startsWith("https://") ? v.slice(0, 1000) : undefined);
const tall = v => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : undefined);

// Godta bare feltene siden bruker, og rens dem.
export function rensMeny(body) {
  if (!body || !Array.isArray(body.middager) || body.middager.length === 0 || body.middager.length > 14) {
    throw new Error("Forventet 'middager' som en liste med 1–14 retter.");
  }
  const middager = body.middager.map((m, i) => {
    const tittel = tekst(m?.tittel);
    if (!tittel) throw new Error(`Middag ${i + 1} mangler 'tittel'.`);
    if (!DATO_RE.test(m?.dato || "")) throw new Error(`Middag ${i + 1} mangler gyldig 'dato' (YYYY-MM-DD).`);
    return {
      dato: m.dato,
      tittel,
      bilde: https(m.bilde),
      oppskrift_url: https(m.oppskrift_url),
      oda_id: tall(m.oda_id),
      tid_min: tall(m.tid_min),
      vanskelighet: tekst(m.vanskelighet, 40),
      kilde: tekst(m.kilde, 80),
      ingredienser: Array.isArray(m.ingredienser) ? m.ingredienser.map(x => tekst(x)).filter(Boolean).slice(0, 40) : [],
    };
  }).sort((a, b) => a.dato.localeCompare(b.dato));

  const fra = middager[0].dato;
  const til = middager[middager.length - 1].dato;
  const uke = UKE_RE.test(body.uke || "") ? body.uke : isoUke(fra);
  const oppdatert = !isNaN(Date.parse(body.oppdatert)) ? body.oppdatert : new Date().toISOString();
  return { uke, fra, til, oppdatert, middager };
}

async function lesIndex(env) {
  return (await env.MENY.get("index", "json")) || [];
}

async function lagre(env, meny, publiserNa) {
  await env.MENY.put("uke:" + meny.uke, JSON.stringify(meny));
  const gammel = (await lesIndex(env)).find(u => u.uke === meny.uke);
  // En uke som allerede er publisert, forblir publisert når den sendes på nytt.
  const publisert = publiserNa ? new Date().toISOString() : (gammel?.publisert || null);
  const index = (await lesIndex(env)).filter(u => u.uke !== meny.uke);
  index.push({ uke: meny.uke, fra: meny.fra, til: meny.til, antall: meny.middager.length, oppdatert: meny.oppdatert, publisert });
  index.sort((a, b) => b.fra.localeCompare(a.fra));
  await env.MENY.put("index", JSON.stringify(index));
  return publisert;
}

export async function publiserKommende(env) {
  const index = await lesIndex(env);
  const na = new Date().toISOString();
  const nye = index.filter(u => !u.publisert).map(u => u.uke);
  if (nye.length) await env.MENY.put("index", JSON.stringify(index.map(u => (u.publisert ? u : { ...u, publisert: na }))));
  return nye;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname.replace(/\/+$/, "");

    if (!p.startsWith("/api/")) return env.ASSETS.fetch(request);

    try {
      if (p === "/api/uker" && request.method === "GET") {
        const index = await lesIndex(env);
        const alle = url.searchParams.get("alle") === "1" && (await autorisert(request, env));
        return json({ menyer: alle ? index : index.filter(u => u.publisert) });
      }

      const m = p.match(/^\/api\/uke\/(\d{4}-W\d{2})$/);
      if (m && request.method === "GET") {
        const synlig = (await lesIndex(env)).some(u => u.uke === m[1] && u.publisert) || (await autorisert(request, env));
        const meny = synlig ? await env.MENY.get("uke:" + m[1], "json") : null;
        return meny ? json(meny) : json({ feil: "Fant ikke uken." }, 404);
      }

      if (p === "/api/publiser" && request.method === "POST") {
        if (!(await autorisert(request, env))) return json({ feil: "Ikke autorisert." }, 401);
        return json({ ok: true, publisert: await publiserKommende(env) });
      }

      if (p === "/api/meny" && (request.method === "POST" || request.method === "PUT")) {
        if (!(await autorisert(request, env))) return json({ feil: "Ikke autorisert." }, 401);
        const raw = await request.text();
        if (raw.length > MAKS_BYTES) return json({ feil: "For stor forespørsel." }, 413);
        let body;
        try { body = JSON.parse(raw); } catch { return json({ feil: "Ugyldig JSON." }, 400); }
        let meny;
        try { meny = rensMeny(body); } catch (e) { return json({ feil: e.message }, 400); }
        const publisert = await lagre(env, meny, url.searchParams.get("publiser") === "1");
        return json({ ok: true, uke: meny.uke, fra: meny.fra, til: meny.til, antall: meny.middager.length,
                      status: publisert ? "publisert" : "kommende (publiseres fredag ettermiddag)" });
      }

      if (m && request.method === "DELETE") {
        if (!(await autorisert(request, env))) return json({ feil: "Ikke autorisert." }, 401);
        await env.MENY.delete("uke:" + m[1]);
        await env.MENY.put("index", JSON.stringify((await lesIndex(env)).filter(u => u.uke !== m[1])));
        return json({ ok: true });
      }

      return json({ feil: "Ukjent API-adresse." }, 404);
    } catch (e) {
      return json({ feil: "Noe gikk galt." }, 500);
    }
  },

  // Cron (wrangler.jsonc): fredag ettermiddag blir neste ukes meny synlig.
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(publiserKommende(env));
  },
};
