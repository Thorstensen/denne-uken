// Enkel test av Worker-logikken uten wrangler: node test/worker.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { isoUke } from "../src/worker.js";

if (!crypto.subtle.timingSafeEqual) {
  crypto.subtle.timingSafeEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
}

const lager = new Map();
const env = {
  MENY_TOKEN: "hemmelig",
  MENY: {
    get: async (k, t) => (lager.has(k) ? (t === "json" ? JSON.parse(lager.get(k)) : lager.get(k)) : null),
    put: async (k, v) => void lager.set(k, v),
    delete: async k => void lager.delete(k),
  },
  ASSETS: { fetch: async () => new Response("side") },
};
const kall = (path, init = {}) => worker.fetch(new Request("https://x.dev" + path, init), env);
const post = (body, token = "hemmelig", q = "") =>
  kall("/api/meny" + q, { method: "POST", headers: { authorization: "Bearer " + token }, body: JSON.stringify(body) });

// ISO-uker, inkludert årsskifter
assert.equal(isoUke("2026-12-10"), "2026-W50");
assert.equal(isoUke("2026-12-31"), "2026-W53");
assert.equal(isoUke("2027-01-03"), "2026-W53");
assert.equal(isoUke("2027-01-04"), "2027-W01");
assert.equal(isoUke("2025-12-29"), "2026-W01");

// Tomt til å begynne med
assert.deepEqual(await (await kall("/api/uker")).json(), { menyer: [] });

// Avvis uten / med feil token
assert.equal((await post({ middager: [] }, "")).status, 401);
assert.equal((await post({ middager: [] }, "feil")).status, 401);

// Valideringsfeil
assert.equal((await post({ middager: [] })).status, 400);
assert.equal((await post({ middager: [{ tittel: "X" }] })).status, 400);

const auth = { authorization: "Bearer hemmelig" };
const synlige = async () => (await (await kall("/api/uker")).json()).menyer.map(u => u.uke);

// Lagre eksempeluken og publiser med en gang
const eksempel = JSON.parse(readFileSync(new URL("../eksempel/2026-W50.json", import.meta.url)));
let r = await post(eksempel, "hemmelig", "?publiser=1");
assert.equal(r.status, 200);
assert.equal((await r.json()).status, "publisert");
assert.deepEqual(await synlige(), ["2026-W50"]);

// Neste uke sendes onsdag: lagres som kommende og er skjult
r = await post({ middager: [{ dato: "2026-12-14", tittel: "Test", bilde: "javascript:alert(1)", hemmelig: 1 }] });
assert.equal(r.status, 200);
assert.match((await r.json()).status, /^kommende/);
assert.deepEqual(await synlige(), ["2026-W50"]);
assert.equal((await kall("/api/uke/2026-W51")).status, 404);
assert.equal((await kall("/api/uke/2026-W51", { headers: auth })).status, 200);
assert.equal((await (await kall("/api/uker?alle=1", { headers: auth })).json()).menyer.length, 2);

// Ukjente felt og ikke-https-lenker fjernes
const w51 = await (await kall("/api/uke/2026-W51", { headers: auth })).json();
assert.equal(w51.middager[0].bilde, undefined);
assert.equal(w51.middager[0].hemmelig, undefined);

// Fredag-cron publiserer den kommende uken
let ventet;
await worker.scheduled({}, env, { waitUntil: p => (ventet = p) });
assert.deepEqual(await ventet, ["2026-W51"]);
assert.deepEqual(await synlige(), ["2026-W51", "2026-W50"]);   // nyeste først, historikk beholdt

// Publisert uke forblir publisert når den sendes på nytt; ingen duplikater
await post(eksempel);
assert.deepEqual(await synlige(), ["2026-W51", "2026-W50"]);

// Manuell publisering uten noe å gjøre
assert.deepEqual(await (await kall("/api/publiser", { method: "POST", headers: auth })).json(), { ok: true, publisert: [] });
assert.equal((await kall("/api/publiser", { method: "POST" })).status, 401);

// Slett
assert.equal((await kall("/api/uke/2026-W51", { method: "DELETE" })).status, 401);
assert.equal((await kall("/api/uke/2026-W51", { method: "DELETE", headers: auth })).status, 200);
assert.equal((await kall("/api/uke/2026-W51")).status, 404);

// Alt annet går til siden
assert.equal(await (await kall("/")).text(), "side");

console.log("Alle tester ok");
