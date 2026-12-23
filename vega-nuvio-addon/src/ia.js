const IA = "https://archive.org";
const VIDEO_EXTENSIONS = new Set([".mp4", ".m4v", ".webm", ".ogv", ".mov"]);

export const CATALOGS = [
  { id: "ia-feature-films", name: "Popular Classic Films", query: "collection:feature_films" },
  { id: "ia-silent-films", name: "Silent Films", query: "collection:silent_films" },
  { id: "ia-sci-fi-horror", name: "Sci-Fi & Horror", query: "collection:SciFi_Horror" },
  { id: "ia-film-noir", name: "Film Noir", query: "collection:film_noir" },
  { id: "ia-classic-tv", name: "Classic TV", query: "collection:classic_tv" },
  { id: "ia-animation", name: "Cartoons & Animation", query: "collection:animationandcartoons" },
  { id: "ia-short-films", name: "Short Films", query: "collection:short_films" },
  { id: "ia-prelinger", name: "Prelinger Archives", query: "collection:prelinger" }
];

// Deliberately strict: only items with an explicit public-domain or Creative Commons
// license URL are included. This is a metadata filter, not a legal guarantee.
export function hasAllowedLicense(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.some((v) => {
    const s = String(v || "").toLowerCase();
    return s.includes("publicdomain") || s.includes("creativecommons.org/licenses/");
  });
}

export function normalizeId(id) {
  const decoded = decodeURIComponent(String(id || ""));
  if (!decoded.startsWith("ia:")) throw new Error("Unsupported item ID");
  const identifier = decoded.slice(3);
  if (!/^[A-Za-z0-9._-]{1,200}$/.test(identifier)) throw new Error("Invalid Internet Archive identifier");
  return identifier;
}

function fileExtension(name) {
  const i = String(name).lastIndexOf(".");
  return i < 0 ? "" : String(name).slice(i).toLowerCase();
}

function imageUrl(identifier) {
  return `${IA}/services/img/${encodeURIComponent(identifier)}`;
}

function mediaUrl(identifier, name) {
  const safePath = String(name).split("/").map(encodeURIComponent).join("/");
  return `${IA}/download/${encodeURIComponent(identifier)}/${safePath}`;
}

async function iaJson(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "VegaNuvioAddon/0.1"
    },
    signal: AbortSignal.timeout(20000)
  });

  const body = await response.text();

  if (!response.ok) {
    console.error("[IA API ERROR]", {
      status: response.status,
      url,
      body: body.slice(0, 1000)
    });

    throw new Error(
      `Internet Archive returned HTTP ${response.status}`
    );
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new Error("Internet Archive returned invalid JSON");
  }
}

function licenseQuery() {
  return "(licenseurl:http*publicdomain* OR licenseurl:http*creativecommons.org/licenses*)";
}

export async function searchArchive({ query = "", catalog, skip = 0, limit = 24 } = {}) {
  const selected = CATALOGS.find((c) => c.id === catalog);
  let q = `mediatype:movies AND ${licenseQuery()}`;
  if (selected) q += ` AND (${selected.query})`;
  if (query.trim()) {
    const clean = query.trim().replace(/[+\-!(){}\[\]^"~*?:\\/&|]/g, " ").replace(/\s+/g, " ");
    if (clean) q += ` AND (title:(${clean}) OR creator:(${clean}))`;
  }
  const params = new URLSearchParams();
  params.set("q", q);
  ["identifier", "title", "year", "licenseurl", "description", "subject"].forEach((f) => params.append("fl[]", f));
  params.set("rows", String(Math.min(Math.max(limit, 1), 50)));
  params.set("page", String(Math.floor(skip / Math.min(Math.max(limit, 1), 50)) + 1));
  params.append("sort[]", "downloads desc");
  params.set("output", "json");

  const data = await iaJson(`${IA}/advancedsearch.php?${params.toString()}`);
  const docs = data?.response?.docs || [];
  return docs.filter((d) => d.identifier && hasAllowedLicense(d.licenseurl)).map((d) => ({
    id: `ia:${d.identifier}`,
    type: "movie",
    name: Array.isArray(d.title) ? d.title[0] : (d.title || d.identifier),
    poster: imageUrl(d.identifier),
    posterShape: "poster",
    description: Array.isArray(d.description) ? d.description[0] : d.description,
    releaseInfo: String(Array.isArray(d.year) ? d.year[0] : (d.year || "")),
    genres: (Array.isArray(d.subject) ? d.subject : d.subject ? [d.subject] : []).slice(0, 8)
  }));
}

export async function getArchiveItem(rawId) {
  const identifier = normalizeId(rawId);
  const data = await iaJson(`${IA}/metadata/${encodeURIComponent(identifier)}`);
  const metadata = data?.metadata || {};
  if (!hasAllowedLicense(metadata.licenseurl)) {
    throw new Error("This item has no verified public-domain or Creative Commons license metadata");
  }
  return { identifier, metadata, files: data.files || [] };
}

export async function getMeta(rawId) {
  const { identifier, metadata } = await getArchiveItem(rawId);
  const title = Array.isArray(metadata.title) ? metadata.title[0] : (metadata.title || identifier);
  const description = Array.isArray(metadata.description) ? metadata.description[0] : (metadata.description || "");
  const year = Array.isArray(metadata.year) ? metadata.year[0] : (metadata.year || "");
  const subjects = Array.isArray(metadata.subject) ? metadata.subject : (metadata.subject ? [metadata.subject] : []);
  return {
    meta: {
      id: `ia:${identifier}`,
      type: "movie",
      name: String(title),
      poster: imageUrl(identifier),
      background: imageUrl(identifier),
      description: String(description).replace(/<[^>]*>/g, " ").slice(0, 5000),
      releaseInfo: String(year),
      genres: subjects.slice(0, 12),
      links: [{ name: "Internet Archive item", category: "external", url: `${IA}/details/${encodeURIComponent(identifier)}` }]
    }
  };
}

export async function getStreams(rawId) {
  const { identifier, files } = await getArchiveItem(rawId);
  const videos = files.filter((f) => VIDEO_EXTENSIONS.has(fileExtension(f.name)) && !String(f.name).includes(".thumbs/"));
  const streams = videos.slice(0, 20).map((f) => {
    const height = Number(f.height) || 0;
    const ext = fileExtension(f.name).slice(1).toUpperCase();
    const size = Number(f.size) || 0;
    const details = [height ? `${height}p` : "", ext, size ? `${(size / 1024 ** 2).toFixed(0)} MB` : ""].filter(Boolean);
    return {
      name: "Internet Archive",
      title: details.join(" · ") || f.name,
      url: mediaUrl(identifier, f.name),
      behaviorHints: { filename: f.name }
    };
  });
  return { streams };
}
