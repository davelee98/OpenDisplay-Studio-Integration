/** The font files the renderer reads. */
export const FONT_EXTENSIONS = [".ttf", ".otf"];
export const FONT_ACCEPT = FONT_EXTENSIONS.join(",");

export const isFontFile = (name: string): boolean =>
  FONT_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(extension));
