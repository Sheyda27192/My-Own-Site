/* ==========================================================================
   Resume Game: a terminal where each resume section is a command.
   Opening a section for the first time unlocks an achievement and XP.
   Unlock all of them to reveal a secret command.

   Data comes from: SITE (components.js), RESUME (resume-data.js),
   PROJECTS (projects.js). Progress is not saved: every visit or page
   reload starts a fresh game.
   ========================================================================== */

const PROMPT = "guest@portfolio:~$";

const ACHIEVEMENTS = [
  { id: "whoami", label: "Identity Found", icon: "👤", xp: 50 },
  { id: "skills", label: "Skill Tree", icon: "🛠️", xp: 100 },
  { id: "experience", label: "Time Traveler", icon: "🗺️", xp: 100 },
  { id: "projects", label: "Builder", icon: "🚀", xp: 150 },
  { id: "certs", label: "Certified", icon: "📜", xp: 100 },
  { id: "contact", label: "Connected", icon: "📡", xp: 50 },
];

// Rank depends on how many achievements are unlocked (index 0..6)
const RANKS = ["Visitor", "Curious", "Explorer", "Investigator", "Insider", "Almost Hired", "Resume Master"];

const TOTAL_XP = ACHIEVEMENTS.reduce((sum, a) => sum + a.xp, 0);

const state = {
  unlocked: new Set(),
  history: [],
  historyIndex: 0,
};

const els = {};

// Older versions saved progress in the browser; remove it so it can't linger
try {
  localStorage.removeItem("resume-game-progress");
} catch {
  /* storage unavailable: nothing to remove */
}

/* ---- Terminal output helpers ---- */
function print(text = "", className) {
  const line = document.createElement("div");
  line.className = "term-line" + (className ? ` ${className}` : "");
  line.textContent = text;
  els.output.appendChild(line);
  return line;
}

function printLink(label, url, newTab = true) {
  const line = print("  ");
  const link = document.createElement("a");
  link.href = url;
  link.textContent = label;
  if (newTab) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  line.appendChild(link);
}

function printEcho(input) {
  const line = print("", "term-echo");
  const prompt = document.createElement("span");
  prompt.className = "term-prompt";
  prompt.textContent = PROMPT + " ";
  line.append(prompt, input);
}

function scrollToBottom() {
  els.output.scrollTop = els.output.scrollHeight;
}

/* ---- Commands ---- */
const COMMANDS = {
  help: {
    desc: "show available commands",
    run() {
      print("Available commands:", "term-heading");
      Object.entries(COMMANDS)
        .filter(([, cmd]) => !cmd.hidden)
        .forEach(([name, cmd]) => {
          const done = cmd.unlocks && state.unlocked.has(cmd.unlocks) ? " ✓" : "";
          print(`  ${name.padEnd(12)}${cmd.desc}${done}`);
        });
    },
  },

  whoami: {
    desc: "who is this person?",
    unlocks: "whoami",
    run() {
      print(SITE.name, "term-heading");
      print(RESUME.title, "term-accent");
      RESUME.whoami.forEach((text) => print(text));
    },
  },

  skills: {
    desc: "open the skill tree",
    unlocks: "skills",
    run() {
      print("Skill tree", "term-heading");
      RESUME.skills.forEach((group, gi) => {
        const lastGroup = gi === RESUME.skills.length - 1;
        print(`${lastGroup ? "└─" : "├─"} ${group.group}`, "term-accent");
        group.items.forEach((item, ii) => {
          const branch = lastGroup ? "   " : "│  ";
          print(`${branch}${ii === group.items.length - 1 ? "└─" : "├─"} ${item}`);
        });
      });
    },
  },

  experience: {
    desc: "career and activities timeline",
    unlocks: "experience",
    run() {
      print("Experience & activities", "term-heading");
      RESUME.experience.forEach((job) => {
        print(`  ${job.years.padEnd(14)}${job.role} @ ${job.place}`);
      });
    },
  },

  projects: {
    desc: "list my projects",
    unlocks: "projects",
    run() {
      print("Projects", "term-heading");
      PROJECTS.forEach((project, i) => print(`  [${i + 1}] ${project.title}`));
      print("Type 'open <number>' to read one, e.g. open 1", "term-muted");
    },
  },

  open: {
    desc: "read a project: open <number>",
    run(args) {
      const project = PROJECTS[parseInt(args[0], 10) - 1];
      if (!project) {
        print(`Usage: open <1-${PROJECTS.length}>. Type 'projects' to see the list.`, "term-error");
        return;
      }
      print(project.title, "term-heading");
      const details = Array.isArray(project.details) ? project.details : [project.details || project.summary];
      details.forEach((text) => print(text));
      if (project.tags && project.tags.length) print(`Tags: ${project.tags.join(", ")}`, "term-muted");
      if (project.link) printLink(project.link.label, project.link.url);
      printLink("See screenshots on the Projects page →", "projects.html", false);
    },
  },

  certs: {
    desc: "certifications",
    unlocks: "certs",
    run() {
      print("Certifications", "term-heading");
      RESUME.certifications.forEach((cert) => print(`  ✔ ${cert.name}  (${cert.issuer})`));
    },
  },

  contact: {
    desc: "ways to reach me",
    unlocks: "contact",
    run() {
      print("Contact", "term-heading");
      printLink("LinkedIn", SITE.linkedin);
      printLink("GitHub (this website's code)", SITE.githubRepo);
    },
  },

  ls: {
    desc: "list files",
    run() {
      print("whoami.txt  skills.txt  experience.log  projects/  certs.pem  contact.vcf");
      print("(tip: each file is also a command, e.g. type 'skills')", "term-muted");
    },
  },

  cat: {
    desc: "read a file, e.g. cat skills.txt",
    hidden: true,
    run(args) {
      const name = (args[0] || "").replace(/\/$/, "").split(".")[0].toLowerCase();
      if (name && COMMANDS[name] && name !== "cat") {
        runCommandByName(name, []);
      } else {
        print(`cat: ${args[0] || ""}: No such file. Try 'ls'.`, "term-error");
      }
    },
  },

  clear: {
    desc: "clear the screen",
    run() {
      els.output.replaceChildren();
    },
  },

  reset: {
    desc: "reset your achievements",
    run() {
      state.unlocked.clear();
      updateHud();
      print("Progress reset. All achievements are locked again.", "term-muted");
    },
  },

  sudo: {
    desc: "???",
    hidden: true,
    run(args) {
      if (args.join(" ") !== "hire-me") {
        print("Nice try. This incident will be reported. 😉", "term-error");
        return;
      }
      if (state.unlocked.size < ACHIEVEMENTS.length) {
        print(
          `Permission denied: unlock all achievements first (${state.unlocked.size}/${ACHIEVEMENTS.length}).`,
          "term-error"
        );
        return;
      }
      ["   ___________", "  '._==_==_=_.'", "  .-\\:      /-.", " | (|:.     |) |", "  '-|:.     |-'",
        "    \\::.    /", "     '::. .'", "       ) (", "     _.' '._", "    '-------'"].forEach((l) =>
        print(l, "term-success")
      );
      print("Access granted. You explored the whole resume. Thanks for playing!", "term-heading");
      print("Let's talk:", "term-muted");
      printLink("LinkedIn", SITE.linkedin);
      document.querySelector(".terminal").classList.add("celebrate");
    },
  },
};

const ALIASES = { exp: "experience", certifications: "certs", cls: "clear", "?": "help", about: "whoami" };

/* ---- Running commands ---- */
function runCommandByName(name, args) {
  const cmd = COMMANDS[name];
  cmd.run(args);
  if (cmd.unlocks) unlock(cmd.unlocks);
}

function runCommand(raw) {
  const input = raw.trim();
  printEcho(input);

  if (input) {
    state.history.push(input);
    state.historyIndex = state.history.length;

    const [typed, ...args] = input.split(/\s+/);
    const name = ALIASES[typed.toLowerCase()] || typed.toLowerCase();

    if (COMMANDS[name]) {
      runCommandByName(name, args);
      if (name === "clear") return;
    } else {
      print(`command not found: ${typed}. Type 'help' to see what you can do.`, "term-error");
    }
  }

  print("");
  scrollToBottom();
}

/* ---- Achievements & HUD ---- */
function unlock(id) {
  if (state.unlocked.has(id)) return;
  state.unlocked.add(id);

  const achievement = ACHIEVEMENTS.find((a) => a.id === id);
  print(`★ Achievement unlocked: ${achievement.icon} ${achievement.label} (+${achievement.xp} XP)`, "term-success");
  showToast(`${achievement.icon} ${achievement.label} · +${achievement.xp} XP`);
  updateHud();

  if (state.unlocked.size === ACHIEVEMENTS.length) {
    print("All achievements unlocked! A secret command is now available: sudo hire-me", "term-success");
  }
}

function currentXp() {
  return ACHIEVEMENTS.filter((a) => state.unlocked.has(a.id)).reduce((sum, a) => sum + a.xp, 0);
}

function renderHud() {
  ACHIEVEMENTS.forEach((a) => {
    const badge = document.createElement("li");
    badge.className = "badge";
    badge.dataset.id = a.id;
    badge.innerHTML = `<span class="badge-icon" aria-hidden="true"></span><span class="badge-label"></span><span class="badge-hint"></span>`;
    badge.querySelector(".badge-icon").textContent = a.icon;
    badge.querySelector(".badge-label").textContent = a.label;
    badge.querySelector(".badge-hint").textContent = `try: ${a.id}`;
    els.badges.appendChild(badge);
  });

  ["help", ...ACHIEVEMENTS.map((a) => a.id)].forEach((name) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.command = name;
    chip.textContent = name;
    chip.addEventListener("click", () => {
      runCommand(name);
      // Only refocus the input on devices with a mouse, so phones don't pop up the keyboard
      if (window.matchMedia("(pointer: fine)").matches) els.input.focus();
    });
    els.chips.appendChild(chip);
  });

  els.xpBar.setAttribute("aria-valuemax", TOTAL_XP);
  updateHud();
}

function updateHud() {
  const xp = currentXp();
  els.xpFill.style.width = `${(xp / TOTAL_XP) * 100}%`;
  els.xpBar.setAttribute("aria-valuenow", xp);
  els.xpText.textContent = `${xp} / ${TOTAL_XP} XP · ${state.unlocked.size}/${ACHIEVEMENTS.length} achievements`;
  els.rank.textContent = RANKS[state.unlocked.size];

  els.badges.querySelectorAll(".badge").forEach((badge) => {
    const done = state.unlocked.has(badge.dataset.id);
    badge.classList.toggle("unlocked", done);
    badge.setAttribute("aria-label", `${badge.querySelector(".badge-label").textContent}: ${done ? "unlocked" : "locked"}`);
  });

  els.chips.querySelectorAll(".chip").forEach((chip) => {
    chip.classList.toggle("done", state.unlocked.has(chip.dataset.command));
  });
}

let toastTimer;
function showToast(text) {
  els.toast.textContent = text;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2600);
}

/* ---- Keyboard: history (↑/↓) and Tab completion ---- */
function handleKeydown(e) {
  if (e.key === "ArrowUp" && state.history.length) {
    e.preventDefault();
    state.historyIndex = Math.max(0, state.historyIndex - 1);
    els.input.value = state.history[state.historyIndex];
  } else if (e.key === "ArrowDown" && state.history.length) {
    e.preventDefault();
    state.historyIndex = Math.min(state.history.length, state.historyIndex + 1);
    els.input.value = state.history[state.historyIndex] || "";
  } else if (e.key === "Tab") {
    const typed = els.input.value.trim().toLowerCase();
    if (!typed || typed.includes(" ")) return;
    e.preventDefault();
    const matches = Object.keys(COMMANDS).filter((name) => !COMMANDS[name].hidden && name.startsWith(typed));
    if (matches.length === 1) {
      els.input.value = matches[0] + " ";
    } else if (matches.length > 1) {
      print(matches.join("  "), "term-muted");
      scrollToBottom();
    }
  }
}

/* ---- Start ---- */
function printWelcome() {
  print(`Welcome to ${SITE.name}'s interactive resume.`, "term-heading");
  print(`Mission: unlock all ${ACHIEVEMENTS.length} achievements by exploring the sections.`);
  print("Type 'help' to see the commands, or tap the buttons below.", "term-muted");
  print("");
}

function initGame() {
  els.terminal = document.getElementById("terminal");
  if (!els.terminal) return;

  els.output = document.getElementById("terminal-output");
  els.form = document.getElementById("terminal-form");
  els.input = document.getElementById("terminal-input");
  els.chips = document.getElementById("command-chips");
  els.badges = document.getElementById("badge-grid");
  els.rank = document.getElementById("hud-rank");
  els.xpBar = document.getElementById("xp-bar");
  els.xpFill = document.getElementById("xp-fill");
  els.xpText = document.getElementById("xp-text");
  els.toast = document.getElementById("toast");

  renderHud();
  printWelcome();

  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    runCommand(els.input.value);
    els.input.value = "";
  });
  els.input.addEventListener("keydown", handleKeydown);

  // Clicking anywhere in the terminal focuses the input (unless selecting text or clicking a link/button)
  els.output.addEventListener("click", (e) => {
    if (!window.getSelection().toString() && !e.target.closest("a")) els.input.focus();
  });
}

document.addEventListener("DOMContentLoaded", initGame);
