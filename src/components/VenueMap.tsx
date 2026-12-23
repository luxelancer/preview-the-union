import { outlines } from "@/lib/venue-map";

const drawn = outlines();

// Stands in for the venue's photograph when there is none: a pin on a quiet map
// of made-up streets. It moves in src/lib/venue-map.ts. See venue-map.css.
export function VenueMap() {
  return (
    <svg className="venue-map" viewBox="-500 -500 1000 1000" aria-hidden="true">
      <clipPath id="signal-reach">
        <circle />
      </clipPath>
      <pattern
        id="map-trees"
        width="13"
        height="13"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(30)"
      >
        <circle cx="6.5" cy="6.5" r="1.5" />
      </pattern>
      <g className="filled">
        <path data-part="quarters" d={drawn.quarters} />
        <path data-part="gardens" d={drawn.gardens} />
        <path className="trees" data-part="gardens" d={drawn.gardens} />
        <path data-part="lanes" d={drawn.lanes} />
        <path data-part="river" d={drawn.river} />
        <path className="current" data-part="river" d={drawn.river} />
      </g>
      <path data-part="streets" d={drawn.streets} />
      <path data-part="roads" d={drawn.roads} />
      <path data-part="avenues" d={drawn.avenues} />
      <circle className="place" r="30" />
      <circle className="halo" r="62" />
      <circle className="halo" r="108" />
      <circle className="halo" r="168" />
      <circle className="signal" />
      <circle className="signal" />
      <ellipse className="shadow" rx="15" ry="5" />
      <g className="pin">
        <path d="M0 0S-34-34-34-62C-34-84-19-98 0-98S34-84 34-62C34-34 0 0 0 0Z" />
        <circle cy="-63" r="14" />
        <circle className="rim" cy="-63" r="19" />
      </g>
    </svg>
  );
}
