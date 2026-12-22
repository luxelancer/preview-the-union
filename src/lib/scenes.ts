import { drawBack, fadeIn, slideOut } from "./text-motion";

// Sent once the envelope has gone and the opening screen shows its words.
export const openingShown = "opening-shown";

/* What a section does as a guest reaches it: its title, and then its
   photographs and the words that belong to them. */
interface Title {
  parts: HTMLElement[];
  // What has to be in view first.
  stage: Element;
  room: () => DOMRect;
  most?: number;
  delay?: number;
}
interface Cue {
  stage: Element;
  // The time from the start of the title.
  lead: number;
  // Hidden until its turn.
  parts: HTMLElement[];
  // A photograph whose own movement is in the stylesheet.
  photo?: HTMLElement;
  play?: (delay: number) => Animation[];
}
interface Scene {
  section: HTMLElement;
  title?: Title;
  // When the title began. Endless until then, and zero if it was passed over.
  began: number;
  cues: Cue[];
  playing: { stage: Element; movements: Animation[]; hurried?: boolean }[];
}

// By now the title is close to its place, and words beside it can follow.
const settled = 1200;
// A title in the next section waits this long.
const turn = 900;
// Words right under it wait until it has all but stopped.
const still = 1650;

function box(element: Element) {
  return element.getBoundingClientRect();
}
// The part of a column that its text can fill, by its share of the width.
function inside(element: Element, share: number, tall = element) {
  const { left, width } = box(element),
    { top, height } = box(tall);
  const style = getComputedStyle(element);
  const start = parseFloat(style.paddingLeft);
  const across = share < 1 ? width : width - start * 2;
  return new DOMRect(
    share < 1 ? left + (width * (1 - share)) / 2 : left + start,
    top,
    across * share,
    Math.min(height, window.innerHeight),
  );
}
// Room for a title to grow on the spot, from the edge its lines share. `above`
// is the part of the extra height that lies over it.
function grown(parts: HTMLElement[], by: number, above: number) {
  const boxes = parts.map(box);
  const top = Math.min(...boxes.map((b) => b.top)),
    height = Math.max(...boxes.map((b) => b.bottom)) - top;
  const centred = getComputedStyle(parts[0]).textAlign.includes("center");
  const { left, width } = centred
    ? inside(parts[0].parentElement!, 1)
    : boxes[0];
  return new DOMRect(
    left,
    top - height * (by - 1) * above,
    centred ? width : width * by,
    height * by,
  );
}
// Words come out from behind the photograph beside them. Where they stand
// under a photograph, their title is in the way, so they come out from the title.
function neighbour(
  photo: Element | null,
  title: Element | null,
  delay: number,
  // For a photograph that is itself still opening.
  opening = 0,
) {
  return photo && title && box(photo).bottom <= box(title).top
    ? { behind: title, delay: delay + still - settled }
    : { behind: photo, delay: delay + opening };
}

function plan(page: Element): Scene[] {
  const all = (selector: string, within: Element = page) => [
    ...within.querySelectorAll<HTMLElement>(selector),
  ];
  const scene = (
    id: string,
    build: (section: HTMLElement) => { title?: Title; cues: Cue[] },
  ): Scene[] =>
    all("#" + id).map((section) => {
      const { title, cues } = build(section);
      const shown = title?.parts.length ? title : undefined;
      return {
        section,
        title: shown,
        began: shown ? Infinity : 0,
        cues: cues.filter(({ parts, photo }) => parts.length || photo),
        playing: [],
      };
    });
  const fade = (parts: HTMLElement[], lead = settled): Cue[] =>
    parts.map((part) => ({
      stage: part,
      lead,
      parts: [part],
      play: (delay) => [fadeIn(part, delay)],
    }));

  return [
    ...scene("invitation", (section) => {
      // One block, because the guest's name may join it a moment later.
      const parts = all(".salutation", section);
      const knot = section.querySelector(".gold-knot");
      return {
        title: { parts, stage: section, room: () => inside(section, 0.8) },
        cues: all(".jasmine-pair", section).map((pair) => ({
          stage: pair,
          lead: 950,
          photo: pair,
          parts: all("h3, p", pair),
          play: (delay) =>
            all(":scope > div", pair).flatMap((column) =>
              slideOut(all("h3, p", column), {
                behind: knot,
                column,
                delay: delay + 550,
                step: 70,
              }),
            ),
        })),
      };
    }),
    ...scene("couple", (section) => ({
      title: {
        parts: all("h2", section),
        stage: section,
        room: () => inside(section, 0.86),
      },
      cues: all("figure", section).map((figure) => {
        const photo = all(".portrait", figure)[0];
        const words = all("figcaption > *", figure);
        return {
          stage: photo,
          lead: 750,
          photo,
          parts: words,
          play: (delay) =>
            slideOut(words, {
              behind: photo,
              column: words[0]?.parentElement,
              delay: delay + 1150,
            }),
        };
      }),
    })),
    ...scene("story", (section) => {
      const article = all("article", section)[0];
      const words = all(".words > :not(details), .words summary", article);
      const photo = section.firstElementChild;
      return {
        title: {
          parts: all("h2", article),
          stage: article,
          room: () => inside(article, 1),
        },
        cues: [
          {
            stage: article,
            lead: settled,
            parts: words,
            play: (delay) =>
              slideOut(words, {
                ...neighbour(photo, article.querySelector("h2"), delay),
                column: all(".words", article)[0],
              }),
          },
        ],
      };
    }),
    ...scene("events", (section) => ({
      title: {
        parts: all("h2", section),
        stage: section,
        room: () => inside(section, 0.82),
      },
      cues: [
        ...all(".celebration-venue", section).map((place) => ({
          stage: section,
          lead: still,
          parts: [place],
          play: (delay: number) =>
            slideOut([place], { behind: section.querySelector("h2"), delay }),
        })),
        ...all("li", section).map((event) => {
          const words = all(".event-text > *", event);
          return {
            stage: event,
            lead: 750,
            photo: event,
            parts: [],
            // The words leave the timeline once their photograph has moved off
            // it, so they follow the pace set in the stylesheet.
            play: (delay: number) => {
              const style = getComputedStyle(event);
              // The build may write a time in either unit.
              const time = (name: string) => {
                const value = style.getPropertyValue(name);
                return (
                  parseFloat(value) * (value.endsWith("ms") ? 1 : 1000) || 0
                );
              };
              return slideOut(words, {
                behind: event.querySelector(".event-image"),
                gap: 0.5,
                column: words[0]?.parentElement,
                delay: delay + time("--rest") + time("--lag") + 450,
                step: 60,
              });
            },
          };
        }),
        ...fade(all(".celebration-actions", section)),
      ],
    })),
    ...scene("wedding", (section) => {
      const column = all(".announcement", section)[0];
      const words = all(":scope > :not(h2)", column);
      return {
        title: {
          parts: all("h2", section),
          stage: section,
          room: () => inside(section, 0.76, column),
        },
        cues: [
          {
            stage: column,
            lead: settled,
            parts: words,
            play: (delay) =>
              slideOut(words, {
                behind: section.querySelector(".count"),
                column,
                delay,
                step: 50,
              }),
          },
          ...fade(all(".count .label", section), settled + 500),
        ],
      };
    }),
    ...scene("venue", (section) => {
      const article = all("article", section)[0],
        photo = all(".scene", section)[0];
      const words = all(".words > *", article);
      return {
        title: {
          parts: all("h2", article),
          stage: article,
          room: () => inside(article, 1),
        },
        cues: [
          { stage: photo, lead: 0, photo, parts: [] },
          {
            stage: article,
            lead: settled,
            parts: words,
            play: (delay) =>
              slideOut(words, {
                ...neighbour(photo, article.querySelector("h2"), delay, 650),
                column: all(".words", article)[0],
              }),
          },
        ],
      };
    }),
    ...scene("gallery", (section) => ({
      title: {
        parts: all("h2", section),
        stage: section,
        room: () => inside(section, 0.82),
      },
      cues: fade(all(".album", section), albumLead),
    })),
    ...scene("rsvp", (section) => {
      const form = section.querySelector("form");
      const words = all(":scope > p", section);
      return {
        title: {
          parts: all("h2", section),
          stage: section,
          room: () => inside(section, 0.8),
        },
        cues: [
          ...fade(all("form", section), 1000),
          {
            stage: words[0],
            lead: settled + 200,
            parts: words,
            play: (delay) => slideOut(words, { behind: form, delay }),
          },
        ],
      };
    }),
    ...scene("keepsake", (section) => {
      const parts = all(".farewell :is(h2, .label)", section),
        words = all(".farewell .label ~ *", section);
      return {
        title: {
          parts,
          stage: parts[0].parentElement!,
          room: () => grown(parts, 1.5, 0),
          most: 1.5,
        },
        cues: [
          {
            stage: words[0],
            lead: still,
            parts: words,
            play: (delay) =>
              words.flatMap((word) =>
                slideOut([word], { behind: parts.at(-1), delay }),
              ),
          },
        ],
      };
    }),
  ];
}

const albumLead = 1000;
let scenes: Scene[] = [];

// Resolves when the title of a section has made way for what follows it.
export function afterTitle(element: Element, lead = albumLead) {
  const scene = scenes.find(({ section }) => section.contains(element));
  const wait = scene ? scene.began + lead - performance.now() : 0;
  return new Promise<void>((done) =>
    setTimeout(done, Number.isFinite(wait) ? Math.max(0, wait) : 0),
  );
}

// Half of it, or this part of the screen when it is taller than that.
function inView(element: Element, part = 0.4) {
  const { top, bottom, height } = box(element);
  const seen = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
  return seen > 0 && seen >= Math.min(height / 2, window.innerHeight * part);
}

function playTitle(scene: Scene, { parts, stage, room, most, delay }: Title) {
  parts.forEach((part) => delete part.dataset.waiting);
  scene.began = 0;
  // A guest who comes from below finds the title already in place.
  if (box(parts[0]).top < 0) return;
  scene.began = performance.now() + (delay ?? 0);
  const { left, width, top, bottom } = room();
  // It opens in the part of its room that the guest can see.
  const from = Math.max(0, top),
    to = Math.min(window.innerHeight, bottom);
  scene.playing.push({
    stage,
    movements: drawBack(parts, new DOMRect(left, from, width, to - from), {
      most,
      delay,
    }),
  });
}

function playCue(scene: Scene, { stage, lead, parts, photo, play }: Cue) {
  const delay = Math.max(0, scene.began + lead - performance.now());
  parts.forEach((part) => delete part.dataset.waiting);
  const movements = play?.(delay) ?? [];
  if (photo) {
    // The line between photographs is drawn by the box around them.
    for (const holder of [photo, photo.closest<HTMLElement>("figure, ol")])
      if (holder && !holder.style.getPropertyValue("--after"))
        holder.style.setProperty("--after", delay + "ms");
    photo.classList.remove("motion-ready");
    photo.classList.add("entered");
  }
  scene.playing.push({ stage, movements });
}

/* Plays each section once, as the guest reaches it. All of it is plain, visible
   text until this runs, and again as soon as anything interrupts it. */
export function playScenes(page: Element) {
  scenes = plan(page);
  const listeners = new AbortController(),
    { signal } = listeners;

  for (const { title, cues } of scenes) {
    title?.parts.forEach((part) => (part.dataset.waiting = ""));
    for (const { parts, photo } of cues) {
      parts.forEach((part) => (part.dataset.waiting = ""));
      photo?.classList.add("motion-ready");
    }
  }

  function opening({ title, began }: Scene) {
    const age = performance.now() - began;
    return !!title && age >= 0 && age < turn && inView(title.stage);
  }
  let frame = 0;
  function look() {
    frame = 0;
    for (const scene of scenes) {
      const { title, cues } = scene;
      if (title && scene.began === Infinity) {
        const passed = box(title.parts[0]).bottom < 0;
        if (passed || inView(title.stage, 0.5)) {
          // Where two sections share the screen, their titles take turns.
          if (!passed && scenes.some(opening)) ask();
          else playTitle(scene, title);
        }
      }
      if (scene.began < Infinity || cues.some(({ lead }) => !lead)) {
        const ready = cues.filter(
          ({ stage, lead }) =>
            (scene.began < Infinity || !lead) && inView(stage),
        );
        // The two portraits part from one line, so they start together.
        const pair = ready.some(({ photo }) => photo?.matches(".portrait"));
        scene.cues = cues.filter((cue) => {
          if (!ready.includes(cue) && !(pair && cue.photo)) return true;
          playCue(scene, cue);
          return false;
        });
      }
      // A guest who is already moving on gets the rest more quickly.
      for (const part of scene.playing)
        if (
          !part.hurried &&
          box(part.stage).bottom < window.innerHeight * 0.55
        ) {
          part.hurried = true;
          part.movements.forEach((movement) =>
            movement.updatePlaybackRate(2.5),
          );
        }
    }
    if (scenes.every(({ began, cues }) => began < Infinity && !cues.length))
      window.removeEventListener("scroll", ask);
  }
  function ask() {
    frame ||= requestAnimationFrame(look);
  }

  // Brings what is moving, and all that waits in the given sections, to rest.
  function settle(shown: Scene[] = []) {
    for (const { playing } of scenes)
      for (const { movements } of playing)
        for (const movement of movements) movement.finish();
    for (const scene of shown) {
      if (scene.began === Infinity) scene.began = 0;
      scene.title?.parts.forEach((part) => delete part.dataset.waiting);
      for (const { parts, photo } of scene.cues) {
        parts.forEach((part) => delete part.dataset.waiting);
        photo?.classList.remove("motion-ready");
      }
      scene.cues = [];
    }
  }
  // A guest who uses a link or a field needs all of its section at once.
  function use({ target }: Event) {
    if (!(target as Element).closest("a, button, summary, input, textarea"))
      return;
    const used = scenes.filter(({ section }) =>
      section.contains(target as Node),
    );
    if (used.some(({ cues, playing }) => cues.length || playing.length))
      settle(used);
  }
  let { innerWidth } = window;
  function resize() {
    // The height alone changes as a phone's address bar hides.
    if (innerWidth !== window.innerWidth) settle();
    innerWidth = window.innerWidth;
    ask();
  }
  function openHeadline() {
    const headline = page.querySelector<HTMLElement>(".headline");
    if (!headline) return;
    const parts = [...headline.querySelectorAll<HTMLElement>("h1, .label")];
    const scene: Scene = {
      section: headline,
      began: Infinity,
      cues: [],
      playing: [],
    };
    scenes.push(scene);
    playTitle(scene, {
      parts,
      stage: headline,
      room: () => grown(parts, 1.4, 0.5),
      most: 1.4,
      delay: 450,
    });
    const date = headline.querySelector("time");
    if (date)
      playCue(scene, {
        stage: headline,
        lead: still,
        parts: [date],
        play: (delay) => slideOut([date], { behind: parts.at(-1), delay }),
      });
  }

  window.addEventListener("scroll", ask, { passive: true, signal });
  window.addEventListener("resize", resize, { signal });
  window.addEventListener("load", ask, { signal });
  window.addEventListener("beforeprint", () => settle(scenes), { signal });
  window.addEventListener(openingShown, openHeadline, { signal });
  page.addEventListener("focusin", use, { signal });
  page.addEventListener("click", use, { signal });
  // The copies keep the colours and the words they were made with.
  const changes = new MutationObserver(() => settle());
  changes.observe(document.documentElement, {
    attributeFilter: ["data-theme", "lang"],
  });
  look();
  return () => {
    settle(scenes);
    listeners.abort();
    changes.disconnect();
    cancelAnimationFrame(frame);
    scenes = [];
  };
}
