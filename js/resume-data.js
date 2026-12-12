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
    { group: "Microsoft", items: ["Python", "Excel", "Power Point", "Word"] }
    ],

  // Shown on the Hobbies and Languages floors
  hobbies: ["Drawing", "Reading", "Art appreciation", "Exploring world cultures and countries"],
  languages: ["English", "Russian", "Turkish"],

  // Shown by "experience", newest first
  experience: [
   { years: "2024", role: "Those who claim to possess more knowledge and ability than they actually have always end up defeated.” An article published in the book “We Learned to Love the Motherland from You”, a publication dedicated to the 100th anniversary of Heydar Aliyev.", place: "Local School" },
    // { years: "[Years]", role: "[Role]", place: "[Place]" },
  ],

  // Shown by "certs"
  certifications: [
    { name: "Mathematics olympiad Winner", issuer: "2022" },
    { name: "Physics olympiad Winner", issuer: "2023" },
    { name: "Essay Competition - 2nd Place", issuer: "2024" },
  ],
};
