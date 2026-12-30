/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production serves index.html automatically. Preserve its relative asset paths in Next.
  async redirects() {
    return ['/coming-home', '/coming-home/flight', '/coming-home/mandala'].map(source => ({
      source,
      destination: source + '/index.html',
      permanent: false,
    }))
  },
}

module.exports = nextConfig
