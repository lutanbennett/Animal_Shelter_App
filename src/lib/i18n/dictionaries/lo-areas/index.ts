import medical from "./medical";
import medical2 from "./medical2";
import residents from "./residents";

// Every area file is a flat map of dotted en.ts paths to Lao text. A machine draft; no Lao speaker has read it.
export const loFlat: Record<string, string> = { ...medical, ...medical2, ...residents };
