/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ikut di-inline ke bundle browser saat build; ubah tanggal = build ulang
  env: {
    FREEZE_DATE: process.env.FREEZE_DATE ?? '',
    HARD_FREEZE_DATE: process.env.HARD_FREEZE_DATE ?? '',
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  // Suppress Suspense boundary warning for pages using useSearchParams
  experimental: {
    // Next 15 defaults: partial pre-rendering is now stable
  },
}

export default nextConfig