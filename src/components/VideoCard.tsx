import {
  Check,
  CheckCheck,
  Clock3,
  Download,
  Ellipsis,
  FolderPlus,
  ListPlus,
  Play,
  Radio,
} from "lucide-react";
import { image } from "../data";
import type { Video } from "../data";
import Avatar from "./Avatar";
type Props = {
  video: Video;
  isHistory: boolean;
  isSaved: boolean;
  menuOpen: boolean;
  onPlay: (v: Video) => void;
  onToggleSave: (v: Video) => void;
  onQueue: (v: Video) => void;
  onSavePlaylist: (v: Video) => void;
  onDownload: (v: Video) => void;
  onToggleMenu: () => void;
};
export default function VideoCard({
  video,
  isHistory,
  isSaved,
  menuOpen,
  onPlay,
  onToggleSave,
  onQueue,
  onSavePlaylist,
  onDownload,
  onToggleMenu,
}: Props) {
  return (
    <article className="video-card">
      <button
        className="thumbnail"
        onClick={() => onPlay(video)}
        aria-label={`Play ${video.title}`}
      >
        <img
          src={image(video.image)}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!e.currentTarget.dataset.fallback) {
              e.currentTarget.dataset.fallback = "true";
              e.currentTarget.src = image("forest");
            }
          }}
        />
        <span className="thumbnail-shade" />
        <span className="hover-play">
          <Play size={24} fill="currentColor" />
        </span>
        {video.source && (
          <span className="source-tag">
            {video.source.kind === "youtube" ? "YouTube" : "PeerTube"}
          </span>
        )}
        <span className="duration">{video.duration}</span>
        {isHistory && <span className="history-progress" />}
      </button>
      <div className="video-info">
        <Avatar initials={video.initials} color={video.color} />
        <div className="video-copy">
          <button className="video-title" onClick={() => onPlay(video)}>
            {video.title}
          </button>
          <div className="channel-name">
            {video.channel}
            {video.source ? <Radio size={12} /> : <CheckCheck size={12} />}
          </div>
          <div className="video-meta">
            {video.views} views <span>·</span> {video.age}
          </div>
        </div>
        <div className="card-menu-wrap">
          <button
            className="icon-button card-more"
            aria-label={`More options for ${video.title}`}
            aria-expanded={menuOpen}
            onClick={onToggleMenu}
          >
            <Ellipsis size={19} />
          </button>
          {menuOpen && (
            <div className="dropdown card-dropdown">
              <button onClick={() => onToggleSave(video)}>
                {isSaved ? <Check size={16} /> : <Clock3 size={16} />}
                {isSaved ? "Remove from Watch later" : "Watch later"}
              </button>
              <button onClick={() => onQueue(video)}>
                <ListPlus size={16} />
                Add to queue
              </button>
              <button onClick={() => onSavePlaylist(video)}>
                <FolderPlus size={16} />
                Save to playlist
              </button>
              <button onClick={() => onDownload(video)}>
                <Download size={16} />
                {video.source ? "Downloads unavailable" : "Download demo clip"}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
