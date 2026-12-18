# Maison Mochi

A concept website for a model house where every model has a mochi for a face.

It's plain HTML, CSS and JavaScript. There are no frameworks and no build step, so it runs on GitHub Pages as it is.

## Files

```
index.html          home
about.html          about the house
current.html        current looks (grid and index views)
past.html           past looks
client.html         clients
contact.html        contact form
css/style.css       all styles, in numbered sections
js/looks.js         the list of looks
js/galleries.js     the gallery layouts and the lightbox
js/main.js          menu, header, colours, hero slideshow, contact form
fonts/              Bodoni Moda and Hanken Grotesk (free, open licence)
IMG/                photos
```

## Publishing

Push to `main`. GitHub Pages rebuilds the site automatically. Page names haven't changed, so existing links still work.

## Editing

**Add a look.** Put the photo in `IMG/`, then add one line to `js/looks.js` with the file name, title, flavour and the photo's width and height in pixels. The sizes stop the layout from jumping while the photo loads.

**Change a colour.** Edit the flavour values in section 2 of `css/style.css`. Each one changes everywhere it's used.

**Change a gallery layout.** Each gallery is one line of HTML. Change the value of `data-gallery` to `runway`, `grid`, `index` or `deck`:

```html
<div data-gallery="grid" data-set="current"></div>
```

- `runway`: the home page strip, scrolled sideways.
- `grid`: an asymmetric layout for the current looks.
- `index`: a plain list of looks. Hovering shows the photo.
- `deck`: a stack of prints for the past looks. Drag the top one away.

Other options: `data-set` picks the list (`current` or `past`), `data-limit="12"` shows only the first 12, and `data-href` adds a "See all" link.

**Contact form.** The form doesn't send anything yet. To receive messages, create a free form at formspree.io and paste its address into `contact.html` as `data-endpoint="https://formspree.io/f/xxxxxx"`.

**Instagram.** The links point to instagram.com. Replace them with your handle in the menu and footer of each page.

## Flavours

Each look has a flavour, the colour of its mochi: matcha, sakura, mango, ube, black sesame, vanilla or kinako. The look in the middle of the screen sets the colours of the page, and the site fades to that colour.

## Motion and accessibility

- The hero slideshow has a Pause button. It starts paused for people who've asked for reduced motion.
- Pages fade into each other. Browsers without that support just load normally.
- The lightbox morphs the photo into full screen in current Chrome, Edge and Safari. Other browsers fade it.
- Everything respects the reduce-motion setting.

## Browsers

Works in current Chrome, Safari, Edge and Firefox. The galleries need JavaScript.
