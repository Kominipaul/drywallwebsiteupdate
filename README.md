# Komini Construction website

Static site (no build step): `index.html`, `gallery.html`, `style.css`, `assets/`.

## Run locally in Docker

```sh
docker compose up -d --build
```

Then open http://localhost:8080. Stop it with `docker compose down`.

## Publish to drywall.komini.app (Cloudflare)

The site is served by Cloudflare Workers static assets (`wrangler.jsonc`),
with `drywall.komini.app` attached as a custom domain.

```sh
npx wrangler login     # once
npx wrangler deploy
```

`_headers` sets security and cache headers; `.assetsignore` keeps tooling out of the upload.
