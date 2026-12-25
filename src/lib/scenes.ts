import { invitation } from "@/config/demo";
import { drawTogether } from "./ampersand";
import { drawHeart, heartGrows, untilWords } from "./gold-heart";
import { drawBack, fadeIn, slideOut } from "./text-motion";
import { hit, ring, strike } from "./stamp";
import { thud } from "./thud";
import { signal } from "./venue-map";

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
  // The second time, nothing but its place is free of words to read.
  crowded?: boolean;
  // It moves so little that one copy of it is enough.
  one?: boolean;
}
type Share = [own: number, screen: number];
interface Cue {
  // What has to be in view first.
  stage: Element;
  // The time from the start of the title, or of the cue that it follows.
  lead: number;
  follows?: Cue;
  // When it began, by the clock of its scene.
  began?: number;
  // How much of it has to show, if less than usual: of itself, or of the screen.
  enough?: Share;
  // With less than this share of it on the screen it keeps waiting, even for a
  // guest who has stopped.
  least?: number;
  // For this long only its middle has something to show. With the middle off
  // the screen it starts from there.
  middle?: () => number;
  // Hidden until its turn.
  parts: (HTMLElement | SVGElement)[];
  // A photograph whose own movement is in the stylesheet.
  photo?: HTMLElement;
  play?: (delay: number) => Animation[];
  // What else it sets on the page, also when it only fades in.
  mark?: () => void;
  // It plays again on a fresh visit, with these changes. Words to read stay
  // where they are, so nobody waits for them twice.
  again?: true | Partial<Cue>;
}
// One title or cue on the move, and how fast it runs.
interface Playing {
  stage: Element;
  words: Animation[];
  photos: Animation[];
  rate: number;
}
interface Scene {
  section: HTMLElement;
  title?: Title;
  began: boolean;
  // The clock starts with the title, and runs faster for a guest in a hurry.
  // It is far ahead if the title was passed over.
  clock: number;
  rate: number;
  // The moment the clock was last set, and the start of what is playing now.
  mark: number;
  from: { time: number; y: number };
  cues: Cue[];
  playing: Playing[];
  // Undoes what the scene has set on the page.
  rest?: () => void;
  // Made ready for a second time.
  again?: boolean;
}

// By now the title is close to its place, and words beside it can follow.
const settled = 1000;
// A title in the next section waits this long.
const turn = 800;
// Words right under it wait until it has all but stopped.
const still = 1350;
// The closing words are in place, and the stamp can come down on the page.
const signing = 2150;

// The clock of a scene whose title was passed over: nothing waits for it.
const over = 1e6;
// A guest who has not moved for this long has stopped.
const stop = 650;
// A title that is wholly in view need not wait for that. This is still longer
// than the rest between two swipes of a guest who is only passing.
const glance = 350;
// Once still for this long, a guest is looking.
const pause = 300;
// The fastest that anything is played.
const quick = 2.2;
// Two sections that a guest has stopped between start this far apart, so that a
// weak phone does not have to begin everything at once.
const apart = 500;
// With this much of it on the screen, by its own height or the screen's, it
// plays its movement for a guest who has stopped. Any less only fades in.
const quarter: Share = [0.25, 0.25];
// Less than this many pixels of it, at an edge of the screen, is not missed.
const sliver = 32;

// Tells a photograph that runs its own movement that the guest has reached it.
export const reached = "reached";
// Tells it to go back to how a guest first finds it.
export const rewound = "rewound";
export interface Arrival {
  // The time it still has to wait.
  delay: number;
  // It takes its place without the movement.
  still?: boolean;
}
function tell(element: Element, arrival: Arrival = { delay: 0 }) {
  element.dispatchEvent(new CustomEvent<Arrival>(reached, { detail: arrival }));
}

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

const unplayed = () => ({
  began: false,
  clock: 0,
  rate: 1,
  mark: 0,
  from: { time: 0, y: 0 },
  playing: [],
});

// The sections that play again on a fresh visit. A guest comes back to the
// others to look something up or to answer, and finds them as they were.
const dear = ["invitation", "couple", "story", "events", "gallery", "keepsake"];

// All sections as a guest first meets them, or one of them for a second time.
function plan(page: Element, again?: string): Scene[] {
  const all = (selector: string, within: Element = page) => [
    ...within.querySelectorAll<HTMLElement>(selector),
  ];
  const scene = (
    id: string,
    build: (section: HTMLElement) => {
      title?: Title;
      cues: Cue[];
      rest?: () => void;
    },
  ): Scene[] =>
    all(again && again !== id ? ":not(*)" : "#" + id).map((section) => {
      const { title, cues, rest } = build(section);
      const shown = title?.parts.length ? title : undefined;
      if (again && shown?.crowded) {
        // It settles from a little above its place, clear of all that is there.
        shown.most = 1.35;
        shown.one = true;
        shown.room = () => grown(shown.parts, 1.35, 1);
      }
      const wanted = again
        ? cues.flatMap(({ again, ...cue }) =>
            again ? { ...cue, ...(again === true ? {} : again) } : [],
          )
        : cues;
      return {
        section,
        rest,
        title: shown,
        ...unplayed(),
        began: !shown,
        clock: shown ? 0 : over,
        again: Boolean(again),
        cues: wanted.filter(({ parts, photo, play }) =>
          Boolean(parts.length || photo || play),
        ),
      };
    });
  const fade = (parts: HTMLElement[], lead = settled): Cue[] =>
    parts.map((part) => ({
      stage: part,
      // What only fades in can start as it comes into view.
      enough: [0.45, 0.35],
      lead,
      parts: [part],
      play: (delay) => [fadeIn(part, delay)],
    }));

  return [
    ...scene("invitation", (section) => {
      // One block, because the guest's name may join it a moment later.
      const parts = all(".salutation", section);
      const knot = section.querySelector<SVGSVGElement>(".gold-knot")!;
      return {
        title: {
          parts,
          stage: section,
          room: () => inside(section, 0.8),
          crowded: true,
        },
        cues: all(".jasmine-pair", section).map((pair) => ({
          stage: pair,
          lead: 700,
          parts: all("h3, p, .gold-knot", pair),
          again: { parts: [knot], play: (delay) => drawTogether(knot, delay) },
          // The names come out while the two lines of the "&" run together.
          play: (delay) => [
            ...drawTogether(knot, delay),
            ...all(":scope > div", pair).flatMap((column) =>
              slideOut(all("h3, p", column), {
                behind: knot,
                column,
                delay: delay + 1150,
                step: 70,
              }),
            ),
          ],
        })),
      };
    }),
    ...scene("couple", (section) => ({
      title: {
        parts: all("h2", section),
        stage: section,
        room: () => inside(section, 0.86),
        crowded: true,
      },
      cues: all("figure", section).flatMap((figure) => {
        const photo = all(".portrait", figure)[0];
        const words = all("figcaption > *", figure);
        const portrait: Cue = {
          stage: photo,
          lead: 500,
          photo,
          parts: [],
          again: true,
        };
        const column = words[0]?.parentElement;
        return [
          portrait,
          {
            stage: column ?? photo,
            follows: portrait,
            lead: 1100,
            parts: words,
            play: (delay: number) =>
              slideOut(words, { behind: photo, column, delay }),
          },
        ];
      }),
    })),
    ...scene("story", (section) => {
      const article = all("article", section)[0];
      const words = all(".words > :not(details), .words summary", article);
      const photo = all(".story-photo", section)[0];
      const picture = photo.querySelector("img")!;
      // Beside the words, the photograph lets their title open first.
      const beside = box(photo).right <= box(article).left + 1;
      let drawing: Animation[] = [];
      return {
        title: {
          parts: all("h2", article),
          stage: article,
          room: () => inside(article, 1),
          crowded: true,
        },
        cues: [
          {
            stage: photo,
            lead: beside ? 350 : 0,
            // Its lines are on their way while the rest of its place comes up,
            // so the guest does not look at an empty one.
            enough: [0.62, 0.5],
            middle: () => heartGrows,
            again: true,
            parts: [picture],
            play: (delay) =>
              (drawing = drawHeart(
                picture,
                delay,
                invitation.story?.photo.faces,
              )),
          },
          {
            stage: article,
            lead: settled,
            parts: words,
            // They set out while the photograph they belong to is opening.
            play: (delay) => {
              const from = neighbour(photo, article.querySelector("h2"), delay);
              return slideOut(words, {
                ...from,
                delay: Math.max(from.delay, untilWords(drawing)),
                column: all(".words", article)[0],
              });
            },
          },
        ],
      };
    }),
    ...scene("events", (section) => ({
      title: {
        parts: all("h2", section),
        stage: section,
        room: () => inside(section, 0.82),
        crowded: true,
      },
      cues: [
        ...all(".celebration-venue", section).map((place) => ({
          stage: section,
          lead: still,
          parts: [place],
          play: (delay: number) =>
            slideOut([place], { behind: section.querySelector("h2"), delay }),
        })),
        ...all(".celebrations li", section).map((event) => {
          const words = all(".event-text > *", event);
          // The build may write a time in either unit.
          const time = (name: string) => {
            const value = getComputedStyle(event).getPropertyValue(name);
            return parseFloat(value) * (value.endsWith("ms") ? 1 : 1000) || 0;
          };
          return {
            stage: event,
            lead: 800,
            middle: () => time("--rest"),
            photo: event,
            parts: [],
            // Its photograph opens in its place, clear of the words beside it.
            again: { middle: undefined, mark: undefined, play: undefined },
            // The line reaches as far as the last event that has come.
            mark: () => {
              const list = event.parentElement!,
                place = [...list.children].indexOf(event);
              list.style.setProperty(
                "--drawn",
                String(place / Math.max(1, list.children.length - 1)),
              );
            },
            // The words leave the timeline once their photograph has moved off
            // it, so they follow the pace set in the stylesheet.
            play: (delay: number) =>
              slideOut(words, {
                behind: event.querySelector(".event-image"),
                gap: 0.5,
                column: words[0]?.parentElement,
                delay: delay + time("--rest") + time("--lag") + 450,
                step: 60,
              }),
          };
        }),
        ...fade(all(".celebration-actions", section)),
      ],
    })).map((scene) => {
      if (scene.again) return scene;
      const list = scene.section.querySelector("ol");
      list?.style.setProperty("--drawn", "0");
      scene.rest = () => list?.style.removeProperty("--drawn");
      return scene;
    }),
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
            stage: section,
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
      // The map that stands in for a missing photograph.
      const map = photo.querySelector<SVGSVGElement>(".venue-map");
      return {
        title: {
          parts: all("h2", article),
          stage: article,
          room: () => inside(article, 1),
        },
        cues: [
          map
            ? {
                stage: photo,
                lead: 0,
                parts: [map],
                play: (delay) => signal(map, delay),
              }
            : { stage: photo, lead: 0, middle: () => 1250, photo, parts: [] },
          {
            stage: article,
            lead: settled,
            parts: words,
            // The signal of the map sends them out as it reaches its edge.
            play: (delay) =>
              slideOut(words, {
                ...neighbour(
                  photo,
                  article.querySelector("h2"),
                  delay,
                  map ? 780 : 650,
                ),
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
      cues: all(".album", section).map((album) => ({
        stage: album,
        lead: 850,
        again: true,
        parts: [album],
        play: (delay) => {
          tell(album, { delay });
          return [fadeIn(album, delay)];
        },
      })),
    })),
    ...scene("reply", (section) => {
      const form = section.querySelector("form");
      const words = all(":scope > p", section);
      return {
        title: {
          parts: all("h2", section),
          stage: section,
          room: () => inside(section, 0.8),
        },
        cues: [
          ...fade(all("form", section), 850),
          {
            stage: section,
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
      const [stamp] = all(".stamp", section);
      const stage = parts[0].parentElement!;
      let stops: (() => void)[] = [];
      ring(stamp, "still");
      return {
        title: {
          parts,
          stage,
          room: () => grown(parts, 1.5, 0),
          most: 1.5,
          crowded: true,
        },
        cues: [
          {
            stage,
            lead: still,
            parts: words,
            play: (delay) =>
              words.flatMap((word) =>
                slideOut([word], { behind: parts.at(-1), delay }),
              ),
          },
          {
            stage,
            // The date is coming to rest. The stamp signs under it all.
            lead: signing,
            least: 0.75,
            // The lines under the title are in place already.
            again: { lead: signing - 450 },
            parts: all(".stamp-motion", stamp),
            // It keeps its own time: a strike that is hurried has no weight.
            play: (delay) => {
              stops = [
                strike(stamp, [...parts, ...words], delay),
                thud(delay + hit),
              ];
              return [];
            },
          },
        ],
        rest: () => {
          stops.forEach((end) => end());
          ring(stamp, "turning");
        },
      };
    }),
  ];
}

let scenes: Scene[] = [];

// Whether an element will still be told that the guest has reached it.
export function expected(element: Element) {
  return scenes.some(({ cues }) => cues.some(({ stage }) => stage === element));
}

const time = (scene: Scene) =>
  scene.clock + (performance.now() - scene.mark) * scene.rate;

type Extent = Pick<DOMRect, "top" | "bottom">;
const seen = ({ top, bottom }: Extent) =>
  Math.min(bottom, window.innerHeight) - Math.max(top, 0);
// How much of it shows, against its own height and against the screen.
function shown(extent: Extent, [own, screen]: Share) {
  const height = extent.bottom - extent.top;
  return (
    seen(extent) > 0 &&
    seen(extent) >= Math.min(height * own, window.innerHeight * screen)
  );
}
// The guest has reached it when nearly all of it shows, or when it fills most
// of the screen. Half of it is enough for a guest who has stopped there.
function arrived(
  element: Element,
  stopped: boolean,
  share: Share = [0.8, 0.6],
) {
  const extent = box(element);
  return shown(extent, share) || (stopped && shown(extent, [0.5, 0.42]));
}

const whole = (part: Element) => shown(box(part), [1, 1]);
// Enough of it is on the screen to be missed while it is hidden. Behind the
// sealed envelope nothing has a size, and nothing is missed.
const missed = (part: Element) => {
  const extent = box(part);
  return (
    seen(extent) > 0 &&
    seen(extent) >= Math.min(extent.bottom - extent.top, sliver)
  );
};
const hides = ({ photo, parts }: Cue): Element[] => (photo ? [photo] : parts);
// All that a cue hides, from its top to its foot.
function hidden(cue: Cue) {
  const boxes = hides(cue).map(box);
  return {
    top: Math.min(...boxes.map(({ top }) => top)),
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  };
}
// A guest who has stopped sees everything that is on the screen. That includes
// the photograph that some words in view are waiting for.
const waitedOn = (cue: Cue, cues: Cue[]) =>
  cue.least
    ? shown(hidden(cue), [cue.least, 1])
    : [cue, ...cues.filter(({ follows }) => follows === cue)].some((cue) =>
        hides(cue).some(missed),
      );
// Too little of it shows for its movement.
const barely = (cue: Cue) =>
  !cue.least &&
  !arrived(cue.stage, true, cue.enough) &&
  !shown(hidden(cue), quarter) &&
  !cue.parts.some(whole);

const moving = ({ words, photos }: Playing) =>
  [...words, ...photos].filter(({ playState }) => playState === "running");
function hurry(piece: Playing, rate: number) {
  if (rate === piece.rate) return;
  piece.rate = rate;
  for (const movement of moving(piece)) movement.updatePlaybackRate(rate);
}
// Runs all that a scene plays at another speed, so that it stays in step.
function pace(scene: Scene, rate: number) {
  scene.clock = time(scene);
  scene.mark = performance.now();
  scene.rate = rate;
  // A piece on its way off the screen keeps its lead.
  for (const piece of scene.playing)
    hurry(piece, rate === 1 ? 1 : Math.max(piece.rate, rate));
}
const runs = ({ playing }: Scene) =>
  playing.some((piece) => moving(piece).length);
function start(scene: Scene) {
  if (runs(scene)) return;
  scene.playing = [];
  pace(scene, 1);
  scene.from = { time: performance.now(), y: window.scrollY };
}

function playTitle(scene: Scene, title: Title) {
  const { parts, stage, room, most, delay, one } = title;
  parts.forEach((part) => delete part.dataset.waiting);
  scene.began = true;
  // A guest who comes from below finds the title already in place.
  if (box(parts[0]).top < 0) {
    scene.clock = over;
    return;
  }
  start(scene);
  scene.clock = -(delay ?? 0);
  scene.mark = performance.now();
  const { left, width, top, bottom } = room();
  // It opens in the part of its room that the guest can see.
  const from = Math.max(0, top),
    to = Math.min(window.innerHeight, bottom);
  scene.playing.push({
    stage,
    words: drawBack(parts, new DOMRect(left, from, width, to - from), {
      most,
      delay,
      one,
    }),
    photos: [],
    rate: 1,
  });
}

function playCue(scene: Scene, cue: Cue, stopped = false) {
  const { stage, lead, follows, parts, photo, play, mark, middle } = cue;
  start(scene);
  const now = time(scene);
  const due = follows ? (follows.began ?? 0) + lead : lead;
  let delay = Math.max(0, due - now);
  if (stopped && barely(cue)) {
    showCue(scene, cue, delay);
    return;
  }
  if (stopped && middle) {
    const { top, bottom } = hidden(cue),
      centre = (top + bottom) / 2;
    if (centre < 0 || centre > window.innerHeight) delay -= middle();
  }
  cue.began = now + delay;
  parts.forEach((part) => delete part.dataset.waiting);
  mark?.();
  const words = play?.(delay) ?? [];
  const photos: Animation[] = [];
  if (photo) {
    // The line between photographs is drawn by the box around them.
    const holders = [photo, photo.closest<HTMLElement>("figure, ol")];
    for (const holder of holders)
      holder?.style.setProperty("--after", delay + "ms");
    photo.classList.remove("motion-ready");
    photo.classList.add("entered");
    const known = new Set(scene.playing.flatMap(({ photos }) => photos));
    for (const holder of holders)
      for (const movement of holder?.getAnimations({ subtree: true }) ?? [])
        if (!known.has(movement) && !words.includes(movement)) {
          known.add(movement);
          photos.push(movement);
        }
  }
  for (const movement of [...words, ...photos])
    if (scene.rate !== 1) movement.updatePlaybackRate(scene.rate);
  scene.playing.push({ stage, words, photos, rate: scene.rate });
}

// Fades in what a guest has stopped at the edge of. A large movement would be
// lost there.
function showCue(scene: Scene, cue: Cue, delay: number) {
  const { stage, parts, photo, mark } = cue;
  // Words that follow it have nothing to wait for.
  cue.began = -Infinity;
  parts.forEach((part) => delete part.dataset.waiting);
  photo?.classList.remove("motion-ready");
  mark?.();
  tell(stage, { delay: 0, still: true });
  scene.playing.push({
    stage,
    words: [],
    photos: hides(cue).map((part) => fadeIn(part, delay)),
    rate: 1,
  });
}

// Hides what a scene is going to show.
function prepare({ title, cues }: Scene) {
  title?.parts.forEach((part) => (part.dataset.waiting = ""));
  for (const { parts, photo } of cues) {
    parts.forEach((part) => (part.dataset.waiting = ""));
    photo?.classList.remove("entered");
    photo?.classList.add("motion-ready");
  }
}

/* Plays each section as the guest reaches it, and the most beautiful parts again
   for a guest who has been back to the opening photograph. All of it is plain,
   visible text until this runs, and again as soon as anything interrupts it. */
export function playScenes(page: Element) {
  scenes = plan(page);
  const listeners = new AbortController(),
    { signal } = listeners;

  scenes.forEach(prepare);

  // Where the page has been in the last tenth of a second.
  let trail: { time: number; y: number }[] = [];
  let moved = -Infinity;
  // In screens a second.
  function speed(now: number) {
    const y = window.scrollY;
    if (trail.length && trail[trail.length - 1].y !== y) moved = now;
    trail = [
      ...trail.filter((point) => now - point.time < 100),
      { time: now, y },
    ];
    return (Math.abs(y - trail[0].y) / 100 / window.innerHeight) * 1000;
  }
  const opening = (scene: Scene) =>
    scene.title &&
    scene.began &&
    time(scene) < turn &&
    arrived(scene.title.stage, true);

  // The sections that have started since the guest stopped, and when the last
  // of them did.
  const joined = new Set<Scene>();
  let last = -Infinity;
  const held = (scene: Scene, now: number) =>
    !joined.has(scene) && now - last < apart;
  function join(scene: Scene, now: number) {
    if (!joined.has(scene)) last = now;
    joined.add(scene);
  }

  let frame = 0;
  function look() {
    frame = 0;
    const now = performance.now();
    // While the page flies past, nothing starts. It waits for where the guest
    // lands.
    const flying = speed(now) > 1.3,
      glancing = now - moved > glance,
      stopped = now - moved > stop;
    // Nothing starts behind the menu. It is asked again as that closes.
    if (page.querySelector(".drawer[open]")) return;
    let waits = !stopped;
    if (!glancing) {
      joined.clear();
      last = -Infinity;
    }
    refresh(glancing);
    for (const scene of scenes) {
      const { title } = scene;
      if (title && !scene.began) {
        const passed = box(title.parts[0]).bottom < 0;
        if (passed) playTitle(scene, title);
        else if (
          !flying &&
          (arrived(title.stage, stopped) ||
            (stopped && title.parts.some(missed)) ||
            (glancing && title.parts.every(whole)))
        ) {
          // Where two sections share the screen, their titles take turns.
          if (scenes.some(opening) || held(scene, now)) waits = true;
          else {
            playTitle(scene, title);
            if (glancing) join(scene, now);
          }
        }
      }
      if (!flying) {
        // Its title may still be below the screen when a guest stops.
        const untitled = stopped && !title?.parts.some(missed);
        const ready = scene.cues.filter((cue, _, cues) => {
          const { stage, lead, follows, enough } = cue;
          return (
            (scene.began || !lead || untitled) &&
            (!follows || follows.began !== undefined) &&
            (arrived(stage, stopped, enough) ||
              (stopped && waitedOn(cue, cues)))
          );
        });
        if (ready.length && held(scene, now)) {
          waits = true;
          ready.length = 0;
        } else if (ready.length && stopped) join(scene, now);
        // The two portraits part from one line, so they start together.
        const pair = ready.some(({ photo }) => photo?.matches(".portrait"));
        scene.cues = scene.cues.filter((cue) => {
          if (!ready.includes(cue) && !(pair && cue.photo)) return true;
          playCue(scene, cue, stopped);
          // The words that belong to it may be in view already.
          waits = true;
          return false;
        });
      }
      keepUp(scene, now);
    }
    if (scenes.every((scene) => !scene.cues.length && scene.began))
      waits = !stopped;
    if (waits) ask();
  }
  // A guest who keeps moving gets the rest more quickly, and one who pauses to
  // look gets it at its own pace again. What is on its way off the screen
  // hurries alone: the next piece, just coming in, is not rushed with it.
  function keepUp(scene: Scene, now: number) {
    if (!runs(scene)) return;
    const { from, playing } = scene;
    if (now - moved > pause) {
      if (playing.some(({ rate }) => rate !== 1) || scene.rate !== 1)
        pace(scene, 1);
      scene.from = { time: now, y: window.scrollY };
      return;
    }
    const past = Math.max(600, now - from.time) / 1000;
    const away = Math.abs(window.scrollY - from.y) / window.innerHeight / past;
    const rate = Math.min(quick, 1 + (away - 0.3) * 1.5);
    if (rate > scene.rate + 0.05) pace(scene, rate);
    for (const piece of playing) {
      const { bottom, height } = box(piece.stage);
      if (bottom < Math.min(window.innerHeight * 0.45, height * 0.8))
        hurry(piece, quick);
    }
  }
  function ask() {
    frame ||= requestAnimationFrame(look);
  }

  // The furthest that the guest has been since the last fresh visit.
  let furthest = 0;
  /* A fresh visit starts with a pause at the opening photograph. What the guest
     has seen below it is made ready again, out of sight. */
  function refresh(paused: boolean) {
    const y = window.scrollY;
    furthest = Math.max(furthest, y);
    // What was passed quickly is in place for a guest who comes back up to it.
    for (const scene of scenes)
      if (scene.again && pending(scene) && box(scene.section).bottom < 0)
        place(scene, true);
    if (!paused || y > window.innerHeight * 0.1 || furthest <= y) return;
    const end = document.documentElement.scrollHeight - window.innerHeight;
    scenes = scenes.map((scene) => {
      const { section } = scene;
      if (!dear.includes(section.id) || pending(scene) || runs(scene))
        return scene;
      // A guest who only had a peep at it has not seen it yet. By then its top
      // has come up into the first third of the screen.
      const reach = box(section).top + y - window.innerHeight / 3;
      if (furthest < Math.min(reach, end)) return scene;
      const [next] = plan(page, section.id);
      const parts = [...(next.title?.parts ?? []), ...next.cues.flatMap(hides)];
      if (parts.some((part) => box(part).top < window.innerHeight))
        return scene;
      section.dataset.again = "";
      prepare(next);
      for (const { stage } of next.cues)
        stage.dispatchEvent(new CustomEvent(rewound));
      return next;
    });
    furthest = y;
  }
  // The menu takes a guest straight to something, which has to be there.
  function jump({ target }: Event) {
    const link = (target as Element).closest('a[href^="#"]');
    if (!link || link.matches(".scroll")) return;
    for (const scene of scenes)
      if (scene.again && pending(scene)) place(scene, true);
  }

  const pending = ({ began, cues }: Scene) => !began || cues.length > 0;
  // Shows all that still waits in a section, without a movement if `quietly`.
  function place(scene: Scene, quietly = false) {
    if (!scene.began) scene.clock = over;
    scene.began = true;
    scene.title?.parts.forEach((part) => delete part.dataset.waiting);
    const { cues } = scene;
    scene.cues = [];
    for (const { stage, parts, photo } of cues) {
      parts.forEach((part) => delete part.dataset.waiting);
      photo?.classList.remove("motion-ready");
      tell(stage, { delay: 0, still: quietly });
    }
    scene.rest?.();
  }
  // Brings the moving words, and all that waits in the given sections, to rest.
  function settle(shown: Scene[] = []) {
    for (const { playing } of scenes)
      for (const { words } of playing)
        for (const movement of words) movement.finish();
    for (const scene of shown) place(scene);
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
    const scene: Scene = { section: headline, cues: [], ...unplayed() };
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
  page.addEventListener("close", ask, { capture: true, signal });
  page.addEventListener("focusin", use, { signal });
  page.addEventListener("click", use, { signal });
  page.addEventListener("click", jump, { signal });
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
