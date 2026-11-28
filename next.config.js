/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
