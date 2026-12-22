import { useRef, useState, type FormEvent } from "react";
import type { Language, Invitation } from "@/config/types";
import { OrbitMonogram } from "./InvitationMotion";

export function RSVP({
  l,
  options,
  first,
  demo,
}: {
  l: Language;
  first: boolean;
  options: NonNullable<Invitation["rsvp"]>;
  demo: boolean;
}) {
  const en = l === "en";
  const [attending, choose] = useState<boolean>();
  const [result, set] = useState<
    "name" | "choice" | "count" | "preview" | "sending" | "saved" | "failed"
  >();
  const token = useRef("");
  const [preview, setPreview] = useState<{ name: string; count: number }>();
  const busy = result === "sending" || result === "saved";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const count = Number(data.get("count"));
    const error = !String(data.get("name") ?? "").trim()
      ? "name"
      : attending &&
          (!Number.isInteger(count) || count < 1 || count > options.limit)
        ? "count"
        : undefined;
    if (attending === undefined) {
      set("choice");
      return;
    }
    if (error)
      form.querySelector<HTMLElement>('[name="' + error + '"]')?.focus();
    if (demo && !error)
      setPreview({ name: String(data.get("name")).trim(), count });
    if (error || demo) {
      set(error ?? "preview");
      return;
    }
    if (busy) return;
    set("sending");
    try {
      token.current ||= crypto.randomUUID();
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: token.current,
          name: data.get("name"),
          message: data.get("message"),
          choice: attending,
          count,
        }),
        signal: AbortSignal.timeout(12000),
      });
      set(response.status === 204 ? "saved" : "failed");
    } catch {
      set("failed");
    }
  }
  const nameField = (
    <label>
      {en ? "Your name" : "మీ పేరు"}
      <input
        autoComplete="name"
        name="name"
        required
        maxLength={100}
        aria-invalid={result === "name"}
        aria-describedby="response"
      />
    </label>
  );
  return (
    <section id="rsvp" className="paper">
      {first ? (
        <>
          <h2>{en ? "Kindly RSVP" : "మీ రాకను తెలియజేయండి"}</h2>
          <p>
            {en
              ? "We’d love to know if you can join us."
              : "మీరు వస్తారో లేదో మాకు తెలియజేయండి."}
          </p>
        </>
      ) : (
        <>
          <p className="label">{en ? "RSVP" : "మీ రాక"}</p>
          <h2 id="question">{en ? "Will you join us?" : "మా పెళ్లికి వస్తారా?"}</h2>
          <p>{options.intro[l]}</p>
        </>
      )}
      <form
        method="post"
        action="/api/rsvp"
        onSubmit={submit}
        noValidate
        onChange={() => {
          token.current = "";
          set(undefined);
        }}
      >
        <fieldset disabled={busy}>
          {first && <div className="reply">{nameField}</div>}
          <fieldset aria-labelledby="question">
            {first && (
              <legend id="question">
                {en ? "Will you attend?" : "మీరు వస్తారా?"}
              </legend>
            )}
            <div>
              {[true, false].map((yes) => (
                <label key={String(yes)}>
                  <input
                    type="radio"
                    name="choice"
                    value={String(yes)}
                    checked={attending === yes}
                    onChange={() => choose(yes)}
                    required
                    aria-describedby="response"
                  />
                  {yes
                    ? en
                      ? "Yes, I’ll be there"
                      : "వస్తాను"
                    : en
                      ? "Sorry, I can’t make it"
                      : "రాలేకపోతున్నాను"}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="reply" hidden={!first && attending === undefined}>
            {!first && (
              <p className="reply-note" aria-live="polite">
                {attending
                  ? en
                    ? "We can’t wait to see you!"
                    : "మీ రాక మాకెంతో సంతోషం!"
                  : en
                    ? "We’ll miss you. We’d still love a note from you."
                    : "మీరు రాలేకపోయినా మీ ఆశీస్సులు మాకు ఎంతో విలువైనవి."}
              </p>
            )}
            {!first && nameField}
            {attending && (
              <label>
                {en ? "Guests including you" : "మీతో కలిపి మొత్తం అతిథులు"}
                <select name="count">
                  {Array.from({ length: options.limit }, (_, j) => (
                    <option key={j}>{j + 1}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              {en
                ? first
                  ? "Message (optional)"
                  : "A note for us (optional)"
                : "సందేశం (ఐచ్ఛికం)"}
              <textarea name="message" maxLength={500} rows={2} />
            </label>
          </div>
        </fieldset>
        {demo && (
          <p className="demo">
            {en
              ? "Demo only. Your reply won’t be saved or sent."
              : "ఇది నమూనా మాత్రమే. మీ సమాధానాన్ని భద్రపరచము లేదా పంపము."}
          </p>
        )}
        <button
          hidden={!first && attending === undefined}
          className="btn"
          disabled={busy || result === "preview"}
        >
          {demo
            ? en
              ? first
                ? "Check my RSVP"
                : "Preview my reply"
              : "సమాధానాన్ని సరిచూడండి"
            : result === "sending"
              ? en
                ? "Sending…"
                : "పంపుతున్నాం…"
              : en
                ? "Send my reply"
                : "సమాధానం పంపండి"}
        </button>
        <p role="status" id="response">
          {first && result === "saved" && <OrbitMonogram />}
          {result === "preview" && preview && (
            <>
              {preview.name} ·{" "}
              {preview.count
                ? en
                  ? "Attending, party of " + preview.count
                  : "వస్తున్నాం, మొత్తం " + preview.count + " మంది"
                : en
                  ? "Unable to attend"
                  : "రాలేకపోతున్నాం"}
              <br />
            </>
          )}
          {result &&
            {
              sending: en ? "Saving your reply…" : "మీ సమాధానాన్ని భద్రపరుస్తున్నాం…",
              saved: en
                ? "Thank you for letting us know. We’ve received your reply."
                : "ధన్యవాదాలు. మీ సమాధానాన్ని భద్రపరిచాం.",
              failed: en
                ? "We couldn’t confirm your reply. Please try again."
                : "మీ సమాధానాన్ని నిర్ధారించలేకపోయాం. మళ్లీ ప్రయత్నించండి.",
              name: en ? "Please enter your name." : "దయచేసి మీ పేరు నమోదు చేయండి.",
              choice: en
                ? "Please choose whether you’ll attend."
                : "మీరు వస్తారో లేదో ఎంచుకోండి.",
              count: en ? "Check the number of guests." : "అతిథుల సంఖ్య సరిచూడండి.",
              preview: en
                ? "Your reply is complete. Nothing was sent in this demo."
                : "మీ సమాధానం పూర్తయింది. ఈ నమూనాలో ఏమీ పంపబడలేదు.",
            }[result]}
        </p>
      </form>
    </section>
  );
}
