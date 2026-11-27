// All the problems beyond the first five in seed-data.ts.
import { basics } from "./basics.js";
import { dynamic } from "./dynamic.js";
import { graphs } from "./graphs.js";
import type { Problem } from "./kit.js";
import { ordered } from "./ordered.js";
import { trees } from "./trees.js";
import { windows } from "./windows.js";

export const problems: Problem[] = [...basics, ...windows, ...ordered, ...trees, ...graphs, ...dynamic];
