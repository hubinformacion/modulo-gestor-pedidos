import type { NextConfig } from "next";
import { getEmbedCsp, getWordPressOrigins } from "./src/integrations/wordpress/config";

const nextConfig: NextConfig = {
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    const wordpressCsp = { key: "Content-Security-Policy", value: getEmbedCsp(getWordPressOrigins()) };
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: getEmbedCsp([]) },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/pedido", headers: [wordpressCsp] },
      {
        source: "/seguimiento/:path*",
        headers: [
          wordpressCsp,
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  outputFileTracingIncludes: { "/*": ["./src/resources/payment-guides/*.pdf", "./public/isotipo.png"] },
};

export default nextConfig;
