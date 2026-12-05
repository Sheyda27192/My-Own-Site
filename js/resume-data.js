/* ==========================================================================
   Resume data used by the Resume Tower game on the About page.
   Projects are not repeated here: the game reads PROJECTS from projects.js.
   Name and links come from SITE in components.js.
   ========================================================================== */

const RESUME = {
  title: "Mathematician",

  // Shown by the "whoami" command: 1–3 short lines in your own words
  whoami: ["I am a first year math student at ADA University.", "I am a problem solver."],

  // Shown by "skills" as a tree: one group per area
  skills: [
    { group: "Microsoft", items: ["Excel", "Power Point", "Word"] }
    ],

  // Shown by "experience", newest first
  experience: [
   // { years: "[Years]", role: "[Role]", place: "[Place]" },
    // { years: "[Years]", role: "[Role]", place: "[Place]" },
  ],

  // Shown by "certs"
  certifications: [
    { name: "Mathematics olympiad", issuer: "2022" },
    { name: "Physics olympiad", issuer: "2023" },
  ],
};
