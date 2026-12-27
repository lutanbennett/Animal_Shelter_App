import { readPublicBytes } from "./public-bytes";

/** Font files under public/fonts/pdf, as the data URIs @react-pdf's Font.register takes. */
const FILES = {
  notoRegular: "NotoSansThai-Regular.ttf",
  notoBold: "NotoSansThai-Bold.ttf",
  bebas: "BebasNeue-Regular.ttf",
  yellowtail: "Yellowtail-Regular.ttf",
} as const;

const loaded = new Map<string, Promise<string>>();

export function pdfFont(name: keyof typeof FILES): Promise<string> {
  let uri = loaded.get(name);
  if (!uri) {
    uri = readPublicBytes(`/fonts/pdf/${FILES[name]}`).then((b) => `data:font/ttf;base64,${Buffer.from(b).toString("base64")}`);
    uri.catch(() => loaded.delete(name)); // a failed read is tried again next time
    loaded.set(name, uri);
  }
  return uri;
}
