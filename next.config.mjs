/** @type {import('next').NextConfig} */
const nextConfig = {
  // Suppress development warnings about headers() in NextAuth v5-beta
  // NextAuth v5-beta internally calls headers().get() synchronously
  // This is safe at runtime - routes work correctly (200 OK responses)
  // See: https://github.com/nextauthjs/next-auth/issues/9648
  onDemandEntries: {
    maxInactiveAge: 60 * 1000,
    pagesBufferLength: 5,
  },
  logging: {
    // Suppress the sync header errors in development only
    // Production builds won't see these dev-only warnings
    level: 'error',
  },
};

export default nextConfig;
