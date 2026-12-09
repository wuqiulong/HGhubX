#!/usr/bin/env node
/**
 * Zero-dependency target site reconnaissance tool for HGhubX source plugin authors & AI agents.
 * Usage: node scripts/probe-site.mjs <https://target-site.com>
 *
 * Fetches homepage HTML + key JS bundles in parallel and prints a compact, structured
 * recon summary (status, CF check, API base URLs, API paths, crypto/AES clues, sample links)
 * so an AI or developer can move from URL to working source in minutes instead of 20+ turns.
 */

const targetRaw = process.argv[2];
if (!targetRaw || !/^https?:\/\//i.test(targetRaw)) {
  console.error("Usage: node scripts/probe-site.mjs <https://example.com>");
  process.exit(1);
}

const UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

async function fetchText(url, referer, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const headers = { "User-Agent": UA, Accept: "*/*" };
    if (referer) headers.Referer = referer;
    const res = await fetch(url, { headers, redirect: "follow", signal: ctrl.signal });
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    return { ok: res.ok, status: res.status, finalUrl: res.url, contentType: ct, text };
  } catch (err) {
    return { ok: false, status: 0, finalUrl: url, contentType: "", text: "", error: err?.message || String(err) };
  } finally {
    clearTimeout(timer);
  }
}

function uniq(arr, limit = 30) {
  return [...new Set(arr.filter(Boolean))].slice(0, limit);
}

function resolveUrl(base, rel) {
  try {
    return new URL(rel, base).href;
  } catch {
    return "";
  }
}

async function main() {
  const start = Date.now();
  const home = await fetchText(targetRaw, undefined, 15000);
  const baseUrl = home.finalUrl || targetRaw;
  const origin = (() => { try { return new URL(baseUrl).origin; } catch { return targetRaw; } })();

  console.log(`=== PROBE REPORT: ${targetRaw} ===`);
  console.log(`status: ${home.status} | finalUrl: ${baseUrl} | contentType: ${home.contentType} | bytes: ${home.text.length}`);
  if (home.error) {
    console.log(`error: ${home.error}`);
    process.exit(1);
  }

  const cfChallenge = /cf-browser-verification|Just a moment|challenge-platform|turnstile/i.test(home.text);
  const titleMatch = home.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  console.log(`title: ${titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "(none)"} | cloudflareChallenge: ${cfChallenge}`);

  // Extract inline JSON state clues
  const inlineStates = uniq(
    [...home.text.matchAll(/window\.(__[A-Z0-9_]+__|INITIAL_STATE|NUXT|NEXT_DATA)\s*=/g)].map((m) => m[1]),
    10,
  );
  if (inlineStates.length) console.log(`inlineStateVars: ${inlineStates.join(", ")}`);

  // Extract script URLs (prefer same-origin or non-analytics scripts)
  const scriptSrcs = uniq(
    [...home.text.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)]
      .map((m) => resolveUrl(baseUrl, m[1]))
      .filter((u) => u && !/google-analytics|googletagmanager|hm\.baidu|cnzz|cloudflareinsights|clarity\.ms/i.test(u)),
    12,
  );
  console.log(`scriptsFound (${scriptSrcs.length}):`);
  for (const s of scriptSrcs) console.log(`  - ${s}`);

  // Extract sample links (categories / details)
  const hrefs = uniq(
    [...home.text.matchAll(/<a[^>]+href=["']([^"'#][^"']*)["']/gi)]
      .map((m) => m[1])
      .filter((h) => !/^javascript:|^mailto:/i.test(h)),
    25,
  );
  console.log(`sampleLinks (${hrefs.length}): ${hrefs.slice(0, 15).join(" | ")}`);

  // Fetch up to 8 JS bundles in parallel to find API bases, endpoints, crypto/AES clues
  const jsResults = await Promise.all(scriptSrcs.slice(0, 8).map((u) => fetchText(u, `${origin}/`, 10000)));
  const jsCode = jsResults.map((r) => r.text).join("\n");
  const allCode = jsCode + "\n" + home.text;

  const apiHosts = uniq(
    [...allCode.matchAll(/https?:\/\/[a-zA-Z0-9.-]+(?:\.[a-zA-Z]{2,})(?::\d+)?(?:\/api\b)?/g)]
      .map((m) => m[0])
      .filter((u) => !/w3\.org|schema\.org|github\.com|googleapis|gstatic|jquery|bootstrap|jsdelivr|unpkg|cdnjs|cloudflare\.com|requirejs\.org|analytics\.|yandex\.|googletagmanager/i.test(u)),
    20,
  );
  console.log(`candidateHosts (${apiHosts.length}):`);
  for (const h of apiHosts) console.log(`  - ${h}`);

  const jsApiPaths = uniq(
    [...jsCode.matchAll(/["'`](\/(?:api|v1|v2|ajax|vod|video|videos|search|play|detail|category|categories|comments|episodes)[a-zA-Z0-9_./:?=&$-]*)["'`]/g)]
      .map((m) => m[1]),
    30,
  );
  console.log(`jsApiPaths (${jsApiPaths.length}):`);
  for (const p of jsApiPaths) console.log(`  - ${p}`);

  // Detect worker / crypto / AES / m3u8 / decrypt clues in JS first
  const cryptoClues = uniq(
    [...jsCode.matchAll(/.{0,50}(?:crypto-worker|AES-CBC|AES-128|createDecipheriv|CryptoJS|decrypt|hls\.js|\.m3u8|apiBase|API_BASE).{0,70}/gi)]
      .map((m) => m[0].replace(/\s+/g, " ").trim()),
    12,
  );
  if (cryptoClues.length) {
    console.log(`jsCryptoOrMediaClues (${cryptoClues.length}):`);
    for (const c of cryptoClues) console.log(`  * ${c.slice(0, 160)}`);
  }

  console.log(`done in ${Date.now() - start}ms`);
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
