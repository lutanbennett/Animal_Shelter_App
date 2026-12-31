import "server-only";
import { cache } from "react";
import { checkDriveConnection } from "./drive";

/** One Drive check per request: Admin's Home needs it for the broken-Drive notice and for the getting-started step. */
export const checkDriveOnce = cache(checkDriveConnection);
