# andr3slelouch.github.io

Personal portfolio of **Luis Andrés Andrade Cabrera**, backend and data systems engineer.

**Live:** https://andr3slelouch.github.io

It's a static site with no build step and no dependencies other than Google Fonts. The home page has:

- a hero with an interactive PolyFuseQL query router
- **Research:** six papers, each with an in-browser demo
- **Projects:** five projects whose core logic runs in the browser (fit score, job filter, GNOME extension mock, ICS-to-Trello, wallpaper XML), plus a list of other repos
- Experience, **Writing** (blog), **Photos**, Skills, Education and Contact
- a printable **CV** page at `/cv/`

It supports dark mode, works on mobile and respects reduced motion.

## Files

| Path | What it is |
|---|---|
| `index.html` | Home page content |
| `assets/css/site.css` | Shared styles: color tokens, nav, buttons, sections, blog |
| `assets/css/home.css` | Home page styles: hero, demos, projects, gallery |
| `assets/js/router.js` | PolyFuseQL router demo (used on the home page and in the first blog post) |
| `assets/js/home.js` | All other home page demos, one block each |
| `assets/js/post.js` | "Copy link" button on blog posts |
| `assets/data/photos.json` | List of photos for the Photos section (empty = section hidden) |
| `photos/` | Photo files (see `photos/README.md`) |
| `blog/` | Blog: `index.html` (list), one folder per post, `feed.xml` (RSS), `TEMPLATE.html` |
| `404.html` | "Not found" page |
| `cv/index.html`, `assets/css/cv.css`, `assets/js/cv.js` | Printable CV. The hero's "View CV" button links here; its print styles produce a two-page Letter/A4 PDF via the browser's "Save as PDF". Keep it in sync with the home page when experience or publications change |
| `favicon.svg`, `og-image.png` | Icon and 1200×630 link-preview image (`tools/og-image.html` is its source) |
| `robots.txt`, `sitemap.xml` | Search engine hints |
| `.nojekyll` | Tells GitHub Pages to serve files as-is |
| `.github/workflows/check.yml`, `scripts/`, `lychee.toml`, `.htmlvalidate.json` | CI checks and their settings |

## Colors

Five muted accents are defined in `assets/css/site.css`: `--paramo` (green), `--gold`, `--lake` (blue), `--clay` and `--plum`, each with a `-soft` tint and a dark-mode version. Add a class such as `a-lake` to any element and everything inside it (badges, demo borders, links, charts) uses that accent.

## Add a photo

1. Put the image in `photos/` (about 1600 px wide, under 400 KB, metadata stripped; see [photos/README.md](photos/README.md) for the privacy rules).
2. Add an entry to `assets/data/photos.json`:
   ```json
   [{ "src": "/photos/my-talk.jpg", "alt": "What the photo shows", "caption": "Short caption", "event": "Conference, City", "date": "Jul 2025" }]
   ```
3. The Photos section and its nav link appear automatically once the list has an entry. Clicking a photo opens it full size.

## Write a blog post

1. Copy `blog/TEMPLATE.html` to `blog/<slug>/index.html` (for example `blog/xslr-explained/index.html`).
2. Replace every `TODO` and delete the `noindex` line.
3. Add a card for it to `blog/index.html` and to the Writing section of `index.html` (newest first), an `<item>` to `blog/feed.xml` and a `<url>` to `sitemap.xml`.
4. Push. Then share the post URL on LinkedIn; the post's Open Graph tags control the preview. For a custom preview image, add a 1200×630 `cover.png` next to the post and point `og:image` at it.

## Preview locally

```bash
python -m http.server 8000
# open http://localhost:8000
```

Use a local server rather than opening the file directly, so that root-relative links like `/assets/...` resolve and the photo list can load.

## Checks

Every push (and a weekly run) executes [`.github/workflows/check.yml`](.github/workflows/check.yml):

1. **HTML validation** with [html-validate](https://html-validate.org), plus a check that every JSON-LD block is valid JSON.
2. **Link check** with [lychee](https://github.com/lycheeverse/lychee) (`lychee.toml`). LinkedIn and MDPI block automated requests, so LinkedIn is skipped and DOIs are checked against the doi.org handle API (`scripts/check_dois.py`). 

To run them locally:

```bash
npx html-validate "**/*.html"
python3 scripts/check_jsonld.py index.html blog/*/index.html
python3 scripts/check_dois.py index.html blog/*/index.html
lychee --config lychee.toml --root-dir "$PWD" './**/*.html' README.md photos/README.md
```

## Deploy

GitHub Pages serves the `main` branch from the repo root. Pushing to `main` publishes the site in about a minute.

## Planned

- **Spanish version** at `/es/index.html`. Add `<link rel="alternate" hreflang="es" href="https://andr3slelouch.github.io/es/">` (and the reverse on the Spanish page) once it exists.
- **Custom domain** (for example `luisandrade.dev`): add a `CNAME` file with the domain, set DNS at your registrar, then replace `https://andr3slelouch.github.io` across the HTML files, `robots.txt`, `sitemap.xml` and `blog/feed.xml`.
