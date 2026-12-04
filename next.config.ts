import type { NextConfig } from "next";

const config: NextConfig = {
  logging: { incomingRequests: { ignore: [/^\/api\/github\/callback(?:[?\s]|$)/] } },
};

export default config;
