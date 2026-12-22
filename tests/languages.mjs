// The languages the site offers, so that the checks follow show.telugu.
import { readFile } from "node:fs/promises";

const settings = await readFile(
  new URL("../src/config/demo.ts", import.meta.url),
  "utf8",
);
export const telugu = /^\s*telugu: true,/m.test(settings);
export const languages = telugu ? ["en", "te"] : ["en"];
