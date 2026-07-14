import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "Output", "global_south_film_market_v3_5.html");
const outRoot = path.join(root, "source");
const mdRoot = path.join(root, "md");
const execFileAsync = promisify(execFile);

const countryMeta = {
  china: { continent: "asia", name: "China" },
  india: { continent: "asia", name: "India" },
  indonesia: { continent: "asia", name: "Indonesia" },
  nigeria: { continent: "africa", name: "Nigeria" },
  egypt: { continent: "africa", name: "Egypt" },
  southafrica: { continent: "africa", name: "South Africa" },
  brazil: { continent: "latin-america", name: "Brazil" },
  mexico: { continent: "latin-america", name: "Mexico" },
  argentina: { continent: "latin-america", name: "Argentina" },
};

function cleanLabel(value) {
  return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function filenameFor(url, index) {
  const parsed = new URL(url);
  const host = parsed.hostname.replace(/^www\./, "");
  const slug = `${host}${parsed.pathname}`
    .replace(/\/$/, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
  return `${String(index + 1).padStart(2, "0")}-${slug || host}.html`;
}

async function download(url, filePath) {
  const { stdout } = await execFileAsync("curl", [
    "-L",
    "--silent",
    "--show-error",
    "--retry",
    "2",
    "--retry-delay",
    "2",
    "--connect-timeout",
    "20",
    "--max-time",
    "60",
    "-A",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36",
    "-H",
    "Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "-o",
    filePath,
    "-w",
    "%{http_code}\t%{url_effective}\t%{content_type}\t%{size_download}",
    url,
  ]);
  const [statusText, finalUrl, contentType, sizeText] = stdout.trim().split("\t");
  const status = Number(statusText) || 0;
  return {
    status,
    ok: status >= 200 && status < 400,
    finalUrl,
    contentType,
    bytes: Number(sizeText) || (await fs.stat(filePath)).size,
  };
}

const html = await fs.readFile(htmlPath, "utf8");
const labels = [...html.matchAll(/<div class="dlabel" id="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)].map(
  (match) => ({ id: match[1], label: cleanLabel(match[2]), index: match.index }),
);

const manifest = [];

for (const label of labels) {
  const meta = countryMeta[label.id];
  if (!meta) continue;

  const nextLabel = labels.find((entry) => entry.index > label.index);
  const block = html.slice(label.index, nextLabel?.index ?? html.length);
  const matches = [
    ...block.matchAll(/<a[^>]+class="src"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
  ];
  const urls = [...new Map(matches.map((match) => [match[1], cleanLabel(match[2])])).entries()];
  const dir = path.join(outRoot, meta.continent, label.id);
  await fs.mkdir(dir, { recursive: true });

  for (const [i, [url, sourceLabel]] of urls.entries()) {
    const file = filenameFor(url, i);
    const filePath = path.join(dir, file);
    const record = {
      continent: meta.continent,
      country: label.id,
      countryName: meta.name,
      sourceLabel,
      url,
      file: path.relative(outRoot, filePath),
    };

    try {
      const result = await download(url, filePath);
      manifest.push({
        ...record,
        status: result.status,
        ok: result.ok,
        finalUrl: result.finalUrl,
        contentType: result.contentType,
        bytes: result.bytes,
      });
      console.log(`${result.ok ? "OK" : "HTTP " + result.status} ${record.file}`);
    } catch (error) {
      const fallback = `<!doctype html>
<meta charset="utf-8">
<title>Download failed</title>
<h1>Download failed</h1>
<p>Original URL: <a href="${url}">${url}</a></p>
<pre>${String(error.stack || error.message || error)}</pre>
`;
      await fs.writeFile(filePath, fallback);
      manifest.push({ ...record, status: 0, ok: false, error: String(error.message || error), bytes: Buffer.byteLength(fallback) });
      console.log(`FAIL ${record.file}`);
    }
  }
}

await fs.writeFile(path.join(outRoot, "sources-manifest.json"), JSON.stringify(manifest, null, 2));

const grouped = Map.groupBy(manifest, (entry) => `${entry.continent}/${entry.country}`);
const lines = ["# Source Downloads", "", `Generated from ${path.basename(htmlPath)}.`, ""];
for (const [group, items] of grouped) {
  lines.push(`## ${group}`, "");
  for (const item of items) {
    const status = item.ok ? `HTTP ${item.status}` : `FAILED/HTTP ${item.status}`;
    lines.push(`- ${status} - [${item.sourceLabel}](${item.url}) -> \`${item.file}\``);
  }
  lines.push("");
}
await fs.mkdir(mdRoot, { recursive: true });
await fs.writeFile(path.join(mdRoot, "source-downloads.md"), lines.join("\n"));
