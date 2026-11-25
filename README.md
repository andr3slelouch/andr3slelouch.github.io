# andr3slelouch.github.io

Personal portfolio of **Luis Andrés Andrade Cabrera**, backend and data systems engineer.

**Live:** https://andr3slelouch.github.io

It's a single static page with no build step and no dependencies other than Google Fonts. It has a hero with an interactive PolyFuseQL query router, a Research section with one small demo per paper, then Experience, Projects, Skills, Education and Contact. It supports dark mode, works on mobile and respects reduced motion.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole site: markup, CSS and JS in one file |
| `404.html` | "Not found" page that GitHub Pages serves for unknown URLs |
| `resume.pdf` | **Not committed yet.** Drop your CV here; the hero's "Download CV" button links to `/resume.pdf` |
| `favicon.svg` | "LA" icon |
| `og-image.png` | 1200×630 preview image for LinkedIn, Slack and other link previews |
| `tools/og-image.html` | Source for `og-image.png` (regeneration command is inside the file) |
| `robots.txt`, `sitemap.xml` | Search engine hints. Add new pages to the sitemap |
| `.github/workflows/check.yml` | CI: HTML validation and link checking on every push |
| `scripts/` | Small Python checks used by CI (JSON-LD parses, DOIs resolve) |
| `lychee.toml`, `.htmlvalidate.json` | Link checker and HTML validator settings |

## Edit

Open `index.html` in any editor. Content is plain HTML, grouped by `<section id="...">`. If you change your name, title, links or publications, also update:

- the `<meta>` description and Open Graph/Twitter tags at the top of `<head>`
- the JSON-LD block (`<script type="application/ld+json">`), which lists you as a `Person` and each paper as a `ScholarlyArticle`
- `sitemap.xml` (`<lastmod>`)

## Preview locally

```bash
python -m http.server 8000
# open http://localhost:8000
```

Use a local server rather than opening the file directly, so that root-relative links like `/favicon.svg` and `/resume.pdf` resolve.

## Checks

Every push runs [`.github/workflows/check.yml`](.github/workflows/check.yml):

1. **HTML validation** with [html-validate](https://html-validate.org) (rules in `.htmlvalidate.json`), plus a check that the JSON-LD block is valid JSON.
2. **Link check** with [lychee](https://github.com/lycheeverse/lychee) (settings in `lychee.toml`). LinkedIn and MDPI block automated requests, so LinkedIn is skipped and MDPI DOIs are checked against the doi.org handle API (`scripts/check_dois.py`) instead. `resume.pdf` is skipped until you add it; remove that line from `lychee.toml` when you do.

The workflow also runs weekly to catch external links that break without a push.

To run them locally:

```bash
npx html-validate "**/*.html"
python3 scripts/check_jsonld.py index.html
python3 scripts/check_dois.py index.html
lychee --config lychee.toml --root-dir "$PWD" './**/*.html' README.md
```

## Deploy

GitHub Pages serves the `main` branch from the repo root. Pushing to `main` publishes the site in about a minute.

## Planned

The structure is ready for these; none exist yet.

- **Blog** at `/blog/`: one plain HTML page per post, in the same style as `404.html` (copy its `<head>` and CSS variables). Suggested layout: `blog/index.html` plus `blog/<slug>/index.html`. First post: "How PolyFuseQL routes SQL across five databases."
- **Spanish version** at `/es/index.html`. Add `<link rel="alternate" hreflang="es" href="https://andr3slelouch.github.io/es/">` (and the reverse on the Spanish page) once it exists.
- **Custom domain** (for example `luisandrade.dev`): add a `CNAME` file with the domain, set DNS at your registrar, then replace `https://andr3slelouch.github.io` in `index.html`, `robots.txt`, `sitemap.xml` and the JSON-LD.
