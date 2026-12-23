/* Twelve tiles rise one after another and lock together into one photograph.
   They carry the picture that the page already shows, framed exactly as it is
   there, and leave the photograph itself behind when the last has
   settled. */
import { afterwards } from "./text-motion";

const across = 4,
  down = 3;
const duration = 1620,
  step = 55;
const settle = "cubic-bezier(0.2, 0.8, 0.2, 1)";
// The longest that a slow connection holds the tiles back.
const patience = 2500;
// How far below its place a tile starts, against its own height.
const rise = 0.26;

const assembled = duration + (across * down - 1) * step;

export function assemble(photo: HTMLImageElement, delay: number) {
  const { width, height } = photo.getBoundingClientRect();
  // Whole pixels, so that no seam shows between two tiles.
  const line = (size: number, part: number) =>
    part === 1 ? size : Math.round(size * part);

  const tiles = document.createElement("div");
  tiles.className = "tiles";
  tiles.ariaHidden = "true";
  const movements: Animation[] = [];
  for (let j = 0; j < across * down; j++) {
    const column = j % across,
      row = Math.floor(j / across);
    const x = line(width, column / across),
      y = line(height, row / down);
    const tile = document.createElement("div");
    const tall = line(height, (row + 1) / down) - y;
    Object.assign(tile.style, {
      left: x + "px",
      top: y + "px",
      width: line(width, (column + 1) / across) - x + "px",
      height: tall + "px",
    });
    // A copy of the whole photograph, moved so that this tile shows its part.
    const copy = photo.cloneNode() as HTMLImageElement;
    copy.alt = "";
    copy.loading = "eager";
    copy.decoding = "sync";
    delete copy.dataset.waiting;
    Object.assign(copy.style, {
      inset: "auto",
      left: -x + "px",
      top: -y + "px",
      width: width + "px",
      height: height + "px",
    });
    tile.append(copy);
    tiles.append(tile);
    movements.push(
      tile.animate(
        {
          opacity: [0, 1],
          transform: [`translateY(${tall * rise}px) scale(0.83)`, "none"],
        },
        { duration, delay: delay + j * step, easing: settle, fill: "both" },
      ),
    );
  }
  photo.after(tiles);
  movements.push(
    photo.animate(
      { opacity: [0, 0] },
      { duration: assembled, delay, fill: "backwards" },
    ),
  );
  const loaded = photo.complete;
  if (!loaded) {
    photo.loading = "eager";
    movements.forEach((movement) => movement.pause());
    void Promise.race([
      photo.decode().catch(() => {}),
      new Promise((done) => setTimeout(done, patience)),
    ]).then(() => {
      for (const movement of movements)
        if (movement.playState === "paused") movement.play();
    });
  }
  afterwards(movements, delay + assembled + (loaded ? 0 : patience), () => {
    tiles.remove();
    document.dispatchEvent(new Event("viewchange"));
  });
  return movements;
}
