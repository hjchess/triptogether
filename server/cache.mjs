import { readdirSync, writeFileSync } from "node:fs";
const files = [
  "/",
  "/manifest.webmanifest",
  "/192.png",
  "/512.png",
  "/icon.svg",
  ...readdirSync("dist/assets").map((x) => "/assets/" + x),
];
writeFileSync(
  "dist/sw.js",
  `
const key='tt-${Date.now()}',files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)))
self.onactivate=e=>e.waitUntil((async()=>{for(let k of await caches.keys())if(k.startsWith('tt-')&&k!==key)await caches.delete(k);await clients.claim()})())
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()}
self.onfetch=e=>{let u=new URL(e.request.url);if(u.origin===location.origin&&files.includes(u.pathname)&&e.request.method==='GET')e.respondWith((async()=>{let c=await caches.open(key),hit=await c.match(u.pathname);if(hit)return hit;const r=await fetch(e.request);if(r.ok)await c.put(u.pathname,r.clone());return r})())}
`,
);
