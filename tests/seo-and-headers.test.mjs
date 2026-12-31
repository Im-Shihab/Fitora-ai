import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const indexHtml = readFileSync("index.html", "utf8");
const vercelConfig = JSON.parse(readFileSync("vercel.json", "utf8"));
const robotsTxt = readFileSync("public/robots.txt", "utf8");
const sitemapXml = readFileSync("public/sitemap.xml", "utf8");

test("index.html has production Fitora SEO metadata instead of design system title", () => {
  assert.doesNotMatch(indexHtml, /Design System/i);
  assert.match(indexHtml, /<title>Fitora/i);
  assert.match(indexHtml, /name="description"/i);
  assert.match(indexHtml, /rel="canonical"\s+href="https:\/\/fitorawear\.vercel\.app\/fitora"/i);
  assert.match(indexHtml, /property="og:title"/i);
  assert.match(indexHtml, /property="og:image"/i);
  assert.match(indexHtml, /name="twitter:card"/i);
});

test("vercel.json configures baseline security headers without blocking Firebase popups", () => {
  const headerRules = vercelConfig.headers?.[0]?.headers ?? [];
  const map = Object.fromEntries(headerRules.map(h => [h.key, h.value]));
  assert.equal(map["X-Content-Type-Options"], "nosniff");
  assert.equal(map["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(map["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(map["Cross-Origin-Opener-Policy"], "same-origin-allow-popups");
});

test("robots.txt disallows private routes and references sitemap.xml", () => {
  assert.match(robotsTxt, /Disallow:\s*\/fitora\/admin/);
  assert.match(robotsTxt, /Disallow:\s*\/fitora\/account/);
  assert.match(robotsTxt, /Disallow:\s*\/fitora\/checkout/);
  assert.match(robotsTxt, /Sitemap:\s*https:\/\/fitorawear\.vercel\.app\/sitemap\.xml/);
});

test("sitemap.xml contains valid storefront, CMS, category, and product URLs", () => {
  assert.match(sitemapXml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemapXml, /https:\/\/fitorawear\.vercel\.app\/fitora\/shop/);
  assert.match(sitemapXml, /https:\/\/fitorawear\.vercel\.app\/fitora\/pages\/about-us/);
  assert.match(sitemapXml, /https:\/\/fitorawear\.vercel\.app\/fitora\/category\/dresses/);
  assert.match(sitemapXml, /https:\/\/fitorawear\.vercel\.app\/fitora\/product\/taaga-20012600006/);
  assert.doesNotMatch(sitemapXml, /\/fitora\/admin|\/fitora\/account|\/fitora\/checkout/);
});
