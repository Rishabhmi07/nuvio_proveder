import express from "express";
import { CATALOGS, searchArchive, getMeta, getStreams } from "./ia.js";

const app = express();
const PORT = Number(process.env.PORT || 7000);
const BASE_URL = (process.env.BASE_URL || "").replace(/\/+$/, "");

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "public, max-age=300");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const manifest = {
  id: "org.vega.nuvio.internetarchive",
  version: "0.1.0",
  name: "Vega → Nuvio: Internet Archive",
  description: "Public-domain and Creative Commons-marked films from Internet Archive.",
  types: ["movie"],
  idPrefixes: ["ia:"],
  resources: ["catalog", "meta", "stream"],
  catalogs: CATALOGS.map((c) => ({
    type: "movie",
    id: c.id,
    name: c.name,
    extra: [{ name: "search" }, { name: "skip" }],
    pageSize: 24
  }))
};

app.get("/manifest.json", (_req, res) => res.json(manifest));

app.get("/catalog/:type/:catalogId/:extra?.json", async (req, res, next) => {
  try {
    if (req.params.type !== "movie") return res.json({ metas: [] });
    const extra = parseExtras(req.params.extra || "");
    const metas = await searchArchive({
      catalog: req.params.catalogId,
      query: extra.search || "",
      skip: Number(extra.skip || 0)
    });
    res.json({ metas });
  } catch (err) { next(err); }
});

// Standard no-extra catalog route.
app.get("/catalog/:type/:catalogId.json", async (req, res, next) => {
  try {
    if (req.params.type !== "movie") return res.json({ metas: [] });
    const metas = await searchArchive({ catalog: req.params.catalogId });
    res.json({ metas });
  } catch (err) { next(err); }
});

app.get("/meta/:type/:id.json", async (req, res, next) => {
  try {
    if (req.params.type !== "movie") return res.json({ meta: null });
    res.json(await getMeta(req.params.id));
  } catch (err) { next(err); }
});

app.get("/stream/:type/:id.json", async (req, res, next) => {
  try {
    if (req.params.type !== "movie") return res.json({ streams: [] });
    res.json(await getStreams(req.params.id));
  } catch (err) { next(err); }
});

function parseExtras(segment) {
  const result = {};
  for (const pair of String(segment).split("&")) {
    if (!pair) continue;
    const i = pair.indexOf("=");
    const key = i < 0 ? pair : pair.slice(0, i);
    const value = i < 0 ? "" : pair.slice(i + 1);
    if (key === "search" || key === "skip") result[key] = value;
  }
  return result;
}

app.use((err, req, res, _next) => {
  console.error("[addon]", err?.message || err);

  const empty = req.path.startsWith("/meta/")
    ? { meta: null }
    : req.path.startsWith("/stream/")
      ? { streams: [] }
      : { metas: [] };

  res.status(200).json(empty);
});

app.listen(PORT, () => {
  console.log(`Vega → Nuvio Internet Archive addon listening on :${PORT}`);
  if (BASE_URL) console.log(`Manifest: ${BASE_URL}/manifest.json`);
});
