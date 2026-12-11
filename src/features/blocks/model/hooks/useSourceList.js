import { sourceById } from "../../../lessons/model/data/sources.js";
import useSourceLabels from "./useSourceLabels.js";

// <SourceList ids={[…]}>: each id with its source from the registry (null if unknown).
export default function useSourceList({ ids }) {
  return { items: ids.map((id) => ({ id, source: sourceById(id) || null })), labels: useSourceLabels() };
}
