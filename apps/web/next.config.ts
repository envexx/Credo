import type { NextConfig } from "next";

const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  env: { NEXT_PUBLIC_SOURCE_USDC_ADDRESS: process.env.SOURCE_USDC_ADDRESS ?? "" },
  poweredByHeader: false,
  transpilePackages: ["@proofpay/ui"],
};

export default config;
