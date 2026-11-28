/**
 * Layout of the procedural machine-vision camera.
 *
 * The optical axis is +Z: the sensor sits inside the housing near z = -2,
 * the C-mount flange is at z = 0 and the lens extends forward to z = 4.3.
 * `z0` is a part's assembled position, `z1` its position in the exploded
 * view. Units are roughly centimetres of a real 29 mm industrial camera
 * scaled up, which keeps proportions believable.
 */

export type PartId =
  | "body"
  | "pcb"
  | "sensor"
  | "cfa"
  | "ir"
  | "flange"
  | "thread"
  | "housingA"
  | "rearElement"
  | "irisRing"
  | "housingB"
  | "iris"
  | "midElement"
  | "focusRing"
  | "housingC"
  | "frontElement"
  | "bezel";

export type PartInfo = {
  id: PartId;
  label: string;
  desc: string;
  z0: number;
  z1: number;
  /** Edge detection threshold in degrees for the line drawing */
  threshold: number;
  /** Part of the sensor stack that stays visible during the fly-in */
  sensorStack?: boolean;
};

export const CFA_Z1 = -3.3;

export const PARTS: PartInfo[] = [
  {
    id: "body",
    label: "Camera housing",
    desc: "Aluminium enclosure that holds the sensor board, keeps out stray light and carries heat away from the electronics.",
    z0: -1.6,
    z1: -7.6,
    threshold: 20,
  },
  {
    id: "pcb",
    label: "Interface board",
    desc: "Reads the sensor out row by row, packs each frame and streams it to the host computer over USB3 or GigE.",
    z0: -2.35,
    z1: -4.7,
    threshold: 20,
    sensorStack: true,
  },
  {
    id: "sensor",
    label: "CMOS image sensor",
    desc: "A grid of photosites. Each one turns incoming photons into charge, and an ADC turns that charge into a number.",
    z0: -2.12,
    z1: -4.0,
    threshold: 20,
    sensorStack: true,
  },
  {
    id: "cfa",
    label: "Bayer color filter",
    desc: "A red, green and blue mosaic over the photosites, two greens per 2x2 block. Full color is rebuilt by demosaicing.",
    z0: -1.96,
    z1: CFA_Z1,
    threshold: 20,
    sensorStack: true,
  },
  {
    id: "ir",
    label: "IR-cut filter",
    desc: "Blocks near-infrared light that silicon can sense but eyes cannot, so recorded colors match human perception.",
    z0: -1.55,
    z1: -2.5,
    threshold: 20,
  },
  {
    id: "flange",
    label: "C-mount flange",
    desc: "Standard 1 inch threaded mount. Its 17.526 mm flange focal distance fixes the gap between lens and sensor.",
    z0: 0,
    z1: -1.5,
    threshold: 20,
  },
  {
    id: "thread",
    label: "Mount thread",
    desc: "32 threads per inch. Screwing the lens in sets it at the exact distance the optics were designed for.",
    z0: 0.28,
    z1: -0.7,
    threshold: 25,
  },
  {
    id: "housingA",
    label: "Rear barrel",
    desc: "Holds the rear lens group concentric with the optical axis.",
    z0: 0.6,
    z1: 0.1,
    threshold: 20,
  },
  {
    id: "rearElement",
    label: "Rear lens group",
    desc: "The last glass before the sensor. Flattens the image plane and corrects aberrations from the front groups.",
    z0: 0.9,
    z1: 1.15,
    threshold: 5,
  },
  {
    id: "irisRing",
    label: "Aperture ring",
    desc: "Sets the f-number. A smaller opening admits less light but deepens the zone of acceptable focus.",
    z0: 1.2,
    z1: 1.9,
    threshold: 12,
  },
  {
    id: "housingB",
    label: "Middle barrel",
    desc: "Houses the iris diaphragm at the optical stop of the lens.",
    z0: 1.8,
    z1: 3.0,
    threshold: 20,
  },
  {
    id: "iris",
    label: "Iris diaphragm",
    desc: "Overlapping blades form a variable opening. Halving the open area costs exactly one stop of exposure.",
    z0: 2.1,
    z1: 4.0,
    threshold: 20,
  },
  {
    id: "midElement",
    label: "Middle lens group",
    desc: "Moves with the focus ring to bring a chosen distance into sharp focus on the sensor.",
    z0: 2.75,
    z1: 4.75,
    threshold: 5,
  },
  {
    id: "focusRing",
    label: "Focus ring",
    desc: "Turning it slides lens groups along the optical axis. The knurling gives grip, the thumb screw locks it.",
    z0: 2.4,
    z1: 5.4,
    threshold: 12,
  },
  {
    id: "housingC",
    label: "Front barrel",
    desc: "Carries the front element and keeps it aligned with the rest of the optical stack.",
    z0: 3.3,
    z1: 6.8,
    threshold: 20,
  },
  {
    id: "frontElement",
    label: "Front element",
    desc: "The first glass surface. It gathers light from the scene and starts bending it toward the optical axis.",
    z0: 4.02,
    z1: 7.9,
    threshold: 5,
  },
  {
    id: "bezel",
    label: "Filter thread",
    desc: "Front ring for protective, polarizing or bandpass filters, common in industrial inspection.",
    z0: 3.9,
    z1: 8.7,
    threshold: 20,
  },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, PartInfo>;
