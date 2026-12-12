// The agents the context demo can show, each with the same shape: kinds of context, participants, phases, the
// prompt, the steps, the window size, the example project's files, the texts of the blocks, and the file states.
import { ACTORS, KINDS, PHASES, PROMPT, STEPS, WINDOW } from "./contextDemo.js";
import { FILES, STATE_NOTES, STATES, TEXTS } from "./contextDemoFiles.js";
import * as OPENCODE from "./contextDemoOpenCode.js";

export const PLATFORMS = {
  claude: { id: "claude", name: "Claude Code", KINDS, ACTORS, PHASES, PROMPT, STEPS, WINDOW, FILES, TEXTS, STATES, STATE_NOTES },
  opencode: { id: "opencode", name: "OpenCode", ...OPENCODE },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS);
