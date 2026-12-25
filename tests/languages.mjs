// The languages the site offers, so that the checks follow show.telugu
// and mode.
import { readFile } from "node:fs/promises";

const { mode, show } = JSON.parse(
  await readFile(new URL("../data.json", import.meta.url), "utf8"),
);
// A sample sends no replies.
export const demo = mode === "demo";
export const telugu = show.telugu;
export const languages = telugu ? ["en", "te"] : ["en"];
