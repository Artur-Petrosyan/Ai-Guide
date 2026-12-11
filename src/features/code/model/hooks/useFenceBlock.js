import { useMemo } from "react";
import { fenceBlock } from "../utils/codeText.js";

// A markdown fence (the children MDX gives to `pre`) as code block props, or null if it isn't a fence.
export default function useFenceBlock(children) {
  return useMemo(() => fenceBlock(children), [children]);
}
