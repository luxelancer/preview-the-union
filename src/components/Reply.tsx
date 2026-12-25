import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { invitation as i } from "@/config/demo";
import type { Language, Invitation } from "@/config/types";
import { choices } from "@/lib/celebrations";
import { format } from "@/lib/dates";
import { whatsappReply } from "@/lib/whatsapp";
import { OrbitMonogram } from "./InvitationMotion";
import { Icon, WhatsAppMark } from "./shared";

export function Reply({
  l,
  options,
  demo,
}: {
  l: Language;
  options: NonNullable<Invitation["reply"]>;
  demo: boolean;
}) {
  const en = l === "en";
  const [attending, choose] = useState<boolean>();
  const [count, setCount] = useState(1);
  const [result, set] = useState<
    | "name"
    | "choice"
    | "celebration"
    | "ready"
    | "preview"
    | "sending"
    | "saved"
    | "failed"
  >();
  const offered = choices(i);
  const token = useRef("");
  // Whom the sample thanks.
  const [guest, setGuest] = useState("");
  const busy = result === "sending" || result === "saved";
  // The thanks may open below the edge of the screen.
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (result === "preview")
      thanks.current?.scrollIntoView({ block: "nearest" });
  }, [result]);
  // An edited reply is a new one.
  function edited() {
    token.current = "";
    set(undefined);
  }
  function recount(to: number) {
    if (to < 1 || to > options.limit) return;
    setCount(to);
    edited();
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    // The counter keeps its number while it is folded away.
    const guests = attending ? count : 0;
    // So do the boxes, which keep their ticks.
    const joining = attending
      ? data.getAll("celebration").map((n) => offered[Number(n)].title)
      : [];
    const error = !name
      ? "name"
      : attending && offered.length && !joining.length
        ? "celebration"
        : undefined;
    if (attending === undefined) {
      set("choice");
      return;
    }
    if (error)
      form.querySelector<HTMLElement>('[name="' + error + '"]')?.focus();
    // A sample goes as far as a real invitation, but sends nothing.
    if (error || demo) {
      setGuest(name);
      set(error ?? "preview");
      return;
    }
    if (options.whatsapp) {
      const link = whatsappReply(i, options.whatsapp, l, {
        name,
        attending,
        guests,
        celebrations: joining.map((title) => title[l]),
        message: String(data.get("message") ?? ""),
      });
      // Where new tabs are blocked, WhatsApp opens in this one.
      const tab = window.open(link, "_blank");
      if (tab) tab.opener = null;
      else window.location.assign(link);
      set("ready");
      return;
    }
    if (busy) return;
    set("sending");
    try {
      token.current ||= crypto.randomUUID();
      const response = await fetch("/api/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: token.current,
          name: data.get("name"),
          message: data.get("message"),
          choice: attending,
          count: guests,
          celebrations: joining.map((title) => title.en),
        }),
        signal: AbortSignal.timeout(12000),
      });
      set(response.status === 204 ? "saved" : "failed");
    } catch {
      set("failed");
    }
  }
  return (
    <section id="reply" className="paper">
      <h2>{i.first.replyTitle[l]}</h2>
      <p>{i.first.replyIntro[l]}</p>
      <form
        method="post"
        action="/api/reply"
        onSubmit={submit}
        noValidate
        onChange={edited}
      >
        <fieldset disabled={busy}>
          <div className="reply">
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
          </div>
          <fieldset aria-labelledby="question">
            <legend id="question">
              {en ? "Will you attend?" : "మీరు వస్తారా?"}
            </legend>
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
          <div className="reply">
            <div className="party" data-open={attending === true}>
              <div>
                {offered.length > 0 && (
                  <div
                    className="joining"
                    role="group"
                    aria-labelledby="joining"
                    aria-describedby="response"
                  >
                    <p id="joining">
                      {en
                        ? "Which celebrations will you join?"
                        : "ఏ వేడుకలకు వస్తారు?"}
                    </p>
                    {offered.map((e, n) => (
                      <label key={n} style={{ "--n": n } as CSSProperties}>
                        <input type="checkbox" name="celebration" value={n} />
                        <span>
                          {e.title[l]}
                          <small>
                            {format(e.start, i.zone, l, {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            })}
                          </small>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                <div
                  className="counter"
                  role="group"
                  aria-labelledby="party"
                  style={{ "--count": count } as CSSProperties}
                >
                  <span id="party">
                    {en ? "Guests including you" : "మీతో కలిపి మొత్తం అతిథులు"}
                  </span>
                  <button
                    type="button"
                    aria-label={en ? "One guest fewer" : "ఒకరిని తగ్గించండి"}
                    aria-disabled={count === 1}
                    onClick={() => recount(count - 1)}
                  >
                    <Icon name="minus" />
                  </button>
                  <output>
                    <span className="hidden-count">{count}</span>
                    {/* The numbers stand in a column that rolls behind a window. */}
                    <span className="reel" aria-hidden="true">
                      {Array.from({ length: options.limit }, (_, j) => (
                        <span key={j}>{j + 1}</span>
                      ))}
                    </span>
                  </output>
                  <button
                    type="button"
                    aria-label={en ? "One guest more" : "ఒకరిని చేర్చండి"}
                    aria-disabled={count === options.limit}
                    onClick={() => recount(count + 1)}
                  >
                    <Icon name="plus" />
                  </button>
                </div>
              </div>
            </div>
            <label>
              {en ? "Message (optional)" : "సందేశం (ఐచ్ఛికం)"}
              {/* Grows with the message. */}
              <textarea
                name="message"
                maxLength={500}
                rows={2}
                onInput={({ currentTarget: field }) => {
                  if (CSS.supports("field-sizing", "content")) return;
                  field.style.height = "";
                  field.style.height =
                    field.offsetHeight -
                    field.clientHeight +
                    field.scrollHeight +
                    "px";
                }}
              />
            </label>
          </div>
        </fieldset>
        {demo ? (
          <p className="hint">
            {en
              ? "This is a sample, so your reply won’t be sent."
              : "ఇది నమూనా మాత్రమే. మీ సమాధానాన్ని పంపము."}
          </p>
        ) : (
          options.whatsapp && (
            <p className="hint">
              {en
                ? "WhatsApp will open with your reply written out. Just press send."
                : "మీ సమాధానంతో వాట్సాప్ తెరుచుకుంటుంది. అక్కడ పంపండి నొక్కితే చాలు."}
            </p>
          )
        )}
        <button className="btn" disabled={busy}>
          {options.whatsapp && <WhatsAppMark />}
          {options.whatsapp
            ? en
              ? "Send on WhatsApp"
              : "వాట్సాప్‌లో పంపండి"
            : demo
              ? en
                ? "Check my reply"
                : "సమాధానాన్ని సరిచూడండి"
              : result === "sending"
                ? en
                  ? "Sending…"
                  : "పంపుతున్నాం…"
                : en
                  ? "Send my reply"
                  : "సమాధానం పంపండి"}
        </button>
        <p role="status" id="response" ref={thanks}>
          {result === "saved" && <OrbitMonogram l={l} />}
          {result === "preview" && (
            <strong>{(en ? "Thank you, " : "ధన్యవాదాలు, ") + guest}</strong>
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
              celebration: en
                ? "Please choose at least one celebration."
                : "దయచేసి కనీసం ఒక వేడుకను ఎంచుకోండి.",
              ready: en
                ? "Your reply is ready in WhatsApp. Press send there so that it reaches us."
                : "మీ సమాధానం వాట్సాప్‌లో సిద్ధంగా ఉంది. మాకు చేరాలంటే అక్కడ పంపండి నొక్కండి.",
              preview: en
                ? options.whatsapp
                  ? "This is a sample invitation, so nothing was sent. In a real one, your reply opens in WhatsApp, ready for the couple."
                  : "This is a sample invitation, so nothing was sent. In a real one, your reply goes to the couple."
                : options.whatsapp
                  ? "ఇది నమూనా ఆహ్వానం, కాబట్టి ఏమీ పంపలేదు. అసలు ఆహ్వానంలో మీ సమాధానం వాట్సాప్‌లో సిద్ధంగా తెరుచుకుంటుంది."
                  : "ఇది నమూనా ఆహ్వానం, కాబట్టి ఏమీ పంపలేదు. అసలు ఆహ్వానంలో మీ సమాధానం జంటకు చేరుతుంది.",
            }[result]}
        </p>
      </form>
    </section>
  );
}
