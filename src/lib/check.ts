import schema from "@/config/data.schema.json";
import type { Details } from "@/config/types";

// The parts of JSON Schema that data.schema.json uses.
type Rule = {
  $ref?: string;
  type?: string;
  enum?: string[];
  properties?: Record<string, Rule>;
  required?: string[];
  items?: Rule;
  minItems?: number;
  pattern?: string;
  patternErrorMessage?: string;
  minimum?: number;
  maximum?: number;
};
const definitions = schema.definitions as Record<string, Rule>;
const kinds: Record<string, string> = {
  object: "a group in { }",
  array: "a list in [ ]",
  string: 'text in " "',
  integer: "a whole number",
  number: "a number",
  boolean: "true or false",
};
const isKind = (value: unknown, kind: string) =>
  kind === "array"
    ? Array.isArray(value)
    : kind === "object"
      ? !!value && typeof value === "object" && !Array.isArray(value)
      : kind === "integer"
        ? Number.isInteger(value)
        : typeof value === kind;

function shape(value: unknown, given: Rule, path: string): string[] {
  const rule: Rule = given.$ref
    ? definitions[given.$ref.split("/").pop()!]
    : given;
  const at = path || "data.json";
  if (rule.enum)
    return rule.enum.includes(value as string)
      ? []
      : [at + " must be one of " + rule.enum.join(", ")];
  if (rule.type && !isKind(value, rule.type))
    return [at + " must be " + kinds[rule.type]];
  if (typeof value === "string") {
    if (!value.trim()) return [at + " is empty"];
    if (rule.pattern && !new RegExp(rule.pattern).test(value))
      return [at + " " + rule.patternErrorMessage];
  }
  if (typeof value === "number") {
    const { minimum = -Infinity, maximum = Infinity } = rule;
    if (value < minimum) return [at + " must be at least " + minimum];
    if (value > maximum) return [at + " must be at most " + maximum];
  }
  if (Array.isArray(value)) {
    // Only a face has a fixed length.
    if (rule.minItems && value.length !== rule.minItems)
      return [at + " needs " + rule.minItems + " numbers"];
    return value.flatMap((item, k) =>
      shape(item, rule.items!, path + " #" + (k + 1)),
    );
  }
  if (rule.properties) {
    const name = (key: string) => (path ? path + "." : "") + key;
    const group = value as Record<string, unknown>;
    return [
      ...rule
        .required!.filter((key) => !(key in group))
        .map((key) => name(key) + " is missing"),
      ...Object.entries(group).flatMap(([key, child]) =>
        Object.hasOwn(rule.properties!, key)
          ? shape(child, rule.properties![key], name(key))
          : [name(key) + " is not a known detail. Check its spelling"],
      ),
    ];
  }
  return [];
}

// What the shape alone can't tell: details that must agree with each other.
function sense(i: Details): string[] {
  const found: string[] = [];
  let day: Intl.DateTimeFormat;
  try {
    day = new Intl.DateTimeFormat("en", { timeZone: i.zone });
  } catch {
    return ["zone is not a time zone. Use one such as Asia/Kolkata"];
  }
  const events = i.events ?? [];
  const times: [string, string | undefined][] = [
    ["wedding", i.wedding],
    ["arrival", i.arrival],
    ...events.map((e, k): [string, string | undefined] => [
      "events #" + (k + 1) + ".start",
      e.start,
    ]),
  ];
  for (const [path, time] of times)
    if (time && !Number.isFinite(Date.parse(time)))
      found.push(path + " is not a real date and time: " + time);
  if (found.length) return found;
  if (
    i.arrival &&
    (Date.parse(i.arrival) > Date.parse(i.wedding) ||
      day.format(new Date(i.arrival)) !== day.format(new Date(i.wedding)))
  )
    found.push("arrival must be on the wedding day, by the Muhurtham");
  events.forEach((e, k) => {
    const at = "events #" + (k + 1);
    if (!e.start && !e.ceremony) found.push(at + ".start is missing");
    if (e.start && e.ceremony && Date.parse(e.start) !== Date.parse(i.wedding))
      found.push(at + ".start must be the same time as wedding, or left out");
    if (e.venue.map && !e.venue.address)
      found.push(
        at + ".venue.address is missing. A place with its own map needs it",
      );
  });
  if (i.show.reply && i.reply && i.mode === "production") {
    const whatsapp = i.reply.whatsapp?.replaceAll(" ", "");
    if (/0{10}$/.test(whatsapp ?? ""))
      found.push("reply.whatsapp still has the zeros. Put in the real number");
    if (
      !whatsapp &&
      (!process.env.REPLY_ENDPOINT?.startsWith("https://") ||
        !process.env.REPLY_SECRET ||
        !process.env.SITE_URL?.startsWith("https://"))
    )
      found.push(
        "reply.whatsapp is missing. Add it, or configure SITE_URL, REPLY_ENDPOINT and REPLY_SECRET for live replies, or turn off show.reply",
      );
  }
  return found;
}

// Everything to put right in data.json, in plain words. "events #2" is the
// second one in the list.
export function problems(data: unknown): string[] {
  const found = shape(data, schema as Rule, "");
  return found.length ? found : sense(data as Details);
}
export const report = (found: string[]) =>
  "Please check data.json:\n" + found.map((line) => "- " + line).join("\n");
export function validate(data: unknown) {
  const found = problems(data);
  if (found.length) throw Error(report(found));
}
