/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion']
  },
  async rewrites() {
    const rawBackend =
      process.env.BACKEND_API_URL ||
      (process.env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:5000');
    const backendUrl = rawBackend
      .trim()
      .replace('://0.0.0.0', '://127.0.0.1')
      .replace(/\/+$/, '')
      .replace(/\/api\/v1$/, '');
    if (!backendUrl || backendUrl.includes('REPLACE_WITH_CLOUD_RUN_BACKEND_URL')) {
      return [];
    }
    return [
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
