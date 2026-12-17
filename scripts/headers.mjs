import { createHash } from "node:crypto";

// Cloudflare Pages reads `_headers` from the published directory. The build writes it, so the
// inline-script hashes are always computed from the HTML that is actually published.
const inlineScript = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g;
const dataTypes = /\stype="(?!module")[^"]*"/;

export function inlineScriptHashes(html) {
  const hashes = [];
  for (const [, attributes, source] of html.matchAll(inlineScript)) {
    // JSON-LD and other non-executable data blocks are not governed by script-src.
    if (dataTypes.test(attributes)) continue;
    hashes.push("'sha256-" + createHash("sha256").update(source).digest("base64") + "'");
  }
  return hashes;
}

export function contentSecurityPolicy(pages) {
  const scriptHashes = [...new Set(Object.values(pages).flatMap(inlineScriptHashes))].sort();
  return [
    "default-src 'self'",
    ["script-src 'self'", ...scriptHashes].join(" "),
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

// The content policy is report-only until it has been exercised on an approved preview.
// Rename the header to Content-Security-Policy to enforce it. See SECURITY-HEADERS.md.
export function headersFile(pages) {
  return (
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  X-Frame-Options: DENY",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      "  Content-Security-Policy-Report-Only: " + contentSecurityPolicy(pages),
    ].join("\n") + "\n"
  );
}
