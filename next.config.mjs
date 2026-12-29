/** @type {import('next').NextConfig} */
const isStatic = process.env.STATIC_EXPORT === "1";
const nextConfig = { reactStrictMode: true, poweredByHeader: false, ...(isStatic ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}) };
export default nextConfig;
