/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  async redirects() {
    return [{ source: '/demo-premium', destination: '/portal-crecimiento', permanent: true }];
  },
  // /proxy-api lo atiende src/app/proxy-api/[[...path]]/route.ts en cada request.
  // Un rewrite externo se congela en el build y no ve CLEEXS_API_PROXY_TARGET de runtime.
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }],
      },
      {
        source: '/api/admin-ui/:path*',
        headers: [{ key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' }],
      },
    ];
  },
};

module.exports = nextConfig;
