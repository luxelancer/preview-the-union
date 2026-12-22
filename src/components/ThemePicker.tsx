import { useRef } from "react";
import { themeNames, themes } from "@/config/themes";
import type { Language, Theme } from "@/config/types";

function Swatch({ theme }: { theme: Theme }) {
  const [deep, light] = themes[theme].swatch;
  return (
    <span
      className="swatch"
      style={{
        background: `linear-gradient(135deg, ${deep} 50%, ${light} 50%)`,
      }}
    />
  );
}

// Lets a family try the themes on the demo. See show.themes in the settings.
export function ThemePicker({
  l,
  theme,
  choose,
}: {
  l: Language;
  theme: Theme;
  choose: (theme: Theme) => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const en = l === "en";
  return (
    <>
      <button
        ref={button}
        className="theme-button"
        popoverTarget="themes"
        aria-label={en ? "Choose a theme" : "థీమ్ ఎంచుకోండి"}
      >
        <Swatch theme={theme} />
      </button>
      <div
        id="themes"
        className="theme-panel"
        popover="auto"
        role="group"
        aria-label={en ? "Themes" : "థీమ్‌లు"}
        onBeforeToggle={({ currentTarget, nativeEvent }) => {
          if ((nativeEvent as ToggleEvent).newState !== "open") return;
          // Hangs from its button, and leaves the screen with it.
          const box = button.current!.getBoundingClientRect();
          const { style } = currentTarget;
          style.setProperty("--x", box.left + box.width / 2 + "px");
          style.setProperty("--y", box.bottom + scrollY + 12 + "px");
        }}
      >
        {themeNames.map((name) => (
          <button
            key={name}
            aria-pressed={name === theme}
            onClick={({ currentTarget }) => {
              currentTarget.closest<HTMLElement>(".theme-panel")!.hidePopover();
              choose(name);
            }}
          >
            <Swatch theme={name} />
            {themes[name].name[l]}
          </button>
        ))}
      </div>
    </>
  );
}
