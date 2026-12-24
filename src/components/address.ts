import { useEffect } from "react";
import { chooseLanguage } from "@/config/languages";
import { chooseTheme } from "@/config/themes";

// Keeps the address as short as the link the guest was sent, so that a refresh
// always starts again at the envelope, with the guest's name on it.
export function useShortAddress() {
  useEffect(() => {
    // The part of a personal link that carries the name, as in #to=Ravi.
    let personal = "";
    const tidy = () => {
      const url = new URL(location.href),
        { searchParams: asked } = url;
      if (url.hash.includes("=")) personal = url.hash;
      // Behind a sealed envelope no section can be on show.
      else if (document.querySelector("#home.sealed")) url.hash = "";
      // Left by an envelope that was tapped before the page was ready. Without
      // it, what the form adds for the usual language and theme can go as well.
      if (asked.has("cover")) {
        asked.delete("cover");
        if (asked.get("lang") === chooseLanguage("")) asked.delete("lang");
        if (asked.get("theme") === chooseTheme("")) asked.delete("theme");
      }
      return url;
    };
    const write = (url: URL) => {
      if (url.href !== location.href)
        history.replaceState(history.state, "", url);
    };
    // A section may be named in the address while the page moves to it, but it
    // does not stay there.
    const moved = () => {
      const url = tidy();
      url.hash = personal;
      write(url);
    };
    write(tidy());
    window.addEventListener("hashchange", moved);
    return () => window.removeEventListener("hashchange", moved);
  }, []);
}
