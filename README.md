# Personal Portfolio Website

My personal portfolio website, built for the SITE 1101 class project. It introduces me, my education and qualifications, and the projects I have worked on.

- **Live site:** https://cpismayilmmdv.github.io
- **Repository:** https://github.com/cpismayilmmdv/cpismayilmmdv.github.io

## Pages

| Page | File | Content |
| --- | --- | --- |
| Home | `index.html` | Short introduction, three focus areas (Computer Science & AI, Competitive Programming, Other hobbies) and competitive programming profiles (Codeforces, AtCoder, CSES, Eolymp, oj.uz, USACO) |
| About | `about.html` | Background, Education, Qualifications (NOI, ICPC, IELTS), Skills and Activities |
| Projects | `projects.html` | Team project cards: Logic Gates, Hour of Code, Robotics, each with an image, description and video link |

Every page has the same navigation bar (Home, About, Projects) and the same footer, which has a GitHub icon linking to this repository.

## Folder structure

```
.
├── index.html            # Home page
├── about.html            # About page
├── projects.html         # Projects page
├── css/
│   └── style.css         # Shared styles (color variables at the top)
├── js/
│   └── main.js           # Shared behavior: mobile menu, active nav link, footer year
├── images/
│   ├── profile-placeholder.svg
│   └── projects/         # Project images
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

## Adding a project

In `projects.html`, copy one `<article class="card project-card">` block and paste it at the end of the grid. Change the title, description, links and image (put it in `images/projects/` with a lowercase name and no spaces; if the file is missing, the placeholder is shown instead). The `details` list is optional, and the `card-actions` area can hold any buttons, for example "View live site" and "View repository".
