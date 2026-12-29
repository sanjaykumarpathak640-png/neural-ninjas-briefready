/** @type {import('next').NextConfig} */
const isStatic = process.env.STATIC_EXPORT === "1";
const nextConfig = { env: { NEXT_PUBLIC_STATIC_EXPORT: isStatic ? "1" : "" }, reactStrictMode: true, poweredByHeader: false, ...(isStatic ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}) };
export default nextConfig;
