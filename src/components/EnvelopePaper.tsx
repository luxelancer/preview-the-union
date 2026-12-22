import type { Theme } from "@/config/types";
import { stationery } from "./stationery";

// Two drawings, 360 units wide, so that neither shape is a stretched copy of
// the other. envelope.css shows the one that suits the screen.
const shapes = {
  // On laptops and phones held sideways.
  wide: { height: 225, flap: 136, sides: 130, fold: 98, detail: 0.68 },
  // On upright phones and tablets.
  tall: { height: 460, flap: 212, sides: 204, fold: 170, detail: 1 },
};

// The flap, or a line inside it that keeps an even distance from its edge.
// `top` is how far its upper edge is brought down.
function outline(depth: number, distance: number, top = distance) {
  const slope = depth / 180;
  const drop = distance * Math.hypot(1, slope);
  const left = (top + drop) / slope;
  // The tip is rounded over this width on either side.
  const tip = distance ? 14 : 18;
  const y = (across: number) => +(depth - drop - across * slope).toFixed(2);
  const x = +left.toFixed(2);
  return `M${x} ${top}H${360 - x}L${180 + tip} ${y(tip)}Q180 ${y(2)} ${180 - tip} ${y(tip)}Z`;
}

function Stops({ of }: { of: [number, string, number][] }) {
  return of.map(([offset, colour, opacity]) => (
    <stop
      key={offset}
      offset={offset}
      stopColor={colour}
      stopOpacity={opacity}
    />
  ));
}

export function EnvelopePaper({
  shape,
  theme,
}: {
  shape: keyof typeof shapes;
  theme: Theme;
}) {
  const { grain, linen, fold, side, lining, flap } = stationery[theme];
  const { height, flap: depth, sides, fold: peak, detail } = shapes[shape];
  const id = (name: string) => `${shape}-${name}`;
  const fill = (name: string) => `url(#${id(name)})`;
  const sheet = (to: number) => ({
    viewBox: `0 0 360 ${to}`,
    preserveAspectRatio: "none",
    "aria-hidden": true,
  });
  // One panel of paper: its colour, the fall of light, then its surface.
  const paper = (d: string, light: string) => (
    <>
      <path d={d} />
      <path d={d} fill={fill(light)} />
      <path className="grain" d={d} fill={fill("grain")} />
      {linen && <path className="linen" d={d} fill={fill("linen")} />}
    </>
  );
  const rise = (height - peak) / 180;
  const pocket = `M0 ${height} 164 ${peak + 16 * rise}Q180 ${peak + 2 * rise} 196 ${peak + 16 * rise}L360 ${height}Z`;
  const back = `M0 0H360V${height}H0Z`;
  return (
    <span className={"envelope-paper " + shape}>
      <svg className="lining" {...sheet(height)}>
        <path d={back} />
        {lining && <path d={back} fill={fill("lining")} />}
      </svg>
      <svg className="pocket" {...sheet(height)}>
        <defs>
          <pattern
            id={id("grain")}
            width="220"
            height="220"
            patternUnits="userSpaceOnUse"
            patternTransform={`scale(${detail})`}
          >
            <image href={grain} width="220" height="220" />
          </pattern>
          {linen && (
            <pattern
              id={id("linen")}
              width="150"
              height="150"
              patternUnits="userSpaceOnUse"
              patternTransform={`scale(${detail})`}
            >
              <image href={linen} width="150" height="150" />
            </pattern>
          )}
          {lining && (
            <pattern
              id={id("lining")}
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
              patternTransform={`scale(${0.62 * detail})`}
            >
              {lining}
            </pattern>
          )}
          <linearGradient id={id("fold")} x2="0" y2="1">
            <Stops of={fold} />
          </linearGradient>
          <linearGradient id={id("side")}>
            <Stops of={side} />
          </linearGradient>
          <linearGradient
            id={id("foil")}
            gradientUnits="userSpaceOnUse"
            x1="20"
            x2="340"
            y2="90"
          >
            <stop stopColor="#b98a4c" />
            <stop offset=".22" stopColor="#f6e2b4" />
            <stop offset=".45" stopColor="#c0925a" />
            <stop offset=".68" stopColor="#f2d9a4" />
            <stop offset="1" stopColor="#a87a40" />
          </linearGradient>
        </defs>
        <g className="side">
          {paper(`M0 0 180 ${sides}V${height}H0Z`, "side")}
        </g>
        <g className="side right">
          {paper(`M360 0 180 ${sides}V${height}H360Z`, "side")}
        </g>
        <g className="fold">{paper(pocket, "fold")}</g>
      </svg>
      <svg
        className="flap"
        style={{ height: (depth / height) * 100 + "%" }}
        {...sheet(depth)}
      >
        <g className="front">
          {paper(outline(depth, 0), "fold")}
          {flap(
            (distance, top = distance) =>
              outline(depth, distance * detail, top * detail),
            fill("foil"),
          )}
        </g>
        <g className="back">
          <path d={outline(depth, 0)} />
          {lining && <path d={outline(depth, 0)} fill={fill("lining")} />}
        </g>
      </svg>
    </span>
  );
}
