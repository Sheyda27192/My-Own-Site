# Personal Portfolio Website

My personal portfolio website, built for the **SITE 1101: Principles of Information Systems** individual project.
It introduces who I am, my background and my projects, has a blog with photos and videos, and includes a 3D
**Resume Tower** game for exploring my resume.

**Live site:** https://sheyda27192.github.io/My-Own-Site/

## Pages

| Page | File | What's on it |
| --- | --- | --- |
| Home | `index.html` | Profile photo, name, title, short intro, links to About and Projects, and an interactive Fourier series animation |
| About | `about.html` | The 3D **Resume Tower** game, then background, skills, experience & activities and certifications |
| Projects | `projects.html` | Project cards: Construction of gates (image), Hour of Code and Robotics (YouTube videos); click a card for details |
| Blog | `blog.html` | A gallery of posts mixing photos, videos and YouTube videos; each post has a title, a description and its media |

Every page shares the same navbar (Home, About, Projects, Blog, with a hamburger menu on phones) and footer
(a David Hilbert quote and links to this repository, my LinkedIn and the live site).

## Features

- **Shared components:** the navbar and footer are defined once and injected into every page.
- **Data-driven content:** project cards, blog posts and the Resume Tower are built from data files, so each
  piece of content is written only once.
- **Images, videos and YouTube:** a project or blog post has one `media` value. The site detects its type by
  itself: a YouTube link becomes an embedded player (with the video's thumbnail on the card), a `.mp4`/`.webm`
  file becomes a video player, and anything else is shown as an image.
- **Detail pop-up:** clicking a project or blog card opens a native `<dialog>` with the full media and text.
  Images are never cropped, the pop-up always fits the screen (only its inside scrolls), and closing it stops
  any playing video. Close with ×, Escape or a click outside. YouTube items also get a **Watch on YouTube**
  button.
- **Blog gallery:** photos and videos sit in a grid where every card has the same size, so the gallery stays tidy
  whatever the shape of the original image.
- **Fourier animation (Home):** rotating circles that add up to a square, sawtooth or triangle wave, with a slider
  for the number of terms.
- **Resume Tower (3D):** a short interactive story through a hotel whose floors are resume sections
  (see below).
- **Responsive and accessible:** works on phones, uses semantic HTML, ARIA labels, keyboard support and respects
  `prefers-reduced-motion`.
- **Graceful fallbacks:** a missing profile photo shows initials, missing images or videos show a coloured
  placeholder, a YouTube video that can't be embedded shows its thumbnail with a link to YouTube, and if WebGL
  or Three.js is unavailable the 3D game shows a short message instead.

## Resume Tower (About page)

A 3D game at the top of the About page. Click the game, then press **Space** (or tap on a phone) to move the
story forward one step at a time:

1. **Outside:** a sunny plaza in front of a modern glass hotel with "Sheyda's Resume" on the roof, with trees,
   flowers, benches, street lamps, flags, a fountain, a street with parked cars, a city skyline, clouds, flying
   birds and people walking by. The girl, with glasses and a suitcase, waves, then walks to the entrance, where the
   doorman greets her.
2. **Inside:** she enters the lobby (marble floor, chandelier, reception desk, lounge). The receptionist, the
   guests and the bellboy turn towards her, wave and say hello in speech bubbles.
3. **Check-in:** she goes to the reception, the receptionist registers her and gives her the key to room 901.
4. **Luggage:** the bellboy takes her suitcase and puts it on the luggage cart.
5. **Elevator:** she walks to the elevator, gets in and turns to the button panel. Next to each floor number is
   a resume section.
6. **Floors:** each press rides one floor up. The doors open on a corridor showing the floor's name, and a card
   shows that section's content:

   | Floor | Section |
   | --- | --- |
   | 1 | Lobby |
   | 2 | Who am I |
   | 3 | Skills |
   | 4 | Hobbies |
   | 5 | Languages |
   | 6 | Activities |
   | 7 | Projects |
   | 8 | Certifications |
   | 9 | Contact |

7. **Finale:** on the top floor the view moves outside, the sky turns to sunset, the windows light up and
   fireworks burst over the roof. A **Play again** button restarts the tour.

The game pauses automatically when it is scrolled off screen. The building name is set in one place: the
`SIGN_TEXT` constant at the top of `js/tower-game.js`.

## Folder structure

```
.
├── index.html            # Home page
├── about.html            # About page (includes the Resume Tower game)
├── projects.html         # Projects page
├── blog.html             # Blog page: photo and video gallery
├── css/
│   ├── style.css         # Entry point: imports all other stylesheets
│   ├── base.css          # Colors, fonts, reset, shared buttons
│   ├── layout.css        # Page layout and shared page wrapper
│   ├── components.css    # Navbar (with mobile hamburger menu) and footer
│   ├── home.css          # Home page styles
│   ├── about.css         # About page styles
│   ├── tower.css         # Resume Tower overlays: prompt, speech bubbles, section card
│   ├── projects.css      # Project cards and tags
│   ├── media.css         # Shared media previews (image/video/YouTube) and the detail pop-up
│   └── blog.css          # Blog gallery
├── js/
│   ├── components.js     # Builds the shared navbar and footer; site name and links (SITE)
│   ├── main.js           # Page behavior (e.g. profile photo fallback)
│   ├── fourier.js        # Home page Fourier series animation
│   ├── media.js          # Shared: detects image/video/YouTube, builds previews and the pop-up
│   ├── projects.js       # Project data (PROJECTS): used by the Projects page and the Resume Tower
│   ├── project-cards.js  # Renders project cards
│   ├── blog-data.js      # Blog posts (BLOG_POSTS)
│   ├── blog.js           # Renders the blog gallery
│   ├── resume-data.js    # Resume data (RESUME): skills, experience, certifications
│   └── tower-game.js     # Resume Tower: 3D scenes, people, elevator and story
└── assets/
    ├── images/           # Profile photo, project and blog images, favicon
    └── videos/           # Video files for projects and blog posts
```

**How the code is organized**

- The navbar and footer are written once in `js/components.js` and added to every page by JavaScript, so there is
  no copy-pasted HTML.
- Each page has its own stylesheet; `css/style.css` is the only stylesheet the pages link to.
- Content is kept separate from code. To change the content, edit only these files:
  - `js/components.js` → `SITE`: name, GitHub and LinkedIn links
  - `js/resume-data.js` → `RESUME`: title, short bio, skills, experience, certifications
  - `js/projects.js` → `PROJECTS`: add a project by adding one object to the array
  - `js/blog-data.js` → `BLOG_POSTS`: add a post with a title, description and media
- Media is set with one `media` value, for example:
  ```js
  media: "assets/images/robotics.jpg"                    // image
  media: "assets/videos/robotics.mp4"                    // video file
  media: "https://www.youtube.com/watch?v=XXXXXXXXXXX"   // YouTube
  ```
  GitHub rejects files over 100 MB, so long videos are better uploaded to YouTube.
- `js/media.js` is shared by the Projects and Blog pages, so both use the same previews and pop-up.
- `js/tower-game.js` is wrapped in a function so it adds nothing to the global scope. It is split into clear
  sections: helpers and textures, animation tweens, people, the outside scene, the inside scene, camera, overlay UI
  and the story steps (one function per Space press).

## Technologies used

- **HTML5**: page structure, native `<dialog>` for project and blog details, `<video>` and YouTube embeds
- **CSS3**: custom properties (variables), Flexbox, Grid, media queries for mobile, animations
- **JavaScript (vanilla)**: shared components, data-driven project cards and blog gallery, the Fourier animation
  (canvas) and the Resume Tower story
- **Three.js r128** (loaded from cdnjs): the only library, used just for the 3D Resume Tower. The scenery is built
  from simple shapes and textures drawn in code, so there are no 3D model or image files to download.
- **Git & GitHub**: version control
- **GitHub Pages**: hosting
- **VS Code + AI assistant (Claude Code)**: development

## Run locally

No build step or installation needed.

1. Clone the repository:
   ```bash
   git clone https://github.com/Sheyda27192/My-Own-Site.git
   cd My-Own-Site
   ```
2. Open `index.html` in a browser, **or** (recommended) use the **Live Server** extension in VS Code:
   right-click `index.html` → **Open with Live Server**. The page reloads automatically when you save a file.

The Resume Tower needs an internet connection the first time, to load Three.js from the CDN. YouTube videos play
inside the site only with Live Server or on the live site. YouTube refuses to play in a page opened straight
from a file (error 153), so in that case the site shows the video's thumbnail with a link to YouTube instead.
