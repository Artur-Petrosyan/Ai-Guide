import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { loadCommunity, loadEngine, tokenize } from "../utils/searchEngine.js";
import { snippetParts } from "../utils/searchSnippet.js";
import { buildQuery } from "../utils/searchTerms.js";

// The search box in the header: what the reader typed, the hits in their language and for their coding agent
// (lessons by authors too, when the server is there), "/" to focus, and going to the picked section.
export default function useSiteSearch() {
  const { lang, t } = useTexts();
  const { agent } = useSettings();
  const { available } = useAuth();
  const withCommunity = available === true;
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [hits, setHits] = useState([]);
  const inputRef = useRef(null);

  // "/" focuses the search, as in the handbooks
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target instanceof Element ? e.target : null; // the target can be the document itself
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !el?.closest("input, textarea, select, [contenteditable]")) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (!q) {
      setHits([]);
      return undefined;
    }
    let live = true;
    loadEngine().then(async (ms) => {
      if (withCommunity) await loadCommunity(ms);
      if (!live) return;
      const found = ms.search(buildQuery(q, tokenize), { filter: (r) => r.lang === lang && (!r.agent || r.agent === agent) }).slice(0, 12);
      setHits(
        found.map((h) => {
          const community = h.status === "community";
          return {
            id: h.id,
            target: `/${community ? "community" : "learn"}/${h.slug}${h.anchor ? `#${h.anchor}` : ""}`,
            community,
            lesson: h.lesson,
            section: h.anchor ? h.title : null,
            snippet: h.text ? snippetParts(h.text, h.terms) : null,
          };
        }),
      );
    });
    return () => {
      live = false;
    };
  }, [value, lang, agent, withCommunity]);

  return {
    value,
    onChange: setValue,
    hits,
    onPick: (target) => {
      setValue("");
      navigate(target);
    },
    onFocus: () => loadEngine().then((ms) => withCommunity && loadCommunity(ms)),
    inputRef,
    labels: { placeholder: t("search"), empty: value.trim() ? t("searchEmpty") : null, community: t("communityHit") },
  };
}
