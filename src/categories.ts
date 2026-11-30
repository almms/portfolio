export type Category = {
  id: string;
  name: string;
  /** Longer label shown in the side list. */
  detail: string;
  color: string;
};

export const CATEGORIES: Category[] = [
  { id: "about", name: "About", detail: "me, and what I did before", color: "#c8e87a" },
  { id: "ducks", name: "Ducks", detail: "a box of rubber ducks", color: "#f47aa8" },
  { id: "shape", name: "Shape", detail: "shape, and how it started", color: "#f0a35a" },
  { id: "desktop", name: "(Shape) Desktop", detail: "the desktop window", color: "#7ecfe0" },
  { id: "agent", name: "(Shape) Agent", detail: "what the agent actually does", color: "#c48ad9" },
  { id: "cloud", name: "(Shape) Cloud", detail: "where the chats go", color: "#9ad0b0" },
  { id: "branches", name: "Branches", detail: "how the lines on the left work", color: "#8eb0f2" },
  { id: "console", name: "Console", detail: "making a console os from scratch", color: "#8eb0f2" },
];
