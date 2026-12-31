import rest, { restFns } from "./rest";
import ops, { opsFns } from "./ops";
import admin11 from "./admin11";
import files, { filesFns } from "./files";
import social, { socialFns } from "./social";
import giving, { givingFns } from "./giving";
import residents2, { residents2Fns } from "./residents2";
import app, { appFns } from "./app";
import core, { coreFns } from "./core";
import public2, { public2Fns } from "./public2";
import public1, { public1Fns } from "./public1";
import admin10 from "./admin10";
import admin9, { admin9Fns } from "./admin9";
import admin8, { admin8Fns } from "./admin8";
import admin7, { admin7Fns } from "./admin7";
import admin6, { admin6Fns } from "./admin6";
import admin5, { admin5Fns } from "./admin5";
import admin4, { admin4Fns } from "./admin4";
import admin3, { admin3Fns } from "./admin3";
import admin2, { admin2Fns } from "./admin2";
import admin1, { admin1Fns } from "./admin1";
import management, { managementFns } from "./management";
import maintenance, { maintenanceFns } from "./maintenance";
import intake, { intakeFns } from "./intake";
import bills, { billsFns } from "./bills";
import medical from "./medical";
import medical2, { medical2Fns } from "./medical2";
import residents from "./residents";

// Every area file is a flat map of dotted en.ts paths to Lao text. A machine draft; no Lao speaker has read it.
export const loFlat: Record<string, string> = { ...medical, ...medical2, ...residents, ...bills, ...intake, ...maintenance, ...management, ...admin1, ...admin2, ...admin3, ...admin4, ...admin5, ...admin6, ...admin7, ...admin8, ...admin9, ...admin10, ...public1, ...public2, ...core, ...app, ...residents2, ...giving, ...social, ...files, ...admin11, ...ops, ...rest };
// Strings that are functions in en.ts (they take a name or a count). Same dotted paths; same arguments as the English.
export const loFns: Record<string, (...a: never[]) => string> = { ...billsFns, ...medical2Fns, ...intakeFns, ...maintenanceFns, ...managementFns, ...admin1Fns, ...admin2Fns, ...admin3Fns, ...admin4Fns, ...admin5Fns, ...admin6Fns, ...admin7Fns, ...admin8Fns, ...admin9Fns, ...public1Fns, ...public2Fns, ...coreFns, ...appFns, ...residents2Fns, ...givingFns, ...socialFns, ...filesFns, ...opsFns, ...restFns };
