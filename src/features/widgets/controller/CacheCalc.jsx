import useCacheCalc from "../model/hooks/useCacheCalc.js";
import CacheCalcView from "../ui/CacheCalcView.jsx";

// <CacheCalc />: does the prompt cache pay off?
const CacheCalc = () => {
  const props = useCacheCalc();
  return <CacheCalcView {...props} />;
};

export default CacheCalc;
