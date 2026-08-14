import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Parent folder (C:\Users\Ayush) also has a package-lock.json;
  // pin Turbopack to this app so it doesn't treat the home dir as root.
  turbopack: {
    root: __dirname,
  },
  // Allow LAN access (phone / other PC) to hit /_next HMR in `next dev`.
  // Without this, opening http://192.168.x.x:3000 blocks webpack-hmr and looks "broken".
  allowedDevOrigins: ["192.168.0.102", "192.168.0.100", "localhost"],
};

export default nextConfig;
