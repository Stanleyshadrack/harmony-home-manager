/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.VERCEL ? '.next' : './dist',
  // Trusted development hosts for phone testing on the local Wi-Fi.
  allowedDevOrigins: ['192.168.100.6', '192.168.106.1'],

  async rewrites() {
    const backendUrl = (process.env.BACKEND_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: '/actuator/health',
        destination: `${backendUrl}/actuator/health`,
      },
    ];
  },
};

export default nextConfig;
