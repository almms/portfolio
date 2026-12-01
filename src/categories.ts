export type Category = {
  id: string;
  name: string;
  /** Longer label shown in the side list. */
  detail: string;
  color: string;
};

export const CATEGORIES: Category[] = [
  { id: "comments", name: "Comments", detail: "Leave a comment", color: "#e6c36a" },
  { id: "about", name: "About", detail: "About me", color: "#c8e87a" },
  { id: "ducks", name: "Ducks", detail: "Ducks", color: "#f47aa8" },
  { id: "shape", name: "Shape", detail: "Shape, and how it started", color: "#f0a35a" },
  { id: "desktop", name: "(Shape) Desktop", detail: "(Shape) Desktop", color: "#7ecfe0" },
  { id: "agent", name: "(Shape) Agent", detail: "(Shape) Agent", color: "#c48ad9" },
  { id: "cloud", name: "(Shape) Cloud", detail: "(Shape) Cloud", color: "#9ad0b0" },
  { id: "branches", name: "Branches", detail: "How i designed the branches", color: "#8eb0f2" },
  { id: "console", name: "Console", detail: "Making a console os from scratch", color: "#8eb0f2" },
  { id: "website", name: "Website", detail: "Design inspiration for this website", color: "#8eb0f2" },
];
