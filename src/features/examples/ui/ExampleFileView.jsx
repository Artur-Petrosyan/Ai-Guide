import { Alert, Spin } from "antd";

// One example file: its code (an element), and links to open it as it is or download it.
const ExampleFileView = ({ t, path, status, code, raw, downloadName }) => {
  if (status === "loading") return <Spin />;
  if (status === "failed") return <Alert type="error" showIcon title={t("notFound")} description={path} />;
  return (
    <>
      {code}
      <p className="ag-files-raw">
        <a href={raw} target="_blank" rel="noreferrer">{t("rawFile")}</a>
        {" · "}
        <a href={raw} download={downloadName}>{t("download")}</a>
      </p>
    </>
  );
};

export default ExampleFileView;
