import { useEffect, useState } from "react";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { encodedRawUrl, rawUrl } from "../utils/examplesTree.js";

// One example file: its text fetched from /examples-raw/, and the links to open or download it.
export default function useExampleFile({ path }) {
  const { t } = useTexts();
  const [state, setState] = useState({ path: null, text: "", error: null });
  useEffect(() => {
    let live = true;
    fetch(encodedRawUrl(path))
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status}`))))
      .then((text) => live && setState({ path, text, error: null }))
      .catch((error) => live && setState({ path, text: "", error }));
    return () => {
      live = false;
    };
  }, [path]);
  return {
    t,
    path,
    status: state.path !== path && !state.error ? "loading" : state.error ? "failed" : "ready",
    text: state.text,
    raw: rawUrl(path),
    downloadName: path.split("/").pop(),
  };
}
