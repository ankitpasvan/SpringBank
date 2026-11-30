/** @type {import('next').NextConfig} */
const nextConfig = {
    async rewrites() {
        // Production: NEXT_PUBLIC_API_BASE_URL points at the deployed backend,
        // and api.js calls it directly — no rewrite is needed (or wanted).
        // Local dev: no env var set, so /api is proxied to the local backend.
        if (process.env.NEXT_PUBLIC_API_BASE_URL) return []
        return [
            {
                source: '/api/:path*',
                destination: 'http://localhost:8080/api/:path*',
            },
        ]
    },
}

module.exports = nextConfig