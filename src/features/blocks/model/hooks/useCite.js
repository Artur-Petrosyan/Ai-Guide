import { sourceById } from "../../../lessons/model/data/sources.js";
import useSourceLabels from "./useSourceLabels.js";

// <Cite id="…">: the source from the registry (null if the id is unknown) and the labels.
export default function useCite({ id }) {
  return { id, source: sourceById(id) || null, labels: useSourceLabels() };
}
