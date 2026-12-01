import type { InstanceId } from "../shared/peertube-policy.mjs";
import { publicHttpsUrl } from "../shared/peertube-policy.mjs";

export type Video = {
  source?:
    | { kind: "peertube"; instance: InstanceId; uuid: string }
    | { kind: "youtube"; videoId: string };
  channelId?: string;
  id: string;
  title: string;
  channel: string;
  initials: string;
  color: string;
  image: string;
  duration: string;
  views: string;
  age: string;
  category: string;
};
export const videos: Video[] = [
  {
    id: "architecture",
    title: "A quiet life inside a Japanese forest home",
    channel: "The Local Project",
    initials: "LP",
    color: "#817461",
    image: "architecture",
    duration: "16:42",
    views: "284K",
    age: "2 days ago",
    category: "Architecture",
  },
  {
    id: "forest",
    title: "Somewhere, nothing is happening. And that’s everything.",
    channel: "Matt D’Avella",
    initials: "M",
    color: "#6d7961",
    image: "forest",
    duration: "12:08",
    views: "96K",
    age: "1 day ago",
    category: "Nature",
  },
  {
    id: "desk",
    title: "A slower kind of productivity",
    channel: "Andrew & visual",
    initials: "a",
    color: "#ac8a66",
    image: "desk",
    duration: "21:36",
    views: "148K",
    age: "3 days ago",
    category: "Technology",
  },
  {
    id: "japan",
    title: "Tokyo after dark — a walk with no destination",
    channel: "Rambalac",
    initials: "R",
    color: "#727878",
    image: "japan",
    duration: "48:15",
    views: "312K",
    age: "4 days ago",
    category: "Travel",
  },
  {
    id: "mountains",
    title: "The Dolomites: a moment beyond the ordinary",
    channel: "Kraig Adams",
    initials: "K",
    color: "#65776a",
    image: "mountains",
    duration: "24:18",
    views: "1.2M",
    age: "5 days ago",
    category: "Nature",
  },
  {
    id: "earth",
    title: "Our little blue world, seen from above",
    channel: "NASA",
    initials: "N",
    color: "#546a8d",
    image: "earth",
    duration: "18:54",
    views: "892K",
    age: "1 week ago",
    category: "Science",
  },
  {
    id: "house",
    title: "Less, but better. A home built around nature.",
    channel: "The Local Project",
    initials: "LP",
    color: "#817461",
    image: "house",
    duration: "14:27",
    views: "187K",
    age: "6 days ago",
    category: "Architecture",
  },
  {
    id: "alps",
    title: "Leave the noise behind | An alpine escape",
    channel: "Kraig Adams",
    initials: "K",
    color: "#65776a",
    image: "alps",
    duration: "32:09",
    views: "421K",
    age: "2 weeks ago",
    category: "Travel",
  },
];
export const categories = [
  "All",
  "Music",
  "Nature",
  "Technology",
  "Architecture",
  "Travel",
  "Science",
  "Podcasts",
];
export const channels = [
  {
    name: "The Local Project",
    initials: "LP",
    color: "#817461",
    detail: "Spaces with a story.",
  },
  {
    name: "Kraig Adams",
    initials: "K",
    color: "#65776a",
    detail: "A little closer to the outdoors.",
  },
  {
    name: "Matt D’Avella",
    initials: "M",
    color: "#6d7961",
    detail: "Make room for what matters.",
  },
  {
    name: "NASA",
    initials: "N",
    color: "#546a8d",
    detail: "Explore a little further.",
  },
];
export const image = (name: string) =>
  publicHttpsUrl(name) ||
  `${import.meta.env.BASE_URL}images/${/^[a-z]+$/.test(name) ? name : "forest"}.webp`;
export const sampleUrl = `${import.meta.env.BASE_URL}sample.mp4`;
