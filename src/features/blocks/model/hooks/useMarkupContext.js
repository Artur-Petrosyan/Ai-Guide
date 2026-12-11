import { useNavigate } from "react-router";
import useSettings from "../../../settings/model/hooks/useSettings.js";

// What a static drawing needs to render: the reader's language and code language, and in-site navigation.
export default function useMarkupContext() {
  const { lang, code } = useSettings();
  const navigate = useNavigate();
  return { lang, code, navigate };
}
