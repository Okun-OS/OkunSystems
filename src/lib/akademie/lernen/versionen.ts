import { MOTION_ENGINE } from "./motion";
import { PROMPT_ENGINE } from "./prompt";
import { WORKFLOW_ENGINE } from "./workflow";

/** Die Version jeder Engine. Ein gespeicherter Stand wird nur von der Version gelesen, die ihn schrieb. */
export const ENGINEVERSION = {
  motion: MOTION_ENGINE,
  "prompt-studio": PROMPT_ENGINE,
  "workflow-lab": WORKFLOW_ENGINE,
} as const;
