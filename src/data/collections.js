import { gods } from "./gods.js";

export const extraBhajanCollections = [
  {
    id: "dhandhanwalidadi",
    name: "Dhandhan Wali Dadi",
    nameHi: "धनधन वाली दादी",
    image: "/assets/images/durga-cover.jpg",
    music: "/assets/chanting/durga.mp3",
  },
  {
    id: "shyambaba",
    name: "Shyam Baba",
    nameHi: "श्याम बाबा",
    image: "/assets/images/radhakrishna-cover.jpg",
    music: "/assets/chanting/radhakrishna.mp3",
  },
  {
    id: "ranisatidadi",
    name: "Rani Sati Dadi",
    nameHi: "रानी सती दादी",
    image: "/assets/images/lakshmi-cover.jpg",
    music: "/assets/chanting/lakshmi.mp3",
  },
  {
    id: "salasarbalaji",
    name: "Salasar Balaji",
    nameHi: "सालासर बालाजी",
    image: "/assets/images/hanuman-cover.jpg",
    music: "/assets/chanting/hanuman.mp3",
  },
];

export const allCollections = [
  ...gods.map((g) => ({
    id: g.id,
    name: g.name,
    nameHi: g.nameHi,
    image: g.image,
    music: g.music,
    has3D: true,
  })),
  ...extraBhajanCollections.map((c) => ({
    ...c,
    has3D: false,
  })),
];
