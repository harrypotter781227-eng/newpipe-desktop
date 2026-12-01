import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  AudioLines,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  Download,
  ExternalLink,
  Flame,
  Headphones,
  Heart,
  Radio,
  RotateCcw,
  LoaderCircle,
  History,
  ListMusic,
  ListPlus,
  Maximize2,
  Minus,
  Monitor,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Square,
  TvMinimalPlay,
  Users,
  Volume2,
  X,
} from "lucide-react";
import { categories, channels, image, sampleUrl, videos } from "./data";
import type { Video } from "./data";
import { PEERTUBE_INSTANCES, getInstance } from "../shared/peertube-policy.mjs";
import { channelKey } from "./providers/peertube";
import { usePeerTubeFeed } from "./hooks/usePeerTubeFeed";
import { useYouTubeFeed } from "./hooks/useYouTubeFeed";
import { mediaSourceName } from "./providers/media";
import YouTubeSetup from "./components/YouTubeSetup";
import { isRemoteCatalog, isSourcePreferences, mergeCatalog } from "./library";
import type { SourcePreferences } from "./library";
import PlaybackVideo from "./components/PlaybackVideo";
import Avatar from "./components/Avatar";
import VideoCard from "./components/VideoCard";
import "./styles.css";

type Playlist = { id: string; name: string; ids: string[] };
type Preferences = { compact: boolean; autoplay: boolean; dark: boolean };
const curated: Playlist = {
  id: "slow-lane",
  name: "The slow lane",
  ids: ["forest", "desk", "mountains", "architecture", "alps", "japan"],
};
function useStored<T>(
  key: string,
  initial: T,
  validate?: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      const parsed: unknown = JSON.parse(raw);
      if (validate) return validate(parsed) ? parsed : initial;
      return (
        Array.isArray(initial)
          ? Array.isArray(parsed)
          : parsed !== null && typeof parsed === typeof initial
      )
        ? (parsed as T)
        : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage may be disabled in private windows. */
    }
  }, [key, value]);
  return [value, setValue] as const;
}
function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className={`logo-mark ${small ? "small" : ""}`}>
      <span />
      <Play fill="currentColor" strokeWidth={0} />
    </span>
  );
}
function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-heading">
        <h2 id={titleId}>{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export default function App() {
  const [trail, setTrail] = useState({ pages: ["Discover"], index: 0 });
  const page = trail.pages[trail.index];
  const [source, setSource] = useStored<SourcePreferences>(
    "np:source",
    { provider: "demo", instance: "tilvids" },
    isSourcePreferences,
  );
  const [catalog, setCatalog] = useStored<Video[]>(
    "np:catalog",
    [],
    isRemoteCatalog,
  );
  const liveBrowsing =
    source.provider !== "demo" &&
    ["Discover", "Trending", "Search"].includes(page);
  const youtubeLanding =
    source.provider === "youtube" && ["Discover", "Trending"].includes(page);
  const liveSourceName =
    source.provider === "youtube"
      ? "YouTube"
      : getInstance(source.instance).name;
  const [extractorRevision, setExtractorRevision] = useState(0);
  const [category, setCategory] = useState("All");
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const peerFeed = usePeerTubeFeed(
    liveBrowsing && source.provider === "peertube",
    source.instance,
    page === "Search" ? "search" : page === "Trending" ? "trending" : "browse",
    query,
  );
  const youtubeFeed = useYouTubeFeed(
    source.provider === "youtube" && page === "Search" && !!query.trim(),
    query,
    extractorRevision,
  );
  const liveFeed = source.provider === "youtube" ? youtubeFeed : peerFeed;
  const allVideos = [
    ...new Map(
      [...videos, ...catalog, ...peerFeed.videos, ...youtubeFeed.videos].map(
        (v) => [v.id, v],
      ),
    ).values(),
  ];
  const channelEntries = [
    ...new Map(
      [
        ...channels.map((c) => ({ ...c, key: c.name })),
        ...allVideos
          .filter((v) => v.source)
          .map((v) => ({
            name: v.channel,
            key: channelKey(v),
            initials: v.initials,
            color: v.color,
            detail: `${mediaSourceName(v)} · Previously discovered`,
          })),
      ].map((c) => [c.key, c]),
    ).values(),
  ];
  const [saved, setSaved] = useStored<string[]>("np:saved", [
    "forest",
    "mountains",
    "japan",
  ]);
  const [history, setHistory] = useStored<string[]>("np:history", []);
  const [subscriptions, setSubscriptions] = useStored<string[]>(
    "np:subscriptions",
    ["The Local Project", "Kraig Adams"],
  );
  const [playlists, setPlaylists] = useStored<Playlist[]>("np:playlists", [
    curated,
  ]);
  const [downloads, setDownloads] = useStored<string[]>("np:downloads", []);
  const [prefs, setPrefs] = useStored<Preferences>("np:preferences", {
    compact: false,
    autoplay: false,
    dark: false,
  });
  const [activePlaylist, setActivePlaylist] = useState(curated.id);
  const [player, setPlayer] = useState<Video | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const pinnedIds = () =>
    new Set([
      ...saved,
      ...history,
      ...playlists.flatMap((p) => p.ids),
      ...queue,
    ]);
  useEffect(() => {
    if (liveFeed.videos.length)
      setCatalog((previous) =>
        mergeCatalog(previous, liveFeed.videos, pinnedIds()),
      );
  }, [liveFeed.videos]);
  const remember = (video: Video) => {
    if (video.source)
      setCatalog((previous) => mergeCatalog(previous, [video], pinnedIds()));
  };
  const [settings, setSettings] = useState(false);
  const [about, setAbout] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [addToPlaylist, setAddToPlaylist] = useState<Video | null>(null);
  const [popover, setPopover] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [playing, setPlaying] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  };
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.dark ? "dark" : "light";
  }, [prefs.dark]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setPopover(null);
        setMenu(null);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  useEffect(() => {
    const listener = (e: MouseEvent) => {
      if (!(e.target as Element).closest(".popover-anchor, .card-menu-wrap")) {
        setPopover(null);
        setMenu(null);
      }
    };
    document.addEventListener("click", listener);
    return () => document.removeEventListener("click", listener);
  }, []);
  const navigate = (next: string) => {
    if (next !== page)
      setTrail((t) => ({
        pages: [...t.pages.slice(0, t.index + 1), next],
        index: t.index + 1,
      }));
    setCategory("All");
    setMenu(null);
    setPopover(null);
    document
      .querySelector(".main-scroll")
      ?.scrollTo({ top: 0, behavior: "smooth" });
  };
  const chooseSource = (provider: SourcePreferences["provider"]) => {
    setSource((current) => ({ ...current, provider }));
    setInput("");
    setQuery("");
    navigate("Discover");
  };
  const play = (video: Video) => {
    remember(video);
    setPlayer(video);
    setHistory((h) =>
      [video.id, ...h.filter((id) => id !== video.id)].slice(0, 200),
    );
    setMenu(null);
  };
  const toggleSave = (video: Video) => {
    remember(video);
    const exists = saved.includes(video.id);
    setSaved((s) =>
      exists ? s.filter((id) => id !== video.id) : [...s, video.id],
    );
    notify(exists ? "Removed from Watch later" : "Saved to Watch later");
    setMenu(null);
  };
  const enqueue = (video: Video) => {
    remember(video);
    setQueue((q) => [...q, video.id]);
    notify("Added to your playback queue");
    setMenu(null);
  };
  const downloadSample = (video: Video) => {
    if (video.source) {
      notify(
        `${video.source.kind === "youtube" ? "YouTube" : "PeerTube"} downloads are not implemented yet. No sample will be downloaded.`,
      );
      setMenu(null);
      return;
    }
    const a = document.createElement("a");
    a.href = sampleUrl;
    a.download = "newpipe-demo-big-buck-bunny.mp4";
    a.click();
    setDownloads((d) => (d.includes(video.id) ? d : [...d, video.id]));
    notify("Downloading the Big Buck Bunny demo clip");
    setMenu(null);
  };
  const search = (e: FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      setQuery(input.trim());
      navigate("Search");
    }
  };
  const selectedPlaylist =
    playlists.find((p) => p.id === activePlaylist) || playlists[0];
  const playlistResults =
    page === "Search" && category === "All"
      ? playlists.filter((p) =>
          p.name.toLowerCase().includes(query.toLowerCase()),
        )
      : [];
  const channelResults =
    page === "Search" && category === "All"
      ? channelEntries.filter((c) =>
          c.name.toLowerCase().includes(query.toLowerCase()),
        )
      : [];
  let feed = ["Discover", "Trending", "Search"].includes(page)
    ? liveBrowsing
      ? youtubeLanding
        ? []
        : [...liveFeed.videos]
      : [...videos]
    : [...allVideos];
  if (page === "Trending" && !liveBrowsing)
    feed.sort(
      (a, b) =>
        parseFloat(b.views) * (b.views.includes("M") ? 1000 : 1) -
        parseFloat(a.views) * (a.views.includes("M") ? 1000 : 1),
    );
  if (page === "Search" && !liveBrowsing)
    feed = feed.filter((v) =>
      `${v.title} ${v.channel} ${v.category}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  if (page === "Watch later") feed = feed.filter((v) => saved.includes(v.id));
  if (page === "History")
    feed = history
      .map((id) => allVideos.find((v) => v.id === id))
      .filter((v): v is Video => !!v);
  if (page === "Downloads") feed = feed.filter((v) => downloads.includes(v.id));
  if (page === "Subscriptions")
    feed = feed.filter((v) => subscriptions.includes(channelKey(v)));
  if (page === "Playlist")
    feed = (selectedPlaylist?.ids || [])
      .map((id) => allVideos.find((v) => v.id === id))
      .filter((v): v is Video => !!v);
  const visibleCategories = liveBrowsing
    ? ["All", ...new Set(feed.map((v) => v.category))]
    : [...new Set([...categories, ...feed.map((v) => v.category)])];
  if (category !== "All") feed = feed.filter((v) => v.category === category);
  const isDiscover = page === "Discover";
  const title =
    page === "Search"
      ? `Results for “${query}”`
      : page === "Playlist"
        ? selectedPlaylist?.name || "Playlist"
        : page;
  const subtitles: Record<string, string> = {
    Discover: liveBrowsing
      ? source.provider === "youtube"
        ? "Search public videos or paste a YouTube link. Optional Windows tools required."
        : `Independent videos, directly from ${liveSourceName}.`
      : "Follow your curiosity. Find your next favorite.",
    Trending: "A little of what the world is watching.",
    Subscriptions: "Good things, from the creators you choose.",
    "Watch later": "For when you have a little more time.",
    History: "Pick up where your curiosity left off.",
    Downloads: "Your downloaded demo clips, all in one place.",
    Playlists: "Little collections. Endless possibilities.",
    Playlist: `${feed.length} videos · A collection for you`,
    Search: liveBrowsing
      ? source.provider === "youtube"
        ? `${liveFeed.videos.length} results returned · YouTube · Up to 12 per search`
        : `${liveFeed.total} results on ${liveSourceName}`
      : `${feed.length} videos in your offline library`,
  };
  const navItems = [
    { name: "Discover", icon: Compass },
    { name: "Trending", icon: Flame },
    { name: "Subscriptions", icon: TvMinimalPlay },
  ];
  const libraryItems = [
    { name: "Downloads", icon: ArrowDownToLine },
    { name: "History", icon: History },
    { name: "Watch later", icon: Clock3 },
    { name: "Playlists", icon: ListMusic },
  ];
  return (
    <div className={`app ${prefs.compact ? "compact" : ""}`}>
      <div className="titlebar">
        <div>
          <Logo small />
          <span>NewPipe Desktop</span>
          <span className="titlebar-divider">/</span>
          <span className="community-label">Community edition</span>
        </div>
        <div className="window-controls">
          <button
            aria-label="Minimize window"
            onClick={() =>
              window.desktop
                ? window.desktop.windowAction("minimize")
                : notify("Window controls are available in the Windows app")
            }
          >
            <Minus size={14} />
          </button>
          <button
            aria-label="Maximize window"
            onClick={() =>
              window.desktop
                ? window.desktop.windowAction("maximize")
                : document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement
                      .requestFullscreen()
                      .catch(() =>
                        notify("Fullscreen is not available in this preview"),
                      )
            }
          >
            <Square size={11} />
          </button>
          <button
            className="window-close"
            aria-label="Close window"
            onClick={() =>
              window.desktop
                ? window.desktop.windowAction("close")
                : notify(
                    "You’re in the browser preview. Close this tab to leave.",
                  )
            }
          >
            <X size={15} />
          </button>
        </div>
      </div>
      <aside className="sidebar">
        <button
          className="brand"
          onClick={() => navigate("Discover")}
          aria-label="NewPipe home"
        >
          <Logo />
          <span>
            newpipe<span className="brand-desktop">DESKTOP</span>
          </span>
        </button>
        <div className="workspace-label">YOUR DAILY ESCAPE</div>
        <nav className="navigation" aria-label="Main navigation">
          {navItems.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => navigate(name)}
              className={page === name ? "nav-item active" : "nav-item"}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{name}</span>
              {name === "Subscriptions" && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="library-label">
          YOUR LIBRARY
          <button
            className="icon-button"
            aria-label="Create playlist"
            onClick={() => {
              setPlaylistName("");
              setNewPlaylist(true);
            }}
          >
            <Plus size={15} />
          </button>
        </div>
        <nav className="navigation" aria-label="Your library">
          {libraryItems.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => navigate(name)}
              className={
                page === name || (name === "Playlists" && page === "Playlist")
                  ? "nav-item active"
                  : "nav-item"
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{name}</span>
              {name === "Watch later" && (
                <span className="nav-count">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-playlists">
          {playlists.slice(0, 3).map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setActivePlaylist(p.id);
                navigate("Playlist");
              }}
            >
              <span className="playlist-dot" />
              {p.name}
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={20} />
            </span>
            <h3>
              Your world.
              <br />
              Not your data.
            </h3>
            <p>
              No ads. No tracking.
              <br />
              Just what you came for.
            </p>
            <button onClick={() => setAbout(true)}>
              A little more about us <ArrowRight size={14} />
            </button>
            <div className="privacy-decoration" />
          </div>
          <button className="settings-button" onClick={() => setSettings(true)}>
            <Settings2 size={18} />
            Settings<span>⌘</span>
          </button>
          <div className="local-profile">
            <span className="profile-icon">
              <Users size={17} />
            </span>
            <div>
              <strong>Make yourself at home</strong>
              <span>No account needed</span>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="history-buttons">
            <button
              className="icon-button"
              aria-label="Go back"
              disabled={trail.index === 0}
              onClick={() => setTrail((t) => ({ ...t, index: t.index - 1 }))}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className="icon-button"
              aria-label="Go forward"
              disabled={trail.index === trail.pages.length - 1}
              onClick={() => setTrail((t) => ({ ...t, index: t.index + 1 }))}
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <form className="search-box" onSubmit={search}>
            <Search size={18} />
            <input
              ref={searchRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search videos, channels, and playlists"
              aria-label="Search videos, channels, and playlists"
            />
            {input ? (
              <button
                className="search-clear"
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setInput("");
                  if (page === "Search") navigate("Discover");
                }}
              >
                <X size={15} />
              </button>
            ) : (
              <kbd>Ctrl K</kbd>
            )}
          </form>
          <div className="header-actions">
            <div className="popover-anchor">
              <button
                className="service-button"
                aria-label="Media source"
                onClick={() =>
                  setPopover(popover === "services" ? null : "services")
                }
                aria-expanded={popover === "services"}
              >
                {source.provider !== "peertube" ? (
                  <span className="youtube-icon">
                    <Play size={11} fill="currentColor" />
                  </span>
                ) : (
                  <span className="peertube-icon">
                    <Play size={12} fill="currentColor" />
                  </span>
                )}
                {source.provider === "peertube" ? "PeerTube" : "YouTube"}
                <ChevronDown size={13} />
              </button>
              {popover === "services" && (
                <div className="dropdown service-dropdown">
                  <span className="dropdown-label">MEDIA SOURCE</span>
                  <button onClick={() => chooseSource("demo")}>
                    <span className="youtube-icon">
                      <Play size={10} fill="currentColor" />
                    </span>
                    <span>
                      YouTube<small>Offline demo</small>
                    </span>
                    {source.provider === "demo" && <Check size={15} />}
                  </button>
                  <button onClick={() => chooseSource("youtube")}>
                    <span className="youtube-icon">
                      <Play size={10} fill="currentColor" />
                    </span>
                    <span>
                      YouTube<small>Live · Windows tools</small>
                    </span>
                    {source.provider === "youtube" && <Check size={15} />}
                  </button>
                  <button onClick={() => chooseSource("peertube")}>
                    <span className="peertube-icon">
                      <Play size={11} fill="currentColor" />
                    </span>
                    <span>
                      PeerTube
                      <small>Live · {getInstance(source.instance).name}</small>
                    </span>
                    {source.provider === "peertube" && <Check size={15} />}
                  </button>
                  <p>
                    Live sources receive your searches and IP address. YouTube
                    requires optional, trusted Windows tools.
                  </p>
                  <button
                    onClick={() => {
                      setSettings(true);
                      setPopover(null);
                    }}
                  >
                    <Settings2 size={15} />
                    Source settings
                  </button>
                </div>
              )}
            </div>
            <span className="header-divider" />
            <div className="popover-anchor">
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() =>
                  setPopover(
                    popover === "notifications" ? null : "notifications",
                  )
                }
              >
                <Bell size={19} />
                <span />
              </button>
              {popover === "notifications" && (
                <div className="dropdown notification-dropdown">
                  <ShieldCheck size={28} />
                  <h3>A quieter kind of inbox.</h3>
                  <p>You’re all caught up. No distractions here.</p>
                  <small>Independent community preview · Local library</small>
                  <button
                    className="mobile-settings-link"
                    onClick={() => {
                      setSettings(true);
                      setPopover(null);
                    }}
                  >
                    <Settings2 size={15} />
                    Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-scroll">
          <div className="page-content">
            <div className="page-heading">
              <div>
                <div className="heading-eyebrow">
                  {isDiscover
                    ? "A WINDOW TO YOUR WORLD"
                    : page === "Playlist"
                      ? "YOUR PERSONAL COLLECTION"
                      : "YOUR VIDEOS. YOUR WAY."}
                </div>
                <h1>{isDiscover ? "Stay curious." : title}</h1>
                <p>{subtitles[page]}</p>
              </div>
              <div
                className="demo-badge"
                title={
                  source.provider === "demo"
                    ? "Illustrative offline catalog. Switch the media source for live PeerTube videos."
                    : "Live providers receive network requests. YouTube uses explicitly approved external Windows tools."
                }
              >
                <span />
                {!["Discover", "Trending", "Search"].includes(page)
                  ? "Local library"
                  : source.provider === "demo"
                    ? "Offline demo"
                    : source.provider === "youtube"
                      ? "YouTube · Windows"
                      : `PeerTube · ${liveSourceName}`}
              </div>
            </div>
            {isDiscover && source.provider === "demo" && (
              <section
                className="featured-grid"
                aria-label="Featured collections"
              >
                <article className="hero-card">
                  <img
                    src={image("mountains")}
                    alt="Sunset over the peaks and meadows of the Dolomites"
                  />
                  <div className="hero-overlay" />
                  <div className="hero-content">
                    <div className="hero-label">
                      <span />
                      OUT THERE, THERE’S MORE.
                    </div>
                    <h2>
                      Find a little
                      <br />
                      perspective.
                    </h2>
                    <p>
                      Big landscapes. Quiet moments. A world worth watching.
                    </p>
                    <button
                      className="hero-button"
                      onClick={() => play(videos[4])}
                    >
                      <Play size={14} fill="currentColor" />
                      Let’s explore
                    </button>
                    <div className="hero-creator">
                      <Avatar initials="K" color="#85947c" size="tiny" />
                      <span>Kraig Adams</span>
                      <span className="hero-dot">·</span>
                      <span>24 min</span>
                    </div>
                  </div>
                  <span className="hero-tag">
                    THE GREAT OUTDOORS <ArrowRight size={12} />
                  </span>
                  <div className="hero-pagination">
                    <span />
                    <span />
                    <span />
                  </div>
                </article>
                <article className="mix-card">
                  <span className="mix-label">
                    <AudioLines size={14} />
                    THE SLOW LANE
                  </span>
                  <div className="vinyl-art">
                    <div className="vinyl-ring ring-one" />
                    <div className="vinyl-ring ring-two" />
                    <div className="vinyl-ring ring-three" />
                    <div className="vinyl-disc">
                      <div className="vinyl-center">
                        <Headphones size={28} strokeWidth={1.5} />
                      </div>
                    </div>
                    <span className="floating-note">
                      <Music2 size={19} />
                    </span>
                    <span className="art-spark">✳</span>
                  </div>
                  <div className="mix-copy">
                    <span>A LITTLE LESS RUSH</span>
                    <h2>Ease into your day.</h2>
                    <p>A collection for a clearer headspace.</p>
                    <button
                      onClick={() => {
                        if (!playlists.find((p) => p.id === curated.id))
                          setPlaylists((p) => [...p, curated]);
                        setActivePlaylist(curated.id);
                        navigate("Playlist");
                      }}
                    >
                      Explore the mix <ArrowRight size={16} />
                    </button>
                  </div>
                </article>
              </section>
            )}
            {page === "Search" &&
              (playlistResults.length > 0 || channelResults.length > 0) && (
                <section
                  className="search-collections"
                  aria-label="Matching channels and playlists"
                >
                  {playlistResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setActivePlaylist(p.id);
                        navigate("Playlist");
                      }}
                    >
                      <ListMusic size={25} />
                      <span>
                        <strong>{p.name}</strong>
                        <small>Playlist · {p.ids.length} videos</small>
                      </span>
                      <ArrowRight size={17} />
                    </button>
                  ))}
                  {channelResults.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setInput(c.name);
                        setQuery(c.name);
                        setCategory("All");
                      }}
                    >
                      <Avatar initials={c.initials} color={c.color} />
                      <span>
                        <strong>{c.name}</strong>
                        <small>Creator · Show their videos</small>
                      </span>
                      <ArrowRight size={17} />
                    </button>
                  ))}
                </section>
              )}
            {page === "Playlists" ? (
              <section>
                <div className="section-heading">
                  <h2>
                    Your collections
                    <span className="small-count">{playlists.length}</span>
                  </h2>
                  <button
                    className="text-button"
                    onClick={() => {
                      setPlaylistName("");
                      setNewPlaylist(true);
                    }}
                  >
                    <Plus size={16} />
                    New playlist
                  </button>
                </div>
                <div className="playlist-grid">
                  {playlists.map((p) => (
                    <article className="playlist-card" key={p.id}>
                      <button
                        className="playlist-cover"
                        onClick={() => {
                          setActivePlaylist(p.id);
                          navigate("Playlist");
                        }}
                      >
                        {p.ids.length ? (
                          <img
                            src={image(
                              allVideos.find((v) => v.id === p.ids[0])?.image ||
                                "forest",
                            )}
                            alt=""
                          />
                        ) : (
                          <ListMusic size={40} />
                        )}
                        <span>
                          <ListMusic size={18} />
                          {p.ids.length} videos
                        </span>
                      </button>
                      <h3>{p.name}</h3>
                      <p>Local playlist · Only on this device</p>
                      <button
                        className="text-button danger"
                        onClick={() => {
                          setPlaylists((all) =>
                            all.filter((item) => item.id !== p.id),
                          );
                          notify("Playlist deleted");
                        }}
                      >
                        Delete playlist
                      </button>
                    </article>
                  ))}
                  <button
                    className="new-playlist-card"
                    onClick={() => {
                      setPlaylistName("");
                      setNewPlaylist(true);
                    }}
                  >
                    <Plus size={28} />
                    <span>A new little collection</span>
                    <small>Create a playlist</small>
                  </button>
                </div>
              </section>
            ) : (
              <>
                {page === "Subscriptions" && (
                  <section
                    className="channel-section"
                    aria-label="Manage subscriptions"
                  >
                    {channelEntries.map((channel) => {
                      const subscribed = subscriptions.includes(channel.key);
                      return (
                        <article className="channel-card" key={channel.key}>
                          <Avatar
                            initials={channel.initials}
                            color={channel.color}
                            size="large"
                          />
                          <h3>{channel.name}</h3>
                          <p>{channel.detail}</p>
                          <button
                            className={
                              subscribed
                                ? "subscribed-button"
                                : "subscribe-button"
                            }
                            onClick={() =>
                              setSubscriptions((s) =>
                                subscribed
                                  ? s.filter((n) => n !== channel.key)
                                  : [...s, channel.key],
                              )
                            }
                          >
                            {subscribed ? (
                              <Check size={14} />
                            ) : (
                              <Plus size={14} />
                            )}
                            {subscribed ? "Subscribed" : "Subscribe"}
                          </button>
                        </article>
                      );
                    })}
                  </section>
                )}
                <section
                  className="feed-section"
                  aria-busy={liveBrowsing && liveFeed.loading}
                >
                  <div className="section-heading">
                    <div>
                      <h2>
                        {isDiscover
                          ? "Made for your curiosity"
                          : page === "Subscriptions"
                            ? catalog.length
                              ? "From your local subscriptions"
                              : "Fresh from your favorites"
                            : page === "Playlist"
                              ? "In this collection"
                              : page === "Trending"
                                ? "Worth a watch"
                                : page === "Search"
                                  ? liveBrowsing
                                    ? source.provider === "youtube"
                                      ? "From your YouTube search"
                                      : "From your PeerTube instance"
                                    : "From the demo library"
                                  : "Your videos"}
                        {!isDiscover && (
                          <span className="small-count">{feed.length}</span>
                        )}
                      </h2>
                      {isDiscover && (
                        <p>
                          {liveBrowsing
                            ? source.provider === "youtube"
                              ? "Public videos via your trusted desktop extractor."
                              : "Published by creators on your selected instance."
                            : "A few things we think you’ll find interesting."}
                        </p>
                      )}
                    </div>
                    {page === "History" && history.length > 0 ? (
                      <button
                        className="text-button"
                        onClick={() => {
                          setHistory([]);
                          notify("Watch history cleared");
                        }}
                      >
                        Clear history
                      </button>
                    ) : page === "Playlist" ? (
                      <button
                        className="text-button"
                        disabled={!feed.length}
                        onClick={() => {
                          setQueue(feed.slice(1).map((v) => v.id));
                          if (feed[0]) play(feed[0]);
                        }}
                      >
                        <Play size={14} />
                        Play all
                      </button>
                    ) : (
                      <span className="feed-control">
                        <SlidersHorizontal size={15} />
                        {isDiscover
                          ? "A little of everything"
                          : "Your selection"}
                      </span>
                    )}
                  </div>
                  {![
                    "Downloads",
                    "History",
                    "Watch later",
                    "Playlist",
                  ].includes(page) &&
                    !youtubeLanding && (
                      <div
                        className="category-bar"
                        aria-label="Filter by category"
                      >
                        {visibleCategories.map((cat) => (
                          <button
                            key={cat}
                            className={
                              category === cat ? "category active" : "category"
                            }
                            onClick={() => setCategory(cat)}
                          >
                            {cat === "All" && <Compass size={13} />}
                            {cat}
                          </button>
                        ))}
                        <span className="category-fade" />
                      </div>
                    )}
                  {youtubeLanding ? (
                    <div className="connection-state youtube-intro">
                      <Search size={30} />
                      <h3>
                        {page === "Trending"
                          ? "YouTube trending is not connected."
                          : "A new window into YouTube."}
                      </h3>
                      <p>
                        Enter search words or paste a supported HTTPS YouTube
                        video link above. Live YouTube runs only in the Windows
                        app using approved yt-dlp and Deno tools. No account or
                        browser cookies are used.
                      </p>
                      <button
                        className="primary-button"
                        onClick={() => setSettings(true)}
                      >
                        <Settings2 size={14} />
                        Set up YouTube tools
                      </button>
                    </div>
                  ) : liveBrowsing &&
                    liveFeed.loading &&
                    liveFeed.videos.length === 0 ? (
                    <div className="connection-state" role="status">
                      <LoaderCircle className="spinning" size={28} />
                      <h3>A wider world is on its way.</h3>
                      <p>
                        {source.provider === "youtube"
                          ? "Running your trusted YouTube extractor…"
                          : `Connecting to ${liveSourceName}…`}
                      </p>
                    </div>
                  ) : liveBrowsing && liveFeed.error && !liveFeed.pageError ? (
                    <div className="connection-state" role="alert">
                      <Radio size={30} />
                      <h3>We couldn’t load this feed.</h3>
                      <p>{liveFeed.error}</p>
                      <div>
                        <button
                          className="primary-button"
                          onClick={liveFeed.retry}
                        >
                          <RotateCcw size={14} />
                          Retry connection
                        </button>
                        {source.provider === "youtube" && (
                          <button
                            className="secondary-button"
                            onClick={() => setSettings(true)}
                          >
                            <Settings2 size={14} />
                            Set up YouTube tools
                          </button>
                        )}
                        <button
                          className="secondary-button"
                          onClick={() => chooseSource("demo")}
                        >
                          Use offline demo
                        </button>
                      </div>
                    </div>
                  ) : feed.length > 0 ? (
                    <div className="video-grid">
                      {feed.map((video) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          isHistory={page === "History"}
                          isSaved={saved.includes(video.id)}
                          menuOpen={menu === video.id}
                          onPlay={play}
                          onToggleSave={toggleSave}
                          onQueue={enqueue}
                          onSavePlaylist={(v) => {
                            remember(v);
                            setAddToPlaylist(v);
                            setMenu(null);
                          }}
                          onDownload={downloadSample}
                          onToggleMenu={() =>
                            setMenu(menu === video.id ? null : video.id)
                          }
                        />
                      ))}
                    </div>
                  ) : playlistResults.length > 0 ||
                    channelResults.length > 0 ? null : (
                    <div className="empty-state">
                      {page === "Search" ? (
                        <Search size={36} />
                      ) : page === "Downloads" ? (
                        <Download size={36} />
                      ) : (
                        <ListMusic size={36} />
                      )}
                      <h3>
                        {page === "Search"
                          ? "Nothing here just yet."
                          : page === "History"
                            ? "A fresh start."
                            : page === "Downloads"
                              ? "Take a little something with you."
                              : "Room for something good."}
                      </h3>
                      <p>
                        {page === "Search"
                          ? liveBrowsing
                            ? source.provider === "youtube"
                              ? "No public unrestricted videos were returned. Try different search words."
                              : "No matching videos on this instance. Try a different search or choose another instance in Source settings."
                            : "Try “nature”, “Tokyo”, or a creator’s name. This preview searches a small offline library."
                          : page === "Downloads"
                            ? "Open a video’s menu to download the playable demo clip."
                            : page === "History"
                              ? "The videos you open will appear here, only on this device."
                              : `No ${category !== "All" ? category.toLowerCase() : ""} videos in this collection yet.`}
                      </p>
                      <button
                        className="primary-button"
                        onClick={() => {
                          if (category !== "All") setCategory("All");
                          else navigate("Discover");
                        }}
                      >
                        {category !== "All"
                          ? "Show all categories"
                          : "Find something to watch"}
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  )}
                  {liveBrowsing && liveFeed.pageError && (
                    <div className="pagination-error" role="alert">
                      <p>{liveFeed.error}</p>
                      <button className="text-button" onClick={liveFeed.retry}>
                        Retry loading more
                      </button>
                    </div>
                  )}
                  {liveBrowsing &&
                    liveFeed.nextStart !== null &&
                    !liveFeed.pageError && (
                      <div className="load-more">
                        <span>
                          Showing {liveFeed.videos.length} of {liveFeed.total}{" "}
                          videos
                        </span>
                        <button
                          className="secondary-button"
                          disabled={liveFeed.loading}
                          onClick={liveFeed.loadMore}
                        >
                          {liveFeed.loading ? (
                            <LoaderCircle className="spinning" size={15} />
                          ) : (
                            <Plus size={15} />
                          )}
                          {liveFeed.loading ? "Loading…" : "Load more videos"}
                        </button>
                      </div>
                    )}
                  {page === "Subscriptions" && catalog.length > 0 && (
                    <p className="library-disclosure">
                      Subscriptions are saved locally. This feed shows
                      previously discovered videos, not a synchronized account
                      feed.
                    </p>
                  )}
                </section>
              </>
            )}
            <footer className="page-footer">
              <span>
                <Logo small />A little more freedom. A lot more you.
              </span>
              <div>
                <span>
                  <ShieldCheck size={13} />
                  Privacy comes standard
                </span>
                <span className="footer-dot">·</span>
                <button onClick={() => setAbout(true)}>
                  Made for the community <Heart size={12} />
                </button>
              </div>
            </footer>
          </div>
        </main>
        <div className="statusbar">
          <span>
            <span className="status-dot" />
            {source.provider === "demo"
              ? "All good. You’re in control."
              : liveFeed.error && liveBrowsing
                ? "Instance unavailable · Your library is still here"
                : liveFeed.loading && liveBrowsing
                  ? source.provider === "youtube"
                    ? "Running the YouTube extractor…"
                    : "Connecting to your PeerTube instance…"
                  : `${source.provider === "youtube" ? "YouTube" : "PeerTube"} selected · Your library stays local`}
          </span>
          <span>
            Independent community preview <span>·</span> v0.3.0{" "}
            <Monitor size={12} />
          </span>
        </div>
      </div>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
      {player && (
        <Modal
          title="Now playing"
          close={() => {
            setPlayer(null);
            setPlaying(false);
          }}
          wide
        >
          <div className="player-layout">
            <div className="player-main">
              <PlaybackVideo
                key={player.id}
                video={player}
                videoRef={videoRef}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  if (prefs.autoplay && queue.length) {
                    const next = allVideos.find((v) => v.id === queue[0]);
                    setQueue((q) => q.slice(1));
                    if (next) play(next);
                  }
                }}
              />
              <h2 className="player-title">{player.title}</h2>
              <div className="player-channel">
                <Avatar initials={player.initials} color={player.color} />
                <div>
                  <strong>{player.channel}</strong>
                  <span>
                    {player.views} views ·{" "}
                    {player.source ? mediaSourceName(player) : "Demo metadata"}
                  </span>
                </div>
                <button
                  className={
                    subscriptions.includes(channelKey(player))
                      ? "subscribed-button"
                      : "subscribe-button"
                  }
                  onClick={() =>
                    setSubscriptions((s) =>
                      s.includes(channelKey(player))
                        ? s.filter((n) => n !== channelKey(player))
                        : [...s, channelKey(player)],
                    )
                  }
                >
                  {subscriptions.includes(channelKey(player))
                    ? "Subscribed"
                    : "Subscribe"}
                </button>
              </div>
              <div className="player-actions">
                <button onClick={() => toggleSave(player)}>
                  {saved.includes(player.id) ? (
                    <Check size={16} />
                  ) : (
                    <Clock3 size={16} />
                  )}
                  {saved.includes(player.id) ? "Saved" : "Watch later"}
                </button>
                <button
                  onClick={() => {
                    remember(player);
                    setAddToPlaylist(player);
                  }}
                >
                  <ListPlus size={16} />
                  Save to playlist
                </button>
                <button onClick={() => downloadSample(player)}>
                  <Download size={16} />
                  {player.source ? "Downloads unavailable" : "Demo clip"}
                </button>
                <button
                  className="pip-button"
                  onClick={() => {
                    const video = videoRef.current;
                    if (video && document.pictureInPictureEnabled)
                      video
                        .requestPictureInPicture()
                        .catch(() =>
                          notify(
                            "Picture-in-picture is not available in this preview",
                          ),
                        );
                    else
                      notify(
                        "Picture-in-picture is not supported by this browser",
                      );
                  }}
                >
                  <Maximize2 size={16} />
                  Mini player
                </button>
              </div>
            </div>
            <aside className="queue-panel">
              <div className="queue-heading">
                <h3>
                  Up next <span>{queue.length}</span>
                </h3>
                <ListMusic size={17} />
              </div>
              {queue.length ? (
                queue.map((id, i) => {
                  const v = allVideos.find((item) => item.id === id);
                  return (
                    v && (
                      <div className="queue-item" key={`${id}-${i}`}>
                        <button
                          onClick={() => {
                            play(v);
                            setQueue((q) => q.filter((_, n) => n !== i));
                          }}
                        >
                          <img src={image(v.image)} alt="" />
                          <span>
                            <strong>{v.title}</strong>
                            <small>{v.channel}</small>
                          </span>
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Remove ${v.title} from queue`}
                          onClick={() =>
                            setQueue((q) => q.filter((_, n) => n !== i))
                          }
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )
                  );
                })
              ) : (
                <div className="queue-empty">
                  <Headphones size={27} />
                  <p>A little room for more.</p>
                  <span>Add something to your queue.</span>
                </div>
              )}
              <h4>A good next watch</h4>
              {(player.source ? allVideos.filter((v) => v.source) : videos)
                .filter((v) => v.id !== player.id && !queue.includes(v.id))
                .slice(0, 3)
                .map((v) => (
                  <div className="queue-item" key={v.id}>
                    <button onClick={() => play(v)}>
                      <img src={image(v.image)} alt="" />
                      <span>
                        <strong>{v.title}</strong>
                        <small>{v.channel}</small>
                      </span>
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Queue ${v.title}`}
                      onClick={() => enqueue(v)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                ))}
              <label className="autoplay-label">
                <span>Autoplay queue</span>
                <input
                  type="checkbox"
                  checked={prefs.autoplay}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, autoplay: e.target.checked }))
                  }
                />
              </label>
            </aside>
          </div>
          <div className="player-bottom">
            <span>
              <Volume2 size={14} />
              {player.source
                ? `${mediaSourceName(player)} · Direct HTTPS`
                : "Local sample · CC BY 3.0 · Blender Foundation"}
            </span>
            <div>
              <button
                className="icon-button"
                aria-label={
                  playing
                    ? player.source
                      ? "Pause video"
                      : "Pause demo"
                    : player.source
                      ? "Play video"
                      : "Play demo"
                }
                onClick={() => {
                  if (videoRef.current?.paused)
                    videoRef.current
                      .play()
                      .catch(() =>
                        notify("Use the video controls to start playback"),
                      );
                  else videoRef.current?.pause();
                }}
              >
                {playing ? <Pause size={17} /> : <Play size={17} />}
              </button>
              <button
                className="icon-button"
                aria-label="Play next in queue"
                disabled={!queue.length}
                onClick={() => {
                  const next = allVideos.find((v) => v.id === queue[0]);
                  setQueue((q) => q.slice(1));
                  if (next) play(next);
                }}
              >
                <SkipForward size={17} />
              </button>
            </div>
          </div>
        </Modal>
      )}
      {newPlaylist && (
        <Modal
          title="A new little collection"
          close={() => setNewPlaylist(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = playlistName.trim();
              if (!name) return;
              const p = { id: crypto.randomUUID(), name, ids: [] };
              setPlaylists((all) => [...all, p]);
              setActivePlaylist(p.id);
              setNewPlaylist(false);
              navigate("Playlist");
              notify("Your playlist is ready");
            }}
          >
            <p className="modal-intro">
              Give your playlist a name. Everything stays on this device.
            </p>
            <label className="field-label" htmlFor="playlist-name">
              Playlist name
            </label>
            <input
              className="text-input"
              id="playlist-name"
              placeholder="Something worth coming back to"
              value={playlistName}
              onChange={(e) => setPlaylistName(e.target.value)}
              maxLength={60}
              required
              autoFocus
            />
            <button className="primary-button modal-submit" type="submit">
              <Plus size={16} />
              Create playlist
            </button>
          </form>
        </Modal>
      )}
      {addToPlaylist && (
        <Modal title="Find it a home" close={() => setAddToPlaylist(null)}>
          <p className="modal-intro">
            Save “{addToPlaylist.title}” to a collection.
          </p>
          <div className="playlist-select">
            {playlists.map((p) => {
              const has = p.ids.includes(addToPlaylist.id);
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setPlaylists((all) =>
                      all.map((item) =>
                        item.id === p.id
                          ? {
                              ...item,
                              ids: has
                                ? item.ids.filter(
                                    (id) => id !== addToPlaylist.id,
                                  )
                                : [...item.ids, addToPlaylist.id],
                            }
                          : item,
                      ),
                    );
                    notify(
                      has ? `Removed from ${p.name}` : `Saved to ${p.name}`,
                    );
                  }}
                >
                  <ListMusic size={20} />
                  <span>
                    {p.name}
                    <small>{p.ids.length} videos</small>
                  </span>
                  {has ? <Check size={18} /> : <Plus size={18} />}
                </button>
              );
            })}
          </div>
          {!playlists.length && <p>Create a playlist in Your Library first.</p>}
          <button
            className="primary-button modal-submit"
            onClick={() => setAddToPlaylist(null)}
          >
            Done
            <Check size={15} />
          </button>
        </Modal>
      )}
      {settings && (
        <Modal title="Make it yours" close={() => setSettings(false)}>
          <p className="modal-intro">
            Little adjustments, a more comfortable space.
          </p>
          <div className="source-settings">
            <label htmlFor="source-provider">Media source</label>
            <select
              id="source-provider"
              value={source.provider}
              onChange={(e) =>
                chooseSource(e.target.value as SourcePreferences["provider"])
              }
            >
              <option value="demo">YouTube · Offline demo</option>
              <option value="peertube">PeerTube · Live videos</option>
              <option value="youtube">YouTube · Live (Windows tools)</option>
            </select>
            <label htmlFor="source-instance">PeerTube instance</label>
            <select
              id="source-instance"
              value={source.instance}
              onChange={(e) => {
                const instance = getInstance(e.target.value);
                setSource((current) => ({ ...current, instance: instance.id }));
                setCategory("All");
              }}
            >
              {PEERTUBE_INSTANCES.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} — {i.origin}
                </option>
              ))}
            </select>
            <p>
              Live mode contacts this public server. It can see your IP address,
              searches, and video requests. No account is used. Browser access
              depends on the instance’s CORS policy; the Windows app uses a
              restricted native API bridge.
            </p>
          </div>
          <YouTubeSetup onChange={() => setExtractorRevision((r) => r + 1)} />
          <div className="setting-row">
            <div>
              <strong>Evening mode</strong>
              <span>A darker palette for a softer glow.</span>
            </div>
            <input
              type="checkbox"
              role="switch"
              aria-label="Evening mode"
              checked={prefs.dark}
              onChange={(e) =>
                setPrefs((p) => ({ ...p, dark: e.target.checked }))
              }
            />
          </div>
          <div className="setting-row">
            <div>
              <strong>Compact library</strong>
              <span>Fit a little more into your view.</span>
            </div>
            <input
              type="checkbox"
              role="switch"
              aria-label="Compact library"
              checked={prefs.compact}
              onChange={(e) =>
                setPrefs((p) => ({ ...p, compact: e.target.checked }))
              }
            />
          </div>
          <div className="setting-row">
            <div>
              <strong>Autoplay queue</strong>
              <span>Keep going with the next queued video.</span>
            </div>
            <input
              type="checkbox"
              role="switch"
              aria-label="Autoplay queue"
              checked={prefs.autoplay}
              onChange={(e) =>
                setPrefs((p) => ({ ...p, autoplay: e.target.checked }))
              }
            />
          </div>
          <div className="settings-section">
            <h3>Your data stays yours.</h3>
            <p>
              History, subscriptions, playlists, and preferences are stored
              locally. No account. No analytics. In live mode, your chosen media
              server receives network requests.
            </p>
            <button
              className="secondary-button"
              onClick={() => {
                const blob = new Blob(
                  [
                    JSON.stringify(
                      {
                        saved,
                        history,
                        subscriptions,
                        playlists,
                        downloads,
                        preferences: prefs,
                        source,
                        catalog,
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                );
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "newpipe-library.json";
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                notify("Your library has been exported");
              }}
            >
              <Download size={15} />
              Export your library
            </button>
            <button
              className="text-button danger"
              onClick={() => {
                setHistory([]);
                notify("Watch history cleared");
              }}
            >
              Clear watch history
            </button>
          </div>
        </Modal>
      )}
      {about && (
        <Modal title="A little more freedom." close={() => setAbout(false)}>
          <div className="about-logo">
            <Logo />
            <strong>
              newpipe <span>desktop</span>
            </strong>
          </div>
          <p className="about-copy">
            An independent community desktop concept inspired by NewPipe’s
            simple idea: enjoy the things you love, without giving away a piece
            of yourself.
          </p>
          <div className="about-values">
            <span>
              <ShieldCheck size={18} />
              No tracking
            </span>
            <span>
              <Heart size={18} />
              No account
            </span>
            <span>
              <Monitor size={18} />
              Built for desktop
            </span>
          </div>
          <div className="about-note">
            <strong>A work in progress, not an official release.</strong>
            <p>
              This app is not affiliated with Team NewPipe. PeerTube mode uses a
              public instance for real search and direct MP4/HLS playback. The
              offline demo uses a local Big Buck Bunny clip. Live YouTube search
              and compatible streams require explicitly approved external
              Windows tools; it does not support sign-in or restricted videos.
              Live-service downloads and DASH merging are not implemented.
              NewPipe is a registered trademark of its respective owner.
            </p>
          </div>
          <a
            className="secondary-button"
            href="https://github.com/TeamNewPipe/NewPipe"
            target="_blank"
            rel="noreferrer"
          >
            Meet the original NewPipe
            <ExternalLink size={14} />
          </a>
        </Modal>
      )}
    </div>
  );
}
