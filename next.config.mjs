/** @type {import('next').NextConfig} */
const nextConfig = {
  // Localhost-only personal app. The parser sidecar URL is read from env.
  env: {
    PARSER_URL: process.env.PARSER_URL || "http://127.0.0.1:8000",
  },
};

export default nextConfig;
