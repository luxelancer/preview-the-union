// Checks data.json and its files. Runs by itself before every build.
import { existsSync, readFileSync } from "node:fs";
import { problems, report } from "../src/lib/check";

let found: string[];
try {
  const data = JSON.parse(readFileSync("data.json", "utf8"));
  found = problems(data);
  // Every file it names must be in public.
  JSON.stringify(data, (key, value) => {
    if (
      ["src", "portraitSrc", "label", "shareImage"].includes(key) &&
      typeof value === "string" &&
      value.startsWith("/") &&
      !existsSync("public" + value)
    )
      found.push("there is no file public" + value);
    return value;
  });
} catch (error) {
  found = [
    "it can't be read. Look for a missing comma, quote or bracket. " +
      (error as Error).message,
  ];
}
if (found.length) {
  console.error("\n" + report(found) + "\n");
  process.exitCode = 1;
} else console.log("data.json is complete.");
