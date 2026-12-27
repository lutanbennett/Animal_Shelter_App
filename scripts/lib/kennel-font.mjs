// The app's tag font, opened for Node (the script and tests). Same bytes as the browser press, so same artwork.
import { readFileSync } from "node:fs";
import * as fontkit from "fontkit";

export const loadNameFont = () => fontkit.create(readFileSync(new URL("../../public/fonts/pdf/NotoSansThai-Regular.ttf", import.meta.url)));
