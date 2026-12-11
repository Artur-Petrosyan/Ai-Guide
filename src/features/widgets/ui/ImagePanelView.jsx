// One tier in the image calculator's drawing: the resized image, its patch grid and a title.
const ImagePanelView = ({ x0, x, y, rw, rh, grid, gridOpacity, title }) => (
  <g>
    <rect x={x} y={y} width={rw} height={rh} className="soft" />
    <path d={grid} stroke="currentColor" strokeOpacity={gridOpacity} strokeWidth=".6" fill="none" />
    <rect x={x} y={y} width={rw} height={rh} fill="none" stroke="var(--cob)" strokeWidth="1.5" />
    <text x={x0} y={14} className="s">{title}</text>
  </g>
);

export default ImagePanelView;
