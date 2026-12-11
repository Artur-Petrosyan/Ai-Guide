import usePlayer from "../model/hooks/usePlayer.js";
import PlayerView from "../ui/PlayerView.jsx";

// <Player spec={…} /> in a lesson: an animation you step through.
const Player = ({ spec }) => {
  const props = usePlayer({ spec });
  return <PlayerView {...props} />;
};

export default Player;
