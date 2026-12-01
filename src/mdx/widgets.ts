type Child = Node | string | number | boolean | null | undefined | Child[];

function append(parent: ParentNode, child: Child): void {
  if (child == null || child === false || child === true) return;
  if (Array.isArray(child)) {
    for (const item of child) append(parent, item);
    return;
  }
  parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
}

export function Brand(props: { href: string; icon: string; children?: Child }): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "link";
  link.href = props.href;
  link.target = "_blank";
  link.rel = "noreferrer";
  const label = document.createElement("span");
  append(label, props.children);
  const icon = document.createElement("img");
  icon.className = "link-brand";
  icon.src = props.icon;
  icon.alt = "";
  link.append(label, icon);
  return link;
}

export function Art(props: {
  src: string;
  alt: string;
  hover?: string;
  side?: "left" | "right" | "center";
  width?: string;
  under?: boolean;
}): HTMLElement {
  const fig = document.createElement("figure");
  fig.className = "thumb type-media";
  if (props.side === "left") fig.classList.add("thumb-left");
  else if (props.side === "center") fig.classList.add("thumb-center");
  else fig.classList.add("thumb-right");
  if (props.under) fig.classList.add("thumb-under");
  if (props.width) fig.style.width = props.width;
  const label = props.alt.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const body = props.hover
    ? `<span class="relative block">
        <img class="content-art group-hover:hidden" src="${props.src}" alt="${label}" title="${label}" />
        <img class="content-art hidden group-hover:block" src="${props.hover}" alt="${label}" title="${label}" />
      </span>`
    : `<img class="content-art" src="${props.src}" alt="${label}" title="${label}" />`;
  if (props.hover) fig.classList.add("group");
  fig.innerHTML = `${body}<div class="index-floor" aria-hidden="true"><div class="index-floor-inner">${body}</div></div>`;
  return fig;
}

export function Wiki(props: { src: string; title?: string; size?: string }): HTMLImageElement {
  const img = document.createElement("img");
  img.className = "inline-art type-media";
  img.src = props.src;
  img.alt = "";
  if (props.title) img.title = props.title;
  if (props.size) {
    img.style.height = props.size;
    img.style.maxHeight = props.size;
  }
  return img;
}

export function Ducks(): HTMLDivElement {
  const frame = document.createElement("div");
  frame.id = "ducks";
  frame.className = "type-media relative aspect-video w-full bg-[#f6f6f6] touch-none";
  frame.innerHTML = `<canvas id="ducks-view" class="block size-full cursor-grab touch-none active:cursor-grabbing" role="img" aria-label="Rubber ducks"></canvas>`;
  return frame;
}
