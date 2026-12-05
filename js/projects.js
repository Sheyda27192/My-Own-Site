/* ==========================================================================
   Project data
   Edit this array to add, remove or change projects. The Projects page
   builds its cards and detail views from it (see project-cards.js).

   Fields:
     id        unique short name, no spaces
     title     card heading
     summary   1–2 sentences shown on the card
     details   longer text shown in the detail view (array = paragraphs)
     media     ONE of these (the type is detected automatically):
                 image:    "assets/images/photo.jpg"
                 video:    "assets/videos/clip.mp4"
                 YouTube:  "https://www.youtube.com/watch?v=XXXXXXXXXXX"
     alt       what the image/video shows (for screen readers)
     tags      optional list of tools/topics
     link      optional { label, url } shown in the detail view
   ========================================================================== */

const PROJECTS = [
  {
    id: "project-1",
    title: "Construction of gates",
    summary: "Consruction of AND, OR, NOT gates",
    details: "A Time Travel Story-Team 14",
    media: "https://youtu.be/4vTzn4rwM-o?si=d7J0AODqe8FJ_wkG",
    alt: "[Screenshot of Project 1]",
    tags: [],
  },
  {
    id: "hour-of-code",
    title: "Hour of Code",
    summary: "How to play A Bug Arena Game",
    details: ["A Bug Arena"],
    media: "https://youtu.be/-psbb3i_A3Q?si=Y0R6IYifeWr-jCpQ",
    alt: "[Screenshot from Hour of Code]",
    tags: [],
  },
  {
    id: "robotics",
    title: "Robotics",
    summary: "Writing code for a robot to follow a line",
    details: ["The TV Show-Who wants to be a Quintillionaire"],
    media: "https://youtu.be/c2sX61LpjoY?si=RLJt3_nVsGNNYeOz",
    alt: "[Photo of the robot]",
    tags: [],
  },

  /* Optional 4th project: remove the comment markers and fill in.
  {
    id: "my-project",
    title: "[your own project]",
    summary: "[your description]",
    details: ["[More details]"],
    media: "https://www.youtube.com/watch?v=XXXXXXXXXXX",
    alt: "[What the video shows]",
    tags: [],
    link: { label: "View on GitHub", url: "https://github.com/[username]/[repo]" },
  },
  */
];
