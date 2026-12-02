export type Category = {
  id: string;
  name: string;
  /** Longer label shown in the side list. */
  detail: string;
  color: string;
};

export const CATEGORIES: Category[] = [
  { id: "comments", name: "Comments", detail: "leave a comment", color: "#e6c36a" },
  { id: "about", name: "About", detail: "about me", color: "#c8e87a" },
  { id: "ducks", name: "Ducks", detail: "ducks", color: "#f47aa8" },
  { id: "shape", name: "Shape", detail: "shape, and how it started", color: "#f0a35a" },
  { id: "branches", name: "Branches", detail: "how i designed the branches", color: "#8eb0f2" },
  { id: "console", name: "Console", detail: "making a console os from scratch", color: "#8eb0f2" },
  { id: "website", name: "Website", detail: "design inspiration for this website", color: "#8eb0f2" },
];
