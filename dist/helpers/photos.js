import { photoSources } from "../data/photo-sources.js";
import { escapeHtml } from "./ui.js";

export function photoAttributes(path, sizes) {
  const source = photoSources[path];
  if (!source) return `src="${escapeHtml(path)}"`;
  const [width, height, candidates] = source;
  return `src="${escapeHtml(path)}" srcset="${candidates}" sizes="${sizes}" width="${width}" height="${height}"`;
}
