import "./global.css";
import { mountComments } from "./comments/view";
import { mountDucks } from "./ducks";
import { hydrate } from "./hydrate";
import { mountPages } from "./pages";
import { playWords, wrapWords } from "./type";

hydrate();

const article = document.querySelector<HTMLElement>("article");
const ducksRoot = document.querySelector<HTMLElement>("#ducks");
const contact = document.querySelector<HTMLElement>(".contact");
if (!article || !ducksRoot || !contact) throw new Error("Missing page roots");

const pages = mountPages(article);
mountComments();
const ducks = mountDucks(ducksRoot);
const page = contact.closest("main") ?? document.body;
const words = wrapWords(page);

void playWords(words);

function dispose(): void {
  pages.dispose();
  ducks.dispose();
}

window.addEventListener("pagehide", dispose);
if (import.meta.hot) import.meta.hot.dispose(dispose);
