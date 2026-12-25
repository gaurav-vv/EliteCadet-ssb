import { DIAGNOSTIC_V1 } from "./diagnostic.js";
import { GENERAL_RESPONSE_V1 } from "./general-response.js";
import { INTERVIEW_V1 } from "./interview.js";
import { GTO_GD_V1, GTO_GPE_V1 } from "./gto.js";
import { LECTURETTE_V1 } from "./lecturette.js";
import { PSYCHOLOGY_RUBRICS } from "./psychology.js";
import type { Rubric } from "./types.js";

const ALL: Rubric[] = [GENERAL_RESPONSE_V1, ...PSYCHOLOGY_RUBRICS, INTERVIEW_V1, DIAGNOSTIC_V1, LECTURETTE_V1, GTO_GPE_V1, GTO_GD_V1];

export function getRubric(id: string, version: number): Rubric | undefined {
  return ALL.find((r) => r.id === id && r.version === version);
}

export function listRubrics(): readonly Rubric[] {
  return ALL;
}
