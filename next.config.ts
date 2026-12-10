import path from 'node:path';
import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

/**
 * Content-Security-Policy of the application.
 *
 *  - script-src needs 'unsafe-inline': Next.js emits small inline bootstrap scripts and the theme initialiser runs inline before the
 *    first paint (so there is no flash of the wrong theme). Pages are generated statically, so a per-request nonce is not available.
 *  - connect-src allows any https: origin plus local http addresses on purpose: the REST API tester sends requests from the visitor's
 *    browser to an address the visitor types in. Nothing the visitor types into a tool is sent to this site.
 *  - style-src 'unsafe-inline' is required for the style attributes React renders (colour pickers, sliders, previews).
 *  - 'unsafe-eval' is added in development only (React's dev tooling needs it); production never allows eval on app pages.
 *  - `upgrade-insecure-requests` is deliberately NOT used: it would rewrite the REST API tester's requests to http://localhost to https
 *    (which fails) and break `next start` over plain http. The site is only served over https in production; the HSTS header below
 *    makes browsers keep using https.
 *  - Code previews run in /sandbox/runner.html inside <iframe sandbox="allow-scripts"> and get their own, more permissive policy below.
 */
const appCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "media-src 'self' blob: data:"
].join('; ');

/**
 * Policy for the sandbox document only. It must be the ONLY Content-Security-Policy on /sandbox/* (two policies would intersect and
 * break previews). The page is only ever embedded by this site (frame-ancestors 'self'), inside a sandboxed iframe without
 * allow-same-origin, so previewed code cannot read this site's storage or cookies.
 */
const sandboxCsp = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https: blob:",
  "style-src 'unsafe-inline' https:",
  "img-src data: blob: https:",
  "font-src data: https:",
  "media-src data: blob: https:",
  "connect-src https:",
  "worker-src blob:",
  "frame-src https: data: blob:",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-ancestors 'self'"
].join('; ');

// Note: the obsolete `interest-cohort` feature is intentionally not listed — browsers now log a warning for unknown features.
const appHeaders = [
  { key: 'Content-Security-Policy', value: appCsp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }
];

const sandboxHeaders = [
  { key: 'Content-Security-Policy', value: sandboxCsp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Cache-Control', value: 'public, max-age=300' }
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  turbopack: { root: path.resolve(process.cwd()) },
  async headers() {
    return [
      // Every route except /sandbox/* (the negative look-ahead keeps the two policies from ever applying to the same URL).
      { source: '/((?!sandbox/).*)', headers: appHeaders },
      { source: '/sandbox/:path*', headers: sandboxHeaders },
      { source: '/fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }
    ];
  }
};

export default nextConfig;
