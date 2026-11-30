const EXPECTED_PUBLISHABLE_HASH = "f0625ed8ac8b709621e08e0748faadddf72e964abc589abc3e95b357445eb81c";
const ALLOWED_ORIGIN = "https://jtsgrit0.github.io";
const MAX_BODY = 1536;
const BODY_LIMIT = 128;
const encoder = new TextEncoder();

async function allowedKey(key: string | null): Promise<boolean> {
  if (!key || !/^sb_publishable_[A-Za-z0-9_-]{10,160}$/.test(key)) return false;
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(key)));
  const actual = [...bytes].map((n) => n.toString(16).padStart(2, "0")).join("");
  let mismatch = 0;
  for (let i = 0; i < EXPECTED_PUBLISHABLE_HASH.length; ++i) {
    mismatch |= actual.charCodeAt(i) ^ EXPECTED_PUBLISHABLE_HASH.charCodeAt(i);
  }
  return mismatch === 0;
}

async function requestBody(req: Request): Promise<unknown> {
  if (!req.body) throw new Error("empty");
  if (Number(req.headers.get("content-length")) > MAX_BODY) throw new RangeError("length");
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", {fatal: true});
  let total = 0;
  let body = "";
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY) {
      await reader.cancel();
      throw new RangeError("length");
    }
    body += decoder.decode(value, {stream: true});
  }
  return JSON.parse(body + decoder.decode());
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin",
  });
  if (origin === ALLOWED_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    headers.set("Access-Control-Allow-Headers", "apikey, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Max-Age", "600");
  }
  const reply = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {status, headers});
  if (origin && origin !== ALLOWED_ORIGIN) return reply({error: "origin_not_allowed"}, 403);
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers});
  if (req.method !== "POST") {
    headers.set("Allow", "POST, OPTIONS");
    return reply({error: "method_not_allowed"}, 405);
  }
  if (!await allowedKey(req.headers.get("apikey"))) return reply({error: "unauthorized"}, 401);
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get("content-type") || "")) {
    return reply({error: "json_required"}, 415);
  }
  let input: unknown;
  try {
    input = await requestBody(req);
  } catch (e) {
    return reply({error: e instanceof RangeError ? "body_too_large" : "bad_json"}, e instanceof RangeError ? 413 : 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return reply({error: "invalid_query"},400);
  const body = input as Record<string, unknown>;
  if (Object.keys(body).some((k)=>k!=="p_query" && k!=="p_genre" && k!=="p_after")) return reply({error:"invalid_query"},400);
  const query = body.p_query;
  const genre = body.p_genre ?? null;
  const after=body.p_after;
  if (after !== undefined && (query !== "" || genre !== null || typeof after !== "number" || !Number.isSafeInteger(after) || after < 0 || after > 10000000)) {
    return reply({error:"invalid_cursor"},400);
  }
  if (typeof query !== "string" || Array.from(query).length > BODY_LIMIT ||
      query.includes("\u0000") || (genre !== null && genre !== "metal" && genre !== "electronic")) {
    return reply({error:"invalid_query"},400);
  }
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply({error:"unavailable"},503);
  try {
    const rpc=after===undefined?"search_lineup_artists":"browse_lineup_artists";
    const args=after===undefined?{p_query:query,p_genre:genre}:{p_after:after};
    const response = await fetch(new URL("/rest/v1/rpc/"+rpc,url), {
      method:"POST",
      headers:{"Content-Type":"application/json","apikey":serviceKey,"Authorization":"Bearer "+serviceKey},
      body:JSON.stringify(args),
      signal:AbortSignal.timeout(4200),
    });
    if (!response.ok) return reply({error:"unavailable"},503);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || data.length > 20 || !data.every((row) =>
      row && Number.isSafeInteger(row.id) && typeof row.name === "string"
    )) return reply({error:"unavailable"},503);
    return reply(data.map(({id,name,alias,genre,showcase_key})=>({
      id,name,alias:typeof alias==="string"?alias:null,genre:typeof genre==="string"?genre:null,
      showcase_key:typeof showcase_key==="string"?showcase_key:null
    })));
  } catch {
    return reply({error:"unavailable"},503);
  }
});
