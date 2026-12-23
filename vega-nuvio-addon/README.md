# Vega → Nuvio Addon (prototype)

A Nuvio HTTP addon prototype adapting the **Internet Archive** provider's public-domain / Creative Commons discovery approach from [Zenda-Cross/vega-providers](https://github.com/Zenda-Cross/vega-providers).

This is intentionally a one-provider proof of concept. It does **not** bundle or enable every provider from Vega. Each additional provider must be reviewed for source authorization, compatibility, and the rights to retrieve and expose its media.

## Requirements

- Node.js 20+
- Internet access to `archive.org`
- A public HTTPS host for installation in Nuvio

## Run locally

```bash
npm install
npm test
npm start
```

Open `http://localhost:7000/manifest.json`.

## Install in Nuvio

Deploy this service to a public HTTPS host, then add:

`https://YOUR-HOST/manifest.json`

Nuvio installation: Settings → Content & Discovery → Addons → Add addon.

## Endpoints

- `GET /manifest.json`
- `GET /catalog/movie/ia-feature-films.json`
- `GET /catalog/movie/ia-feature-films/search=...&skip=...json`
- `GET /meta/movie/ia%3A<identifier>.json`
- `GET /stream/movie/ia%3A<identifier>.json`

The prototype advertises movie-only support. It returns direct Internet Archive media URLs only when the item metadata has an explicit public-domain or Creative Commons license URL. This metadata check is a conservative filter, not a legal determination; verify item-level rights before relying on any item.

## Architecture

```text
Nuvio
  └── Stremio-compatible HTTP protocol
      ├── manifest
      ├── catalog + search + paging
      ├── metadata
      └── streams
           └── Internet Archive adapter
                ├── Advanced Search API
                └── Item Metadata API
```

## Roadmap for the full Vega adapter

1. Keep each provider behind a common adapter interface (`catalog`, `meta`, `stream`).
2. Audit providers individually; enable only sources with documented authorization or clear public-domain / open-license status.
3. Map provider IDs into stable Nuvio IDs and preserve episode identifiers for series.
4. Add provider-specific configuration, rate limits, caching, timeout handling and tests.
5. Add sources incrementally. Do not expose all Vega providers merely because they appear in Vega's manifest.

## Notes

- Nuvio sends HTTP GET requests and expects JSON responses.
- CORS is enabled for addon requests.
- No DRM circumvention, authentication bypass, paywall bypass, or access-control evasion is implemented.
- The Vega repository's provider code and this adapter have separate licensing/attribution obligations. Review the upstream license before redistributing copied code.
