# robhelsby.com

Personal site for Rob Helsby, Independent Creative & Design Director, trading as Beyond the Studio Ltd.

A single, hand-built page: plain HTML, CSS and JavaScript with no framework and no build step. Edit a file, push it, and Netlify deploys it.

---

## What's in the repo

```
robhelsby-site/
├── index.html          The whole page
├── styles.css          All styles
├── script.js           All behaviour (logo ticker, nav, carousels, etc.)
├── 404.html            "Page not found" page
├── _redirects          Netlify: old .co.uk domains → robhelsby.com
├── _headers            Netlify: caching and security headers
├── robots.txt          Lets search engines in, points to the sitemap
├── sitemap.xml         The one page, for search engines
├── fonts/
│   ├── PolySans-SlimWide.woff     Body text (weight 300)
│   ├── PolySans-RelaxWide.woff    Emphasis (weight 500)
│   └── Bricolage-Ampersand.woff2  The "&" in the headline, and nothing else
└── assets/images/
    ├── hero/           Old hero slideshow (no longer used)
    ├── logos/          Client logos (ticker + case studies)
    ├── work/           Case study media, one folder per client
    ├── about/          Portrait + headshots/ (hover medley frames)
    ├── testimonials/   Testimonial photos
    └── site/           Footer glow, favicons, link-preview image
```

Paths in the code start with `/` (e.g. `/assets/images/hero/rh_hero_01.webp`), so they only work when the site is served from a web address: Netlify, staging, or a local server (see below). Opening `index.html` straight from your computer won't load everything.

---

## Previewing locally

From the repo folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

---

## Screen sizes

| Width | What changes |
| --- | --- |
| Under 480px | Phone: everything stacked, testimonials one at a time |
| 480px (`30em`) | Larger headline |
| 768px (`48em`) | Tablet: case studies, Approach and goals go side by side |
| 992px (`62em`) | Desktop: case study text locks on the left, all testimonials on show, nav always open |
| 1920px (`120em`) | Monitor: margins reach their full 64px |

The locked case study layout also needs a window at least 600px tall (`37.5em`). That query is in `styles.css` and in `script.js` (`locked`), so change both together.

---

## Common updates

All of these are edits to `index.html` unless stated.

### Availability line
Search for `Available for collaborations`. It sits opposite the hero button, or under it on phones.

### Headline
On desktop the headline is sized so its first line runs from margin to margin. If you change the wording, also change `16.1` in `.hero__title` (`styles.css`): it is the width of the first line in ems.

### Client logos (ticker)
- **Files:** white on a transparent 160×107px canvas, in `assets/images/logos/`.
- **Order:** the order of the `<li class="ticker__item">` tags.
- **Optical size:** `style="--s: 0.83"` shrinks a heavy logo and `1.15` enlarges a light one. Leave it off for 1.
- **Speed:** in `script.js`, `TICKER_SPEED` (pixels per second).

### Case studies (Selected Experience)
Each case is an `<article class="case">` with the text first, then its images.

- **How it works:** on desktop the text locks on the left while the images scroll. When the next image passes half way up the window, the text switches over. The trigger points are `SWITCH_AT`, `FADE_FROM` and `FADE_TO` in `script.js`. Tablets and short windows show text and images side by side with normal scrolling. Phones stack them, with the description behind "More about this project".
- **Results ticker tape:** built from the `case__results` list in each case. Edit the list and the ticker follows. Put the strongest result first, and repeat it in `case__outcome`, which is what phones show. Speed is `TAPE_SPEED` in `script.js`.
- **Adding or removing a case:** also change `repeat(7, auto)` in the WORK section of `styles.css` to the new number.
- **Logos:** `assets/images/logos/case-<name>.png`, trimmed with no padding. `--w` on the image sets its width; tags sit beneath it.
- **Placeholders:** swap any `carousel__slide--placeholder` figure for a normal one:

```
<figure class="carousel__slide"><img data-src="/assets/images/work/lexus/lexus-02.webp" data-srcset="/assets/images/work/lexus/lexus-02-960.webp 960w, /assets/images/work/lexus/lexus-02.webp 1600w" sizes="(min-width: 62em) 61vw, (min-width: 48em) 57vw, 100vw" alt="Describe the image" width="1600" height="900" decoding="async"></figure>
```

The first slide uses `src` and `srcset` plus `loading="lazy"`; the rest use `data-src` and `data-srcset` so they load only when needed. The dots are generated automatically.

**Images:** 1600x900 plus a 960x540 version, WebP, roughly 100-200KB and 30-90KB.

**Video slides:** MP4 (H.264), 1280x720 or 1600x900, 5-30 second loops, no audio, ideally under 4MB, plus a 1600x900 poster named `client-NN-poster.webp`. To strip audio and make a video start faster:

```
ffmpeg -i input.mp4 -c:v copy -an -movflags +faststart client-NN.mp4
```

### Portfolio and CV downloads
Replace `assets/rob-helsby-portfolio.pdf` or `assets/rob-helsby-cv.pdf`, keeping the same file name, then raise the `?v=` number on its link in `index.html` so returning visitors get the new version.

### Headshot medley (hover on the portrait)
- **Files:** `assets/images/about/headshots/headshot-01.webp` to `headshot-24.webp`, 480×480.
- **To add or remove frames:** edit the `data-frames` list on `.portrait__reveal`.
- **Speed:** in `script.js`, `FRAME_MS` (0.5 seconds per face).

### Approach (What to hire me for)
Each of Direction, Strategy and Craft is an `<article class="offer">`. Images are in `assets/images/approach/`, portrait, ideally 1200x1600 WebP.

### Motion (data-reveal)
Add `data-reveal` to anything that should animate in as it scrolls into view: `lines` (plain text, rising line by line), `pop` (a big title; wrap the text in a `<span>`), `fade` (a row of small items), `image` or `rule`. Each plays once. `lines` only works on plain text, so don't put links or bold inside it. Keep `pop` for the few biggest moments.

### Portrait and testimonial photo
- **Portrait:** `assets/images/about/portrait.webp`, about 680×680, in colour. After replacing it, bump the `?v=` number on its `src` in `index.html`.
- **Testimonial:** `assets/images/testimonials/mike-cundall.webp`, 405×405, in colour. The quotes are in the `#testimonials` section.

### About and the three goals
In the `#about` section. To change a circled phrase, move the `<span class="goal__mark">`; the loop redraws itself to fit. Keep it to one or two short words, as the goals sit in narrow columns.

### Contact
- **Email:** appears in `href="mailto:…"` and `data-copy-email="…"` on `.contact__email`. Change both.
- **Calendly:** the link is in the contact section. `href` is the plain link (the fallback). `data-calendly` is the pop-up version with the site's colours.

### Colours and type
- **Tokens:** at the top of `styles.css` under `:root`: `--ink` (black), `--paper` (off-white), `--pink` (accent) and `--glass` (the nav bar).
- **Weights:** PolySans Slim Wide for text and big titles, Relax Wide (`font-weight: 500`) for headings and lead lines.

---

## Performance notes

- **After changing `styles.css` or `script.js`:** bump the `?v=` date at the end of their links in `index.html` (e.g. `?v=2026-10-16b` to `?v=2026-10-20`). That makes every browser fetch the new version instead of reusing a cached one.

Please keep these habits; they're why the page is fast.

- **Image formats and sizes:** use WebP and stick to the sizes above. Don't upload images straight from a design tool or camera.
- **Responsive versions:** every hero and case study image has a smaller version for phones (`-1200` / `-960`). Add both when adding an image.
- **Lazy loading:** anything below the first screen loads only when it's needed (the `data-src` pattern). Keep new slides on that pattern.
- **Caching:** `_headers` tells browsers to keep fonts for a year and images for a week. If you replace an image but keep its file name, returning visitors may see the old one for up to a week. Give it a new name (e.g. `army-02b.webp`) if it needs to change immediately.

---

## Accessibility

- **Text alternatives:** every case study image needs meaningful `alt` text. Decorative images (hero slides, headshot frames) use `alt=""` on purpose.
- **Reduced motion:** all motion respects the reduced-motion setting. The tickers stop and the reveals are skipped.
- **Phones and tablets:** the hero logos drift by themselves and can be swiped. Testimonials have previous and next buttons as well as swiping.
- **Pausing the logos:** they pause on hover. Keyboard users get a pause button when they tab to it; it stays hidden otherwise.

---

## Before launch

**Files needed**

- [ ] Portfolio PDF re-exported: goals 01 and 03 are blank on page 2. Ideally under 10MB.
- [ ] Link-preview image, 1200x630 JPG, under 300KB. The current one is the old green design and says Independent Design Director.
- [ ] Favicon, 512x512 PNG. The current one is the old green. Export 32, 180 and 192px versions from it.
- [ ] Frasers Group case study logo: white on transparent, about 416px wide, PNG. Currently a white tile.
- [ ] Cantarus slide 1 (two people on the sofa), 1600x900. Currently 908x511.
- [ ] Approach images, 1200x1600 portrait: Direction (currently 570x760), Strategy (670x893) and Craft (951x1265).

**Details needed**

- [ ] Registered office address for the footer (a legal requirement for a limited company's website).
- [ ] Analytics: which tool, if any.

**Checks**

- [ ] iPhone Safari, an Android phone, an iPad and desktop Safari, including both case study videos.
- [ ] Email copy, Calendly booking, and the portfolio and CV downloads on the Netlify preview.

**On launch day**

- [ ] Update the date in `sitemap.xml`.
- [ ] Delete unused files: `assets/fav/`, `assets/images/rh-opengraph.jpg`, `assets/images/site/footer-glow.png`, `footer-glow.webp`, `assets/images/hero/`, `assets/images/testimonials/claudia-federico.webp`, `assets/images/about/headshots/rh-medley.gif`, and the placeholder files `gdgd` and `ysgs`.
- [ ] Merge `redesign-2026` into `main`.
- [ ] Refresh the link preview with LinkedIn's Post Inspector.
