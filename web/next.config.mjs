/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  images: { remotePatterns: [{ protocol: "https", hostname: "metadata.coinbase.com" }] },
  webpack: (webpackConfig) => {
    // Optional dependencies of wallet SDKs that are never used in a browser build.
    webpackConfig.externals.push("pino-pretty", "lokijs", "encoding");
    webpackConfig.resolve.fallback = { ...webpackConfig.resolve.fallback, "@react-native-async-storage/async-storage": false };
    return webpackConfig;
  },
};

export default config;
