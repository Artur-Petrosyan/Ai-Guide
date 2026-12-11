import { useEffect, useState } from "react";

// The lesson's h2/h3 headings for the table of contents (ids come from rehype-slug). Read again whenever the
// article changes (the lesson loads lazily, code highlights later).
export default function useHeadings(ref, key) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () =>
      setItems(
        [...el.querySelectorAll("h2[id], h3[id]")].map((h) => ({
          key: h.id,
          href: `#${h.id}`,
          title: h.firstChild?.textContent || h.textContent,
          level: h.tagName === "H2" ? 2 : 3,
        })),
      );
    read();
    const obs = new MutationObserver(read);
    obs.observe(el, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [ref, key]);
  return items;
}
