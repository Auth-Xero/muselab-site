/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // `next dev` (Next.js 16) otherwise writes an AGENTS.md into the repository root whenever
  // it runs under an AI coding agent. It is not part of this site; with this set, next dev
  // also removes a generated copy that contains nothing but its own block.
  agentRules: false,
  async redirects() {
    return [
      { source: "/admin", destination: "/admin/stats", permanent: false },
      // The plugin upload page was replaced by the read-only release status page:
      // plugins are deployed from git by Jenkins now.
      { source: "/admin/plugin", destination: "/admin/release", permanent: false },
    ];
  },
};

module.exports = nextConfig;
