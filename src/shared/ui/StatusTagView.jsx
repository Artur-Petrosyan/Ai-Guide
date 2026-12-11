import { Tag } from "antd";

const COLORS = { draft: "default", review: "gold", published: "green" };

// The status of a lesson by an author: draft, in review, published. label: the status in words.
const StatusTagView = ({ status, label }) => <Tag color={COLORS[status]}>{label}</Tag>;

export default StatusTagView;
