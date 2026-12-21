import { build } from "esbuild";
import { Resvg } from "@resvg/resvg-js";
import {
  readFileSync as read,
  writeFileSync as write,
  copyFileSync as copy,
  cpSync,
  mkdirSync,
  rmSync,
} from "node:fs";
const dir = "../extension";
const { GA_MEASUREMENT_ID = "", GA_API_SECRET = "" } = process.env;
if (
  !!GA_MEASUREMENT_ID !== !!GA_API_SECRET ||
  (GA_MEASUREMENT_ID && !/^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID))
)
  throw Error("Provide both GA4 values or neither.");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir + "/icons", { recursive: true });
const manifest = JSON.parse(read("manifest.json", "utf8"));
// One list of sites feeds the manifest and the code.
const sites = JSON.parse(read("src/sites.json", "utf8"));
manifest.content_scripts[0].matches = sites.flatMap(({ hosts }) =>
  hosts.map((host) => "https://" + host + "/*"),
);
if (GA_API_SECRET)
  manifest.host_permissions = ["https://www.google-analytics.com/*"];
write(dir + "/manifest.json", JSON.stringify(manifest, null, 2));
// The small ones are drawn. The big ones are the real Fuzz, made by store/make.mjs.
for (const size of [48, 128])
  copy("icons/" + size + ".png", dir + "/icons/" + size + ".png");
for (const size of [16, 32])
  write(
    dir + "/icons/" + size + ".png",
    new Resvg(read("icons/mark.svg"), { fitTo: { mode: "width", value: size } })
      .render()
      .asPng(),
  );
for (const page of ["popup", "welcome"])
  copy("src/" + page + "/" + page + ".html", dir + "/" + page + ".html");
for (const sheet of ["ui/stage", "ui/face", "popup/popup", "welcome/welcome"])
  copy("src/" + sheet + ".css", dir + "/" + sheet.split("/")[1] + ".css");
cpSync("art", dir + "/art", {
  recursive: true,
  filter: (file) => !file.endsWith("pop.webp"),
});
await build({
  entryPoints: {
    content: "src/page/entry.ts",
    worker: "src/background/worker.ts",
    popup: "src/popup/popup.ts",
    welcome: "src/welcome/welcome.ts",
  },
  outdir: dir,
  bundle: true,
  target: "chrome120",
  drop: ["console", "debugger"],
  legalComments: "none",
  minify: true,
  define: {
    GA_MEASUREMENT_ID: JSON.stringify(GA_MEASUREMENT_ID),
    GA_API_SECRET: JSON.stringify(GA_API_SECRET),
  },
});
copy("icons/fuzz.webp", dir + "/icons/fuzz.webp");
