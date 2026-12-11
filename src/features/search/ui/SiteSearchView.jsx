import { AutoComplete } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import SearchHitView from "./SearchHitView.jsx";

// The search box with its drop-down of results.
const SiteSearchView = ({ value, onChange, hits, onPick, onFocus, inputRef, labels }) => (
  <AutoComplete
    className="ag-search"
    options={hits.map((h) => ({ value: h.id, target: h.target, label: <SearchHitView {...h} communityLabel={labels.community} /> }))}
    value={value}
    onChange={onChange}
    onSelect={(_, option) => onPick(option.target)}
    notFoundContent={labels.empty}
    onFocus={onFocus}
    popupMatchSelectWidth={420}
    defaultActiveFirstOption
    ref={inputRef}
    prefix={<SearchOutlined />}
    placeholder={labels.placeholder}
    aria-label={labels.placeholder}
    allowClear
  />
);

export default SiteSearchView;
