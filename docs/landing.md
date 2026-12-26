# Landing page

The `landing/` directory contains the Docker Remote product page in Russian and English. The directory is part of the repository.

## Open locally

```bash
npm run landing
```

The page is available at `http://127.0.0.1:4173/`. The English version opens at `http://127.0.0.1:4173/en/`.

The landing page does not replace the app window. `npm run tauri:dev` still uses port `1420`.

On GitHub, the sources open from the `landing/` directory. Public page: `https://nendic.github.io/docker-remote/landing/`. English version: `https://nendic.github.io/docker-remote/landing/en/`.

## SEO contents

- separate titles, descriptions, and canonical URLs for the Russian and English pages
- `hreflang` and language versions
- Open Graph and Twitter Card with `1200×630` images
- JSON-LD: organization, website, software, and a questions block
- `robots.txt`, `sitemap.xml`, `site.webmanifest`, and `llms.txt`
- a privacy page and `404.html` with `noindex`

## Public address

The site currently opens at `https://nendic.github.io/docker-remote/landing/`. This address is set in:

- `landing/site.json`
- the HTML pages
- `landing/sitemap.xml`
- `landing/robots.txt`
- `landing/llms.txt`

Links inside the pages are relative, so the landing page works both locally and in the GitHub Pages subdirectory. The root `https://nendic.github.io/docker-remote/` currently serves the app shell, not the landing page.

The window mockup uses fictional server names. Do not put production addresses or machine names on the landing page.

The download block detects Ubuntu/Linux or Windows in the browser and offers a file from the latest GitHub release. You can choose another system with buttons on the page. Persistent links: `https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-linux-amd64.deb` and `https://github.com/nendic/docker-remote/releases/latest/download/docker-remote-windows-x64.exe`. Until a release exists, the page points to `https://github.com/nendic/docker-remote/releases/latest` and does not substitute a missing file.
