/**
 * Real photographs used across the site, all freely licensed from
 * Wikimedia Commons and stored in public/samples at 1280 px wide.
 *
 * Credits here are rendered on the About page and in the workbench. Keep
 * them accurate if a photo is replaced.
 */

export type PhotoCredit = {
  author: string;
  license: string;
  licenseUrl?: string;
  source: string;
};

export type AnnotatedObject = {
  label: string;
  /** Normalized box: x, y, w, h in 0..1 of the image */
  box: [number, number, number, number];
};

export type Photo = {
  id: string;
  src: string;
  label: string;
  caption: string;
  credit: PhotoCredit;
};

const CC0 = "http://creativecommons.org/publicdomain/zero/1.0/";
const BY_SA_4 = "https://creativecommons.org/licenses/by-sa/4.0/";

export const PHOTOS: Photo[] = [
  {
    id: "street",
    src: "/samples/street-quezon-city.jpg",
    label: "Street, Quezon City",
    caption: "Jeepneys, a truck, a car and pedestrians on Avenue E. Rodriguez Sr.",
    credit: {
      author: "Judgefloro",
      license: "Public domain",
      source:
        "https://commons.wikimedia.org/wiki/File:01229jfWelcome_Rotonda_Quezon_City_Avenue_E._Rodriguez,_Sr._Espa%C3%B1a_Extension_Barangaysfvf_09.jpg",
    },
  },
  {
    id: "crosswalk",
    src: "/samples/crosswalk.jpg",
    label: "Crosswalk",
    caption: "A jeepney at a pedestrian crossing in Pampanga, with strong road markings.",
    credit: {
      author: "Judgefloro",
      license: "CC0 1.0",
      licenseUrl: CC0,
      source: "https://commons.wikimedia.org/wiki/File:7612Kapampangan_pedestrians_crossing_roads_or_streets_45.jpg",
    },
  },
  {
    id: "night",
    src: "/samples/night-traffic.jpg",
    label: "Night traffic",
    caption: "Low-light street with headlights and signs. Histogram bunched in the shadows.",
    credit: {
      author: "Pattaya Patrol",
      license: "CC BY-SA 4.0",
      licenseUrl: BY_SA_4,
      source: "https://commons.wikimedia.org/wiki/File:Cars_are_driving_down_the_street_at_night_2025.jpg",
    },
  },
  {
    id: "pedestrians",
    src: "/samples/pedestrians.jpg",
    label: "Pedestrians",
    caption: "People and a car under a building in Amsterdam, with deep shadow and bright sky.",
    credit: {
      author: "Fons Heijnsbroek",
      license: "CC0 1.0",
      licenseUrl: CC0,
      source:
        "https://commons.wikimedia.org/wiki/File:A_photo_in_2018_of_rear_facades_of_modern_architecture_in_Amsterdam_city,_free_download;_location_is_behind_Oosterdokseiland._Fons_Heijnsbroek,_street_photography_of_The_Netherlands_in_high_resolution;_free_image_CC0.tif",
    },
  },
  {
    id: "windows",
    src: "/samples/building-windows.jpg",
    label: "Window grid",
    caption: "Repeating vertical and diagonal edges on the Frost Building, Toronto.",
    credit: {
      author: "Maksim Sokolov (maxergon.com)",
      license: "CC BY-SA 4.0",
      licenseUrl: BY_SA_4,
      source: "https://commons.wikimedia.org/wiki/File:Windows_of_the_Frost_Building_(Toronto,_Canada).jpg",
    },
  },
  {
    id: "coins",
    src: "/samples/coins.jpg",
    label: "Coins",
    caption: "Coins on a sheet of paper, some touching. A classic segmentation target.",
    credit: {
      author: "miguesmart",
      license: "Public domain",
      source: "https://commons.wikimedia.org/wiki/File:Coins_left_on_table.jpg",
    },
  },
];

/** The photo behind the home page Pixel Field. */
export const HERO_PHOTO = PHOTOS[0];

/**
 * Hand-annotated boxes for the hero photo, drawn in the home page detection
 * chapter. They are ground-truth annotations, not model output; Lab 6 runs
 * the real detector.
 */
export const HERO_OBJECTS: AnnotatedObject[] = [
  { label: "jeepney", box: [0.398, 0.352, 0.356, 0.4] },
  { label: "jeepney", box: [0.077, 0.367, 0.181, 0.246] },
  { label: "truck", box: [0.236, 0.32, 0.097, 0.161] },
  { label: "car", box: [0.369, 0.396, 0.038, 0.115] },
  { label: "motorcycle", box: [0.873, 0.43, 0.076, 0.082] },
  { label: "person", box: [0.784, 0.414, 0.019, 0.076] },
  { label: "person", box: [0.948, 0.409, 0.029, 0.101] },
];

/** Decode a photo into an HTMLImageElement. */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/**
 * Draw a source into a w x h ImageData, halving in steps so a large photo
 * shrinks smoothly instead of aliasing.
 */
export function resample(source: CanvasImageSource & { width: number; height: number }, w: number, h: number): ImageData {
  let current: CanvasImageSource = source;
  let cw = source.width;
  let ch = source.height;
  while (cw / 2 > w && ch / 2 > h) {
    const c = document.createElement("canvas");
    c.width = Math.round(cw / 2);
    c.height = Math.round(ch / 2);
    const cx = c.getContext("2d")!;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(current, 0, 0, c.width, c.height);
    current = c;
    cw = c.width;
    ch = c.height;
  }
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(current, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}
