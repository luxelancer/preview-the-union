import { Fragment, type CSSProperties } from "react";

/** One name on the lines that fitNames chose, no wider than its container. */
export const FittedName = ({
  lines,
  wide,
}: {
  lines: string[];
  wide?: number;
}) => (
  <span
    className="fitted"
    style={{ "--wide": wide?.toFixed(2) } as CSSProperties}
  >
    {lines.map((line, n) => (
      <Fragment key={n}>
        {n > 0 && " "}
        <span>{line}</span>
      </Fragment>
    ))}
  </span>
);

/** A name that breaks only between its words. `word` is the widest word of all
    the names that share its size, from widestWord. */
export const WholeWords = ({ text, word }: { text: string; word: number }) => (
  <span
    className="whole-words"
    style={{ "--word": word.toFixed(2) } as CSSProperties}
  >
    {text}
  </span>
);
