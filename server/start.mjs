import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import handler from "../api/trip.mjs";
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
  ".webmanifest": "application/manifest+json",
};
createServer(async (req, res) => {
  try {
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; connect-src 'self' https://api.frankfurter.dev https://api.open-meteo.com https://geocoding-api.open-meteo.com; frame-ancestors 'none'; base-uri 'none'",
    );
    const path = req.url.split("?")[0];
    if (path === "/api/trip") {
      let data = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        data += part;
        if (data.length > 100000) throw Error();
      }
      req.body = JSON.parse(data);
      return await handler(req, res);
    }
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/(assets\/)?[\w.-]+$/.test(file) || !mime[extname(file)])
      throw Error();
    res.setHeader("Content-Type", mime[extname(file)]);
    res.end(await readFile("dist" + file));
  } catch {
    res.writeHead(404).end();
  }
}).listen(process.env.PORT || 3000, () =>
  console.log(`http://localhost:${process.env.PORT || 3000}`),
);
