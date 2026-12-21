/** Fuzz as a small drawing, for places where the furry picture would be too heavy. */
export const BODY_PATH =
  "m12 60 12-13-2-15 18 1 9-16 14 10 16-11 7 15 21-3-4 18 14 10-10 14 8 17-19 2-3 18-19-7-12 13-13-13-18 6-4-16-17-4 10-14Z";

const SVG = "http://www.w3.org/2000/svg";
const shape = (tag: string, values: Record<string, string>) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(values))
    node.setAttribute(name, value);
  return node;
};
const oval = (cx: string, cy: string, rx: string, ry: string, fill: string) =>
  shape("ellipse", { cx, cy, rx, ry, fill });

export function miniFuzz() {
  const svg = shape("svg", { viewBox: "0 6 128 112", "aria-hidden": "true" });
  svg.classList.add("mini");
  const eyes = shape("g", { class: "mini__eyes" });
  const lids = shape("g", { class: "mini__lids", fill: "#1b1816" });
  eyes.append(
    oval("47", "62", "15", "20", "#fff9e9"),
    oval("81", "62", "15", "20", "#fff9e9"),
    oval("52", "63", "7", "11", "#080709"),
    oval("83", "63", "7", "11", "#080709"),
  );
  lids.append(
    shape("path", { d: "M27 34h40v26L27 44Z" }),
    shape("path", { d: "M101 34H61v26l40-16Z" }),
  );
  svg.append(shape("path", { d: BODY_PATH, fill: "#1b1816" }), eyes, lids);
  return svg;
}
