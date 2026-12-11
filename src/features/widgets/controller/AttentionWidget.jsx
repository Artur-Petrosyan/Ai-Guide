import useAttentionWidget from "../model/hooks/useAttentionWidget.js";
import AttentionWidgetView from "../ui/AttentionWidgetView.jsx";

// <AttentionWidget initial={8} />
const AttentionWidget = (props) => {
  const widget = useAttentionWidget(props);
  return <AttentionWidgetView {...widget} />;
};

export default AttentionWidget;
