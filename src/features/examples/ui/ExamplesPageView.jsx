import { Link } from "react-router";
import { Alert, Breadcrumb } from "antd";
import { FileOutlined, FolderOutlined } from "@ant-design/icons";

// The examples browser: breadcrumbs, the folder or file name, then the folder's contents (and its README) or the
// file. fileView, readmeView: the elements that show a file.
const ExamplesPageView = ({ t, path, title, crumbs, isFolder, folders, files, fileView, readmeView }) => (
  <article className="ag-prose">
    <Breadcrumb
      items={[
        { title: <Link to="/">{t("home")}</Link> },
        { title: path ? <Link to="/examples">{t("examples")}</Link> : t("examples") },
        ...crumbs.map((c) => ({ title: c.href ? <Link to={c.href}>{c.name}</Link> : c.name })),
      ]}
      style={{ marginBottom: 16 }}
    />
    <h1>{title}</h1>
    {!path && <p className="ag-lead">{t("examplesLead")}</p>}
    {fileView}
    {isFolder && (
      <>
        <ul className="ag-files">
          {folders.map((f) => (
            <li key={f.name}>
              <FolderOutlined /> <Link to={f.href}>{f.name}/</Link>
              <span className="ag-files-meta">{f.meta}</span>
            </li>
          ))}
          {files.map((f) => (
            <li key={f.path}>
              <FileOutlined /> <Link to={f.href}>{f.name}</Link>
              <span className="ag-files-meta">{f.meta}</span>
            </li>
          ))}
        </ul>
        {readmeView}
      </>
    )}
    {!fileView && !isFolder && <Alert type="warning" showIcon title={t("notFound")} description={path} />}
  </article>
);

export default ExamplesPageView;
