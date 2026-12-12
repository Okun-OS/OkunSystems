import { DATENBANK_ENGINE } from "./datenbank";
import { DATENLABOR_ENGINE } from "./datenlabor";
import { MAPPE_ENGINE } from "./mappe";
import { MATRIX_ENGINE } from "./matrix";
import { MOTION_ENGINE } from "./motion";
import { PROMPT_ENGINE } from "./prompt";
import { PROMPTTEST_ENGINE } from "./prompttest";
import { RECHNER_ENGINE } from "./rechner";
import { LLM_ENGINE } from "./sprachmodell";
import { SZENARIO_ENGINE } from "./szenario";
import { TESTLABOR_ENGINE } from "./testlabor";
import { VERGLEICH_ENGINE } from "./vergleich";
import { VORLAGEN_ENGINE } from "./vorlagenwerk";
import { WORKFLOW_ENGINE } from "./workflow";

/** Die Version jeder Engine. Ein gespeicherter Stand wird nur von der Version gelesen, die ihn schrieb. */
export const ENGINEVERSION = {
  motion: MOTION_ENGINE,
  "prompt-studio": PROMPT_ENGINE,
  "workflow-lab": WORKFLOW_ENGINE,
  "prompt-test": PROMPTTEST_ENGINE,
  "llm-explorer": LLM_ENGINE,
  vorlagen: VORLAGEN_ENGINE,
  rechner: RECHNER_ENGINE,
  matrix: MATRIX_ENGINE,
  workspace: MAPPE_ENGINE,
  szenario: SZENARIO_ENGINE,
  datenlabor: DATENLABOR_ENGINE,
  testlabor: TESTLABOR_ENGINE,
  datenbank: DATENBANK_ENGINE,
  vergleich: VERGLEICH_ENGINE,
} as const;
