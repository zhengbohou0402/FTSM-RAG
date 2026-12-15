import {build} from "vite";
import {readFile,writeFile} from "node:fs/promises";
const licence = await readFile("public/assets/google-sans-OFL.txt","utf8");
const entry = "offline-demo.jsx";
const out = await build({
  define:{"process.env.NODE_ENV":JSON.stringify("production")},
  build:{write:false,lib:{entry,formats:["iife"],name:"OfflineDemo"}}
});
const files=[out].flat().flatMap(x=>x.output);
const js=files.find(x=>x.type==="chunk").code.replaceAll("</script","<\\/script");
const css=files.find(x=>x.fileName.endsWith(".css")).source;
await writeFile(process.argv[2]||"Viva-Demo.html",`<!DOCTYPE html><html lang="en"><!--
${licence}
--><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FTSM-RAG · Viva Demo</title><style>body{margin:0}${css}</style><main id="demo"></main><script>${js}</script></html>`);
