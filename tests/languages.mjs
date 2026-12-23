// The languages the site offers, so that the checks follow show.telugu.
import { readFile } from "node:fs/promises";

const { show } = JSON.parse(
  await readFile(new URL("../data.json", import.meta.url), "utf8"),
);
export const telugu = show.telugu;
export const languages = telugu ? ["en", "te"] : ["en"];
