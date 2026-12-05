import { EVAL_CASES_PART_1, type LabelledEvalCase } from "./evalDatasetPart1.js";
import { EVAL_CASES_PART_2 } from "./evalDatasetPart2.js";
import { SIMULATE_NIGHT_FEED } from "./simulateWaves.js";

export const EVAL_DATASET_VERSION = "crisissense-eval-v2.0" as const;
export type { LabelledEvalCase };

export const LABELLED_TEST_SET: LabelledEvalCase[] = [...EVAL_CASES_PART_1, ...EVAL_CASES_PART_2];

export { SIMULATE_NIGHT_FEED };
