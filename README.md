# Personal Portfolio Website

My personal portfolio website, built for the **SITE 1101: Principles of Information Systems** individual project.
It introduces who I am, my background and my projects, and includes two interactive, game-style ways to
explore my resume: a terminal **Resume Game** and a 3D **Resume Tower**.

**Live site:** https://[username].github.io

## Pages

| Page | File | What's on it |
| --- | --- | --- |
| Home | `index.html` | Profile photo, name, title, short intro, links to About and Projects |
| About | `about.html` | Background, skills, experience & activities, certifications, and the 3D **Resume Tower** game at the bottom |
| Projects | `projects.html` | Project cards (Project 1, Hour of Code, Robotics); click a card for details |
| Resume Game | `game.html` | Interactive resume in a terminal: type or tap commands to unlock achievements |

Every page shares the same navbar (with a hamburger menu on phones) and footer with a link to this repository.

## Features

- **Shared components:** the navbar and footer are defined once and injected into every page.
- **Data-driven content:** project cards and both games are built from the same data files, so each piece of
  content is written only once.
- **Project details:** clicking a project card opens a detail view in a native `<dialog>`.
- **Resume Game (terminal):** commands open resume sections, unlock achievements and earn XP, with a rank,
  progress bar, command history (↑/↓), Tab completion and a secret command after all six achievements.
  Every visit or page reload starts a fresh game; progress is intentionally not saved.
- **Resume Tower (3D):** a short interactive story through a hotel whose floors are resume sections
  (see below).
- **Responsive and accessible:** works on phones, uses semantic HTML, ARIA labels, keyboard support and respects
  `prefers-reduced-motion`.
- **Graceful fallbacks:** a missing profile photo shows initials, missing project images show a placeholder, and
  if WebGL or Three.js is unavailable the 3D game shows a link to the terminal game instead.

## Resume Tower (About page)

A 3D game at the bottom of the About page. Click the game, then press **Space** (or tap on a phone) to move the
story forward one step at a time:

1. **Outside:** a sunny plaza in front of a modern glass hotel with "Sheyda's Resume" on the roof, with trees,
   flowers, benches, street lamps, flags, a fountain, a street with parked cars, a city skyline, clouds, flying
   birds and people walking by. The girl walks a short distance to the entrance and the doorman greets her.
2. **Inside:** she enters the lobby (marble floor, chandelier, reception desk, lounge). The receptionist, the
   guests and the bellboy turn towards her, wave and say hello in speech bubbles.
3. **Elevator:** she walks to the elevator, gets in and turns to the button panel. Next to each floor number is
   a resume section.
4. **Floors:** each press rides one floor up. The doors open on a corridor showing the floor's name, and a card
   shows that section's content:

   | Floor | Section |
   | --- | --- |
   | 1 | Lobby |
   | 2 | Who am I |
   | 3 | Skills |
   | 4 | Experience |
   | 5 | Projects |
   | 6 | Certifications |
   | 7 | Contact |

5. **Finale:** on the top floor the view moves outside, the sky turns to sunset, the windows light up and
   fireworks burst over the roof. A **Play again** button restarts the tour.

The game pauses automatically when it is scrolled off screen. The building name is set in one place: the
`SIGN_TEXT` constant at the top of `js/tower-game.js`.

## Folder structure

```
.
├── index.html            # Home page
├── about.html            # About page (includes the Resume Tower game)
├── projects.html         # Projects page
├── game.html             # Interactive terminal resume game
├── css/
│   ├── style.css         # Entry point: imports all other stylesheets
│   ├── base.css          # Colors, fonts, reset, shared buttons
│   ├── layout.css        # Page layout and shared page wrapper
│   ├── components.css    # Navbar (with mobile hamburger menu) and footer
│   ├── home.css          # Home page styles
│   ├── about.css         # About page styles
│   ├── tower.css         # Resume Tower overlays: prompt, speech bubbles, section card
│   ├── projects.css      # Project cards and detail dialog
│   └── game.css          # Resume game: terminal, achievements panel
├── js/
│   ├── components.js     # Builds the shared navbar and footer; site name and links (SITE)
│   ├── main.js           # Page behavior (e.g. profile photo fallback)
│   ├── projects.js       # Project data (PROJECTS): used by the Projects page and both games
│   ├── project-cards.js  # Renders project cards and the detail dialog
│   ├── resume-data.js    # Resume data (RESUME): skills, experience, certifications
│   ├── game.js           # Resume Game logic
│   └── tower-game.js     # Resume Tower: 3D scenes, people, elevator and story
└── assets/
    └── images/           # Profile photo, project screenshots, favicon
```

**How the code is organized**

- The navbar and footer are written once in `js/components.js` and added to every page by JavaScript, so there is
  no copy-pasted HTML.
- Each page has its own stylesheet; `css/style.css` is the only stylesheet the pages link to.
- Content is kept separate from code. To change the content, edit only these files:
  - `js/components.js` → `SITE`: name, GitHub and LinkedIn links
  - `js/resume-data.js` → `RESUME`: title, short bio, skills, experience, certifications
  - `js/projects.js` → `PROJECTS`: add a project by adding one object to the array
- `js/tower-game.js` is wrapped in a function so it adds nothing to the global scope. It is split into clear
  sections: helpers and textures, animation tweens, people, the outside scene, the inside scene, camera, overlay UI
  and the story steps (one function per Space press).

## Technologies used

- **HTML5**: page structure, native `<dialog>` for project details
- **CSS3**: custom properties (variables), Flexbox, Grid, media queries for mobile, animations
- **JavaScript (vanilla)**: shared components, data-driven project cards, the Resume Game and the Resume Tower story
- **Three.js r128** (loaded from cdnjs): the only library, used just for the 3D Resume Tower. The scenery is built
  from simple shapes and textures drawn in code, so there are no 3D model or image files to download.
- **Git & GitHub**: version control
- **GitHub Pages**: hosting
- **VS Code + AI assistant (Claude Code)**: development

## Run locally

No build step or installation needed.

1. Clone the repository:
   ```bash
   git clone https://github.com/[username]/[username].github.io.git
   cd [username].github.io
   ```
2. Open `index.html` in a browser, **or** (recommended) use the **Live Server** extension in VS Code:
   right-click `index.html` → **Open with Live Server**. The page reloads automatically when you save a file.

The Resume Tower needs an internet connection the first time, to load Three.js from the CDN.

## Resume Game commands

`help`, `whoami`, `skills`, `experience`, `projects`, `open <number>`, `certs`, `contact`, `ls`, `clear`, `reset`.
Unlock all six achievements to discover the secret command.
