/* The two movements that every line of text uses. A title opens large and draws
   back into its place. Everything else slides out from behind the picture it
   belongs to. Only size, position and timing change, never the lettering. */

const draw = "cubic-bezier(0.72, 0, 0.1, 1)";
const slide = "cubic-bezier(0.3, 0.62, 0.12, 1)";
const titleTime = 1600;
// Keeps the ends of letters and the outlines of buttons clear of a cut.
const spare = 6;
const open = -999;

interface Run {
  text: string;
  x: number;
  y: number;
  right: number;
  height: number;
  style: CSSStyleDeclaration;
}

// Reads where the browser has set each line, so that a copy can lie exactly
// over it.
function lines(part: Element) {
  const runs: Run[] = [];
  const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    const node = texts.currentNode as Text;
    let run: Run | undefined;
    for (let j = 0; j < node.length; j++) {
      range.setStart(node, j);
      range.setEnd(node, j + 1);
      // For the first letter of a new line, Safari also gives an empty box at the
      // end of the line before.
      const boxes = [...range.getClientRects()];
      const box = boxes.find(({ width }) => width) ?? boxes[0];
      if (!box) continue;
      if (!run || Math.abs(box.top - run.y) > 3) {
        run = {
          text: "",
          x: box.left,
          y: box.top,
          right: box.right,
          height: box.height,
          style: getComputedStyle(node.parentElement!),
        };
        runs.push(run);
      }
      run.right = Math.max(run.right, box.right);
      run.text += node.data[j].replace(/\s/, " ");
    }
  }
  return runs.filter((run) => run.text.trim());
}

// The space its words take up, or the whole of a button.
function extent(part: Element) {
  if (part.matches(".btn")) return part.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(part);
  return range.getBoundingClientRect();
}

function around(boxes: DOMRect[]) {
  const left = Math.min(...boxes.map((box) => box.left)),
    top = Math.min(...boxes.map((box) => box.top));
  return new DOMRect(
    left,
    top,
    Math.max(...boxes.map((box) => box.right)) - left,
    Math.max(...boxes.map((box) => box.bottom)) - top,
  );
}

// Tidies up once every movement has ended, even if the browser stalls.
export function afterwards(
  movements: Animation[],
  time: number,
  tidy: () => void,
) {
  let done = false;
  const end = () => {
    if (!done) tidy();
    done = true;
  };
  void Promise.allSettled(movements.map(({ finished }) => finished)).then(end);
  setTimeout(end, time + 1000);
}

/* Draws the parts of a title back from the room it opens in. Moving copies do
   the work while the real title waits unseen in its place. */
export function drawBack(
  parts: HTMLElement[],
  room: DOMRect,
  // A small movement needs only `one` copy, which stays sharp.
  { most = 9, delay = 0, one = false } = {},
) {
  const runs = parts.flatMap(lines);
  if (!runs.length) return [];
  const block = around(
    runs.map(({ x, y, right, height }) => new DOMRect(x, y, right - x, height)),
  );
  const large = Math.min(
    most,
    Math.max(1, Math.min(room.width / block.width, room.height / block.height)),
  );
  const { textAlign } = getComputedStyle(parts[0]);
  const x = block.x + block.width / 2,
    y = block.y + block.height / 2;
  const fromX = textAlign.includes("center")
    ? room.x + room.width / 2
    : room.x + (block.width * large) / 2;
  const fromY = room.y + room.height / 2;

  const copies = document.createElement("div");
  copies.className = "title-copies";
  copies.ariaHidden = "true";
  copies.style.left = window.scrollX + "px";
  copies.style.top = window.scrollY + "px";
  const timing = { duration: titleTime, delay, fill: "both" as const };
  const movements: Animation[] = [];
  for (const run of runs) {
    const dx = run.x - x,
      dy = run.y - y;
    // One copy is set at the large size and one at the final size. They share
    // one path and change over on the way, so the letters are always sharp.
    for (const own of large > 1 && !one ? [large, 1] : [1]) {
      const copy = document.createElement("span");
      const { style } = run;
      copy.textContent = run.text;
      Object.assign(copy.style, {
        font: style.font,
        fontSize: parseFloat(style.fontSize) * own + "px",
        fontVariationSettings: style.fontVariationSettings,
        letterSpacing: (parseFloat(style.letterSpacing) || 0) * own + "px",
        lineHeight: run.height * own + "px",
        textTransform: style.textTransform,
        textShadow: style.textShadow,
        color: style.color,
      });
      copies.append(copy);
      const at = (size: number, cx: number, cy: number) =>
        `translate(${cx + dx * size}px, ${cy + dy * size}px) scale(${size / own})`;
      movements.push(
        copy.animate(
          { transform: [at(large, fromX, fromY), at(1, x, y)] },
          { ...timing, easing: draw },
        ),
        copy.animate(
          large === 1 || one
            ? { opacity: [0, 1, 1], offset: [0, 0.3, 1] }
            : own === 1
              ? { opacity: [0, 0, 1, 1], offset: [0, 0.5, 0.56, 1] }
              : { opacity: [0, 1, 1, 0, 0], offset: [0, 0.2, 0.56, 0.64, 1] },
          timing,
        ),
      );
    }
  }
  document.body.append(copies);
  for (const part of parts)
    movements.push(
      part.animate(
        { opacity: [0, 0] },
        { duration: titleTime, delay, fill: "backwards" },
      ),
    );
  afterwards(movements, delay + titleTime, () => copies.remove());
  return movements;
}

/* Slides lines out from the nearest edge of what they belong to. They start
   wholly behind it. The page decides the direction: words beside a photograph
   on a laptop come out sideways, and the same words under it on a phone come
   down. */
export function slideOut(
  parts: HTMLElement[],
  {
    behind,
    gap = 0,
    column,
    delay = 0,
    step = 80,
  }: {
    behind?: Element | null;
    // How far into the space beside it the edge lies, from 0 to 1.
    gap?: number;
    // The box that holds these lines and nothing else that shows.
    column?: HTMLElement | null;
    delay?: number;
    step?: number;
  },
) {
  if (!parts.length) return [];
  const text = around(parts.map(extent));
  const from = behind?.getBoundingClientRect();
  const sides = from && {
    down: text.top - from.bottom,
    up: from.top - text.bottom,
    right: text.left - from.right,
    left: from.left - text.right,
  };
  const side = sides
    ? (Object.keys(sides) as (keyof typeof sides)[]).reduce((a, b) =>
        sides[b] > sides[a] ? b : a,
      )
    : "down";
  const space = sides ? sides[side] * gap : 0;
  const upright = side === "down" || side === "up";
  const edge = !from
    ? text.top
    : side === "down"
      ? from.bottom + space
      : side === "up"
        ? from.top - space
        : side === "right"
          ? from.right + space
          : from.left - space;
  const travel =
    side === "down"
      ? edge - text.bottom - spare
      : side === "up"
        ? edge - text.top + spare
        : side === "right"
          ? edge - text.right - spare
          : edge - text.left + spare;
  // Cuts away what lies behind the edge, for a box that has moved by `moved`.
  const cut = (box: DOMRect, moved = 0) => {
    const sides = [open, open, open, open];
    if (side === "down") sides[0] = edge - box.top - moved;
    if (side === "left") sides[1] = box.right + moved - edge;
    if (side === "up") sides[2] = box.bottom + moved - edge;
    if (side === "right") sides[3] = edge - box.left - moved;
    return `inset(${sides.map((value) => value + "px").join(" ")})`;
  };
  // One still cut on the column is far lighter than one on each moving line.
  if (column) column.style.clipPath = cut(column.getBoundingClientRect());
  const duration = Math.min(1700, 1150 + Math.abs(travel) * 0.9);
  const movements = parts.map((part, j) => {
    // The line that goes furthest leaves first, so that none overtakes another.
    const turn = side === "down" ? parts.length - 1 - j : j;
    const box = part.getBoundingClientRect();
    const frame = (moved: number) => ({
      transform: `translate${upright ? "Y" : "X"}(${moved}px)`,
      ...(column ? {} : { clipPath: cut(box, moved) }),
    });
    return part.animate([frame(travel), frame(0)], {
      duration,
      delay: delay + turn * step,
      easing: slide,
      fill: "backwards",
    });
  });
  afterwards(movements, delay + parts.length * step + duration, () => {
    if (column) column.style.clipPath = "";
  });
  return movements;
}

export function fadeIn(part: Element, delay: number) {
  return part.animate(
    { opacity: [0, 1] },
    {
      duration: 900,
      delay,
      easing: "cubic-bezier(0.3, 0, 0.5, 1)",
      fill: "backwards",
    },
  );
}
