import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { Alert, Breadcrumb, Spin } from "antd";
import { FileOutlined, FolderOutlined } from "@ant-design/icons";
import INDEX from "../generated/examples-index.json";
import { useSettings } from "../app/settings.jsx";
import { CodeBlock } from "../components/code/CodeTabs.jsx";
import { t } from "../i18n/ui.js";

const RAW = `${import.meta.env.BASE_URL}examples-raw/`;
const size = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
// "1 file, 2 files" / "1 файл, 2 файла, 5 файлов"
function fileCount(n, lang) {
  if (lang !== "ru") return `${n} ${n === 1 ? "file" : "files"}`;
  const d = n % 10;
  const dd = n % 100;
  const word = d === 1 && dd !== 11 ? "файл" : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? "файла" : "файлов";
  return `${n} ${word}`;
}

// /examples/… — the runnable examples: a folder shows its files (and its README), a file shows its code.
export default function ExamplesPage() {
  const { lang } = useSettings();
  const path = (useParams()["*"] || "").replace(/\/+$/, "");
  const file = INDEX.find((f) => f.path === path);
  const prefix = path ? `${path}/` : "";
  const entries = useMemo(() => {
    const folders = new Map();
    const files = [];
    for (const f of INDEX) {
      if (!f.path.startsWith(prefix)) continue;
      const rest = f.path.slice(prefix.length);
      const slash = rest.indexOf("/");
      if (slash === -1) files.push(f);
      else {
        const name = rest.slice(0, slash);
        folders.set(name, (folders.get(name) || 0) + 1);
      }
    }
    return { folders: [...folders], files };
  }, [prefix]);
  const isFolder = !file && (path === "" || entries.folders.length + entries.files.length > 0);
  const readme = isFolder ? entries.files.find((f) => /^readme\.md$/i.test(f.path.slice(prefix.length))) : null;

  const parts = path ? path.split("/") : [];
  const crumbs = [
    { title: <Link to="/">{t(lang, "home")}</Link> },
    { title: path ? <Link to="/examples">{t(lang, "examples")}</Link> : t(lang, "examples") },
    ...parts.map((p, i) => ({
      title: i === parts.length - 1 ? p : <Link to={`/examples/${parts.slice(0, i + 1).join("/")}`}>{p}</Link>,
    })),
  ];

  return (
    <article className="ag-prose">
      <Breadcrumb items={crumbs} style={{ marginBottom: 16 }} />
      <h1>{path ? parts[parts.length - 1] : t(lang, "examples")}</h1>
      {!path && <p className="ag-lead">{t(lang, "examplesLead")}</p>}
      {file && <FileView path={file.path} lang={lang} />}
      {isFolder && (
        <>
          <ul className="ag-files">
            {entries.folders.map(([name, count]) => (
              <li key={name}>
                <FolderOutlined /> <Link to={`/examples/${prefix}${name}`}>{name}/</Link>
                <span className="ag-files-meta">{fileCount(count, lang)}</span>
              </li>
            ))}
            {entries.files.map((f) => (
              <li key={f.path}>
                <FileOutlined /> <Link to={`/examples/${f.path}`}>{f.path.slice(prefix.length)}</Link>
                <span className="ag-files-meta">{size(f.size)}</span>
              </li>
            ))}
          </ul>
          {readme && <FileView path={readme.path} lang={lang} />}
        </>
      )}
      {!file && !isFolder && <Alert type="warning" showIcon title={t(lang, "notFound")} description={path} />}
    </article>
  );
}

function FileView({ path, lang }) {
  const [state, setState] = useState({ path: null, text: "", error: null });
  useEffect(() => {
    let live = true;
    fetch(RAW + path.split("/").map(encodeURIComponent).join("/"))
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status}`))))
      .then((text) => live && setState({ path, text, error: null }))
      .catch((error) => live && setState({ path, text: "", error }));
    return () => {
      live = false;
    };
  }, [path]);
  if (state.path !== path && !state.error) return <Spin />;
  if (state.error) return <Alert type="error" showIcon title={t(lang, "notFound")} description={path} />;
  return (
    <>
      <CodeBlock text={state.text} file={path} />
      <p className="ag-files-raw">
        <a href={RAW + path} target="_blank" rel="noreferrer">{t(lang, "rawFile")}</a>
        {" · "}
        <a href={RAW + path} download={path.split("/").pop()}>{t(lang, "download")}</a>
      </p>
    </>
  );
}
