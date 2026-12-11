import useTexts from "../../settings/model/hooks/useTexts.js";
import NotFoundView from "../ui/NotFoundView.jsx";

// Any address the site doesn't know.
const NotFound = () => {
  const { t } = useTexts();
  return <NotFoundView message={t("notFound")} homeLabel={t("home")} />;
};

export default NotFound;
