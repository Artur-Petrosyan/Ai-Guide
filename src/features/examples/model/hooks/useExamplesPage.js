import { useMemo } from "react";
import { useParams } from "react-router";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { fileCount, fileSize, findFile, folderEntries } from "../utils/examplesTree.js";

// /examples/… — the runnable examples: a folder shows its files (and its README), a file shows its code.
export default function useExamplesPage() {
  const { lang, t } = useTexts();
  const path = (useParams()["*"] || "").replace(/\/+$/, "");
  const file = findFile(path);
  const prefix = path ? `${path}/` : "";
  const entries = useMemo(() => folderEntries(prefix), [prefix]);
  const isFolder = !file && (path === "" || entries.folders.length + entries.files.length > 0);
  const readme = isFolder ? entries.files.find((f) => /^readme\.md$/i.test(f.path.slice(prefix.length))) : null;
  const parts = path ? path.split("/") : [];

  return {
    t,
    path,
    title: path ? parts[parts.length - 1] : t("examples"),
    crumbs: parts.map((name, i) => ({ name, href: i === parts.length - 1 ? null : `/examples/${parts.slice(0, i + 1).join("/")}` })),
    filePath: file ? file.path : null,
    isFolder,
    folders: isFolder ? entries.folders.map(([name, count]) => ({ name, href: `/examples/${prefix}${name}`, meta: fileCount(count, lang) })) : [],
    files: isFolder ? entries.files.map((f) => ({ path: f.path, name: f.path.slice(prefix.length), href: `/examples/${f.path}`, meta: fileSize(f.size) })) : [],
    readmePath: readme ? readme.path : null,
  };
}
