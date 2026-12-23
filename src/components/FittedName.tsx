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
