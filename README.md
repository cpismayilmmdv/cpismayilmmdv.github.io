# Personal Portfolio Website

My personal portfolio website, built for the SITE 1101 class project. It introduces me, my education and qualifications, and the projects I have worked on.

- **Live site:** https://cpismayilmmdv.github.io
- **Repository:** https://github.com/cpismayilmmdv/cpismayilmmdv.github.io

## Pages

| Page | File | Content |
| --- | --- | --- |
| Home | `index.html` | Short introduction, three focus areas (Computer Science & AI, Competitive Programming, Other hobbies) and competitive programming profiles (Codeforces, AtCoder, CSES, Eolymp, oj.uz, USACO) |
| About | `about.html` | Background, Education, Qualifications (NOI, IELTS, olympiad preparation camps), ICPC (semifinal, summer camp and a gallery of six certificates that open in a lightbox), Skills and Activities |
| Projects | `projects.html` | Team project cards: Logic Gates, Hour of Code, Robotics, each with an image, description and video link |

Every page has the same navigation bar (Home, About, Projects, and a light/dark theme switch) and the same footer, which has a GitHub icon linking to this repository.

## Folder structure

```
.
├── index.html            # Home page
├── about.html            # About page
├── projects.html         # Projects page
├── css/
│   └── style.css         # Shared styles (color variables at the top)
├── js/
│   ├── main.js           # Shared behavior: mobile menu, active nav link, footer year
│   ├── theme.js          # Light/dark theme switch, loaded in <head> on every page
│   ├── effects.js        # Section reveal on scroll and theme button animation (every page)
│   ├── cursor.js         # Pointer effect: mouse trail and click/tap ripples (every page)
│   └── lightbox.js       # Certificate lightbox, loaded only on about.html
├── images/
│   ├── profile-placeholder.svg
│   ├── icpc/             # ICPC certificate images (Azerbaijan Qualification and Regional Contest)
│   └── projects/         # Project images (project1.jpg, project2.jpg, project3.jpg)
│       └── project-placeholder.svg
└── README.md
```

## Technologies

- HTML5
- CSS3 (Flexbox, Grid, custom properties, media queries for the responsive layout)
- JavaScript (no frameworks or libraries)
- GitHub Pages for hosting

## Run locally

1. Clone the repository:
   ```
   git clone https://github.com/cpismayilmmdv/cpismayilmmdv.github.io.git
   ```
2. Open `index.html` in a browser, or open the folder in VS Code and use the Live Server extension.

No build step or installation is needed.

## Light/dark theme

The theme button in the navigation bar switches between a light and a dark color scheme. `js/theme.js` follows the visitor's system setting until they choose a theme, then remembers the choice in `localStorage`. It runs in `<head>`, so the theme is applied before the page is drawn. The dark colors are set in `css/style.css` by overriding the color variables under `[data-theme="dark"]`.

The two themes have their own style: the light theme is a warm "notebook" look (paper-white background with a faint grid, indigo and coral accents, round cards), and the dark theme is a "terminal" look (near-black background with a dot grid, cyan and green accents, monospace labels and section titles, sharper cards).

## Interaction effects

Navigation links get an animated underline, cards lift with a warm shadow (light) or a cyan glow (dark), buttons have a small press effect, and the theme button spins when clicked. `js/effects.js` fades headings and cards in as they scroll into view; without JavaScript everything is shown normally. All movement is turned off for visitors who prefer reduced motion.

`js/cursor.js` adds a subtle pointer effect on a full-screen canvas that never blocks clicks: with a mouse, a short fading trail and a ripple on each click (and a slow ripple when the pointer pauses); on touch devices, one ripple per tap. Its colors follow the theme, and it is off for visitors who prefer reduced motion.

## ICPC certificate lightbox

On the About page, each certificate in the ICPC section is a link to its full-size image in `images/icpc/`. `js/lightbox.js` opens it in a lightbox instead, with previous/next buttons, a close button, the arrow keys, Escape, a click on the dark background, and swiping on touch screens. Without JavaScript, the links still open the images.

## Adding a project

In `projects.html`, copy one `<article class="card project-card">` block and paste it at the end of the grid. Change the title, description, links and image (put it in `images/projects/` with a lowercase name and no spaces; if the file is missing, the placeholder is shown instead). The `details` list is optional, and the `card-actions` area can hold any buttons, for example "View live site" and "View repository".
