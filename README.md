# Maison Mochi, rebuilt

A model house where every face is a mochi. Plain HTML, CSS and JavaScript: no frameworks, no build step, works on GitHub Pages as-is.

## What's in the folder

```
index.html  about.html  current.html  past.html  client.html  contact.html
css/style.css     every style on the site, in numbered sections
js/looks.js       the list of looks (photo, title, flavor, size) — edit this to add looks
js/galleries.js   the four gallery layouts + the lightbox
js/main.js        menu, header, flavors, hero slideshow, Grid/Index switch, contact form
fonts/            Bodoni Moda + Hanken Grotesk, self-hosted (free, open licence)
IMG/              your photos, unchanged
```

To publish: copy these files over your repo, delete the old `hero style.css`, commit, push. Page names are unchanged, so existing links keep working. The brand-logo SVGs in `IMG/` are no longer used; keep or delete them.

## The big idea: flavors

Each look has a `flavor` in `js/looks.js` (the color of its mochi head: matcha, sakura, mango, ube, black sesame, vanilla, kinako). Whatever look is in the middle of the screen sets the page's colors, and the whole site fades into that flavor. The colors live in `css/style.css`, section 2; change a hex value there and it updates everywhere.

How it works: `@property` registers `--ground`, `--ink` and `--accent` as real colors so CSS can animate them; JavaScript only flips `data-flavor="matcha"` on `<html>`.

## Four gallery options

Every gallery is one HTML line. Change the word in `data-gallery` to swap layouts on any page:

```html
<div data-gallery="grid" data-set="current"></div>
```

| Option | Where it's used | What it does |
|---|---|---|
| `runway` | Home | Looks stand side by side on a shared floor line. Native sideways scroll (touch, trackpad, arrow keys), snap points, a progress line, Previous/Next, and click-and-drag for mice. |
| `grid` | Current | An asymmetric magazine layout. Landscapes run wide, portraits narrow, rows step in and out. Photos "develop" from soft to sharp as they scroll in. |
| `index` | Current (Index switch) | A typeset list of looks. With a mouse, the photo floats beside the pointer and tilts with its speed. On phones each row gets a thumbnail. |
| `deck` | Past | A pile of prints. Drag or swipe the top one aside and it slides to the bottom. Look numbers are pencilled on the mat. |

Extras: `data-set` picks the list (`current` or `past`), `data-limit="12"` shows only the first 12, `data-href="current.html"` adds a "See all" link at the end of the runway.

All four open the same **lightbox**. In Chrome, Edge and Safari 18+ the photo morphs from the page into full screen (the View Transitions API); elsewhere it fades. Arrow keys, swipe and Esc work.

## Micro-interactions, and where to find them

- **Page load (home):** the masthead letters rise one by one; the photo appears as a small round mochi, holds, then opens to full frame. `style.css` §8, `@keyframes mochi-open`.
- **Hero slideshow:** slow cross-fade and zoom, a timer line instead of dots, and a Pause button (required for auto-moving content). Starts paused for people who've turned on reduced motion.
- **Page-to-page:** pages cross-fade instead of flashing white (`@view-transition`, §20). No JavaScript.
- **Menu:** full-screen, links rise in sequence, hovering a link previews a photo.
- **Header:** hides when you scroll down, comes back when you scroll up; a flavor dot reports the look in view.
- **Links and buttons:** underlines draw in from the left; the round button fills with the current flavor.
- **Grid/Index switch:** a pill slides between the two options; the layouts cross-fade.
- **Contact form:** labels float up, a line draws under the field you're in, errors appear after you leave a field, and sending swaps the form for a thank-you.
- **Powder grain:** a faint dusting over the whole site, like starch on mochi (§4).

Everything respects the "reduce motion" setting on phones and computers.

## Common edits

**Add a look:** put the photo in `IMG/`, then add one line to `js/looks.js` with its file name, title, flavor and pixel size (width and height in pixels, so the layout doesn't jump while it loads).

**Change a color:** `css/style.css`, section 2.

**Make the contact form send email:** create a free form at formspree.io, then paste its address into `contact.html`: `data-endpoint="https://formspree.io/f/xxxxxx"`. Until then the form says plainly that nothing was sent.

**Instagram:** the links point to instagram.com; swap in your handle in each page's menu and footer.

## Browser notes

Built for current Chrome, Safari, Edge and Firefox. Browsers without the View Transitions API get plain fades in place of the morphing lightbox and page cross-fades. The galleries are drawn by JavaScript, so they need it switched on.
