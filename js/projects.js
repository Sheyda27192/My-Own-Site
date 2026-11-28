/* ==========================================================================
   Project data
   Edit this array to add, remove or change projects. The Projects page
   builds its cards and detail views from it (see project-cards.js).

   Fields:
     id        unique short name, no spaces
     title     card heading
     summary   1–2 sentences shown on the card
     details   longer text shown in the detail view (array = paragraphs)
     image     path to screenshot/photo
     imageAlt  what the image shows (for screen readers)
     tags      optional list of tools/topics
     link      optional { label, url } shown in the detail view
   ========================================================================== */

const PROJECTS = [
  {
    id: "project-1",
    title: "Project 1: [title]",
    summary: "[your description]",
    details: ["[More about this project: what you did, how, what you learned]"],
    image: "assets/images/project1.png",
    imageAlt: "[Screenshot of Project 1]",
    tags: [],
  },
  {
    id: "hour-of-code",
    title: "Hour of Code",
    summary: "[your description]",
    details: ["[More about this project: what you did, how, what you learned]"],
    image: "assets/images/hourofcode.png",
    imageAlt: "[Screenshot from Hour of Code]",
    tags: [],
  },
  {
    id: "robotics",
    title: "Robotics",
    summary: "[your description]",
    details: ["[More about this project: what you did, how, what you learned]"],
    image: "assets/images/robotics.png",
    imageAlt: "[Photo of the robot]",
    tags: [],
  },

  /* Optional 4th project: remove the comment markers and fill in.
  {
    id: "my-project",
    title: "[your own project]",
    summary: "[your description]",
    details: ["[More details]"],
    image: "assets/images/my-project.png",
    imageAlt: "[What the image shows]",
    tags: [],
    link: { label: "View on GitHub", url: "https://github.com/[username]/[repo]" },
  },
  */
];
