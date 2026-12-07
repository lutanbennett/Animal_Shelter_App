// The app's tag font, opened for Node (the script and tests). Same bytes as the browser press, so same artwork.
import * as fontkit from "fontkit";
import { NOTO_SANS_THAI_REGULAR } from "../../src/lib/archive/fonts/noto-sans-thai-regular.ts";

export const loadNameFont = () => fontkit.create(Buffer.from(NOTO_SANS_THAI_REGULAR.split(",")[1], "base64"));
