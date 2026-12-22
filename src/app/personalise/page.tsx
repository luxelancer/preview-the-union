"use client";
import { useState } from "react";
import { Recorder } from "@/components/Recorder";
import { invitation as i } from "@/config/demo";
export default function Personalise() {
  const [url, set] = useState(""),
    [status, note] = useState("");
  return (
    <main className="maker paper">
      <form
        onChange={() => {
          note("");
          set("");
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const link = new URL("/", location.origin);
          if (data.get("design") === "letter")
            link.searchParams.set("design", "letter");
          link.searchParams.set("lang", String(data.get("language")));
          link.hash =
            "to=" + encodeURIComponent(String(data.get("guest")).trim());
          set(link.href);
        }}
      >
        <p className="label">
          {i.bride.name.en} &amp; {i.groom.name.en}
        </p>
        <h1>Address a letter</h1>
        <label>
          Guest or family name
          <input
            required
            pattern=".*\S.*"
            name="guest"
            placeholder="Ravi & Family"
            maxLength={48}
          />
        </label>
        <label>
          Design
          <select name="design">
            <option value="first">The Union</option>
            <option value="letter">Family Letter</option>
          </select>
        </label>
        <label>
          Language
          <select name="language">
            <option value="en">English</option>
            <option value="te">తెలుగు</option>
          </select>
        </label>
        <p>
          The name is visible to anyone with the link. Use a greeting the family
          is comfortable sharing.
        </p>
        <button className="btn">Create link</button>
        {url && (
          <>
            <input
              aria-label="Invitation link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  note("Copied");
                } catch {
                  note("Select the link above to copy it.");
                }
              }}
            >
              Copy link
            </button>{" "}
            · <a href={url}>Preview ↗</a>
            <p role="status">{status}</p>
          </>
        )}
      </form>
      <Recorder />
    </main>
  );
}
