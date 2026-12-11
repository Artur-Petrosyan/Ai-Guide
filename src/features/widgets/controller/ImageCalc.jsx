import useImageCalc from "../model/hooks/useImageCalc.js";
import ImageCalcView from "../ui/ImageCalcView.jsx";

// <ImageCalc />: how many tokens an image costs.
const ImageCalc = () => {
  const props = useImageCalc();
  return <ImageCalcView {...props} />;
};

export default ImageCalc;
