/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const rawBackend =
      process.env.BACKEND_API_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5000');
    const backendUrl = rawBackend.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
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

