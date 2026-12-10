import type { Weekday } from "../types";

export const SAMPLE_CREDIT =
  "Generated photograph for the TrayLine demo. Not a real cafeteria.";

export interface DemoPhotoLine {
  menuItemId: string;
  fillFraction: number;
  edibleFraction: number;
  confidence: number;
  note: string;
}

export interface DemoPhoto {
  id: string;
  src: string;
  alt: string;
  title: string;
  caption: string;
  looksLike: Weekday | null;
  featured?: boolean;
  overallConfidence: number;
  notes: string;
  lines: DemoPhotoLine[];
}

export const DEMO_PHOTOS: DemoPhoto[] = [
  {
    id: "pizza-heavy",
    src: "/samples/pizza-heavy.jpg",
    alt: "Tray with a bite missing from a pizza slice, a few green beans, and a capped milk carton beside it.",
    title: "Most of a slice",
    caption: "One bite gone, beans barely touched, sealed carton.",
    looksLike: "fri",
    featured: true,
    overallConfidence: 0.89,
    notes: "The fruit compartment is empty, so fruit is omitted. The carton is beside the tray and still sealed.",
    lines: [
      {
        menuItemId: "pizza",
        fillFraction: 0.86,
        edibleFraction: 0.96,
        confidence: 0.9,
        note: "One bite is gone. Most of the slice is still there.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.22,
        edibleFraction: 1,
        confidence: 0.84,
        note: "A few green beans, well under a portion.",
      },
      {
        menuItemId: "milk",
        fillFraction: 1,
        edibleFraction: 1,
        confidence: 0.93,
        note: "Sealed carton beside the tray. Unopened.",
      },
    ],
  },
  {
    id: "pizza-crust",
    src: "/samples/pizza-crust.jpg",
    alt: "Tray with a pizza crust, a single green bean, and a crumpled wrapper.",
    title: "Crust only",
    caption: "The slice was eaten. A crust and one bean remain.",
    looksLike: "fri",
    overallConfidence: 0.82,
    notes: "The crushed wrapper is packaging. No milk is visible, so the milk line is nearly zero.",
    lines: [
      {
        menuItemId: "pizza",
        fillFraction: 0.18,
        edibleFraction: 0.9,
        confidence: 0.88,
        note: "Crust strip and a little sauce. Most of the slice was eaten.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.08,
        edibleFraction: 1,
        confidence: 0.8,
        note: "One green bean.",
      },
      {
        menuItemId: "milk",
        fillFraction: 0.02,
        edibleFraction: 0,
        confidence: 0.7,
        note: "Crushed wrapper. No milk left to count.",
      },
    ],
  },
  {
    id: "tenders",
    src: "/samples/tenders.jpg",
    alt: "Tray with one breaded chicken tender, several baby carrots, an apple core, and a milk carton.",
    title: "One tender left",
    caption: "Carrots mostly uneaten. The apple is a core.",
    looksLike: "mon",
    overallConfidence: 0.83,
    notes: "The core is inedible. The carton looks sealed, so milk stays at a full portion with lower confidence.",
    lines: [
      {
        menuItemId: "tenders",
        fillFraction: 0.32,
        edibleFraction: 1,
        confidence: 0.86,
        note: "One tender left from the portion.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.7,
        edibleFraction: 1,
        confidence: 0.84,
        note: "Most of the carrots are still there.",
      },
      {
        menuItemId: "fruit",
        fillFraction: 0.22,
        edibleFraction: 0.15,
        confidence: 0.9,
        note: "Apple core. Almost none of what remains is edible.",
      },
      {
        menuItemId: "milk",
        fillFraction: 1,
        edibleFraction: 1,
        confidence: 0.72,
        note: "Carton looks sealed. Confirm it was never opened.",
      },
    ],
  },
  {
    id: "pasta",
    src: "/samples/pasta.jpg",
    alt: "Tray with most of a serving of spaghetti, three broccoli florets, and an open milk carton.",
    title: "Pasta still full",
    caption: "Most of the pasta came back. Milk is about half.",
    looksLike: "tue",
    overallConfidence: 0.84,
    notes: "Broccoli is only part of a vegetable portion.",
    lines: [
      {
        menuItemId: "pasta",
        fillFraction: 0.74,
        edibleFraction: 1,
        confidence: 0.88,
        note: "Most of the pasta and sauce is still in the compartment.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.38,
        edibleFraction: 1,
        confidence: 0.82,
        note: "Three broccoli florets, under a full portion.",
      },
      {
        menuItemId: "milk",
        fillFraction: 0.45,
        edibleFraction: 1,
        confidence: 0.8,
        note: "Open carton, about half full.",
      },
    ],
  },
  {
    id: "vegetables",
    src: "/samples/vegetables.jpg",
    alt: "Tray with a full compartment of mixed vegetables, two grapes, and a milk carton beside it.",
    title: "Vegetables untouched",
    caption: "The entree is gone. The vegetables look unserved.",
    looksLike: "wed",
    overallConfidence: 0.86,
    notes: "Two grapes are a small fruit leftover. The carton beside the tray is sealed.",
    lines: [
      {
        menuItemId: "tacos",
        fillFraction: 0.04,
        edibleFraction: 1,
        confidence: 0.7,
        note: "Entree compartment is a sauce smear.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.9,
        edibleFraction: 1,
        confidence: 0.92,
        note: "Corn, green beans, and carrots look untouched.",
      },
      {
        menuItemId: "fruit",
        fillFraction: 0.12,
        edibleFraction: 1,
        confidence: 0.86,
        note: "Two grapes left.",
      },
      {
        menuItemId: "milk",
        fillFraction: 1,
        edibleFraction: 1,
        confidence: 0.8,
        note: "Sealed carton beside the tray.",
      },
    ],
  },
  {
    id: "milk-fruit",
    src: "/samples/milk-fruit.jpg",
    alt: "Tray with a whole red apple and a capped milk carton in otherwise empty compartments.",
    title: "Whole apple and milk",
    caption: "A neat tray. Both the apple and the carton are untouched.",
    looksLike: null,
    overallConfidence: 0.94,
    notes: "Empty compartments are omitted. A neat tray can still be a full portion of edible waste.",
    lines: [
      {
        menuItemId: "fruit",
        fillFraction: 0.95,
        edibleFraction: 0.85,
        confidence: 0.93,
        note: "Whole apple. The core is the inedible share of a full portion.",
      },
      {
        menuItemId: "milk",
        fillFraction: 1,
        edibleFraction: 1,
        confidence: 0.95,
        note: "Sealed carton, unopened.",
      },
    ],
  },
  {
    id: "mixed",
    src: "/samples/mixed.jpg",
    alt: "Tray with a partly eaten pizza slice, a small pile of corn, a banana peel, and an open milk carton.",
    title: "Slice, corn, and a peel",
    caption: "Pizza is partly eaten. The banana is only a peel.",
    looksLike: "fri",
    overallConfidence: 0.84,
    notes: "The peel is leftover weight, but almost none of it is edible food.",
    lines: [
      {
        menuItemId: "pizza",
        fillFraction: 0.58,
        edibleFraction: 0.95,
        confidence: 0.84,
        note: "A bitten slice, a bit over half still there.",
      },
      {
        menuItemId: "vegetables",
        fillFraction: 0.32,
        edibleFraction: 1,
        confidence: 0.86,
        note: "A small pile of corn.",
      },
      {
        menuItemId: "fruit",
        fillFraction: 0.35,
        edibleFraction: 0.05,
        confidence: 0.9,
        note: "Banana peel. The fruit is gone, so almost none of this is edible.",
      },
      {
        menuItemId: "milk",
        fillFraction: 0.34,
        edibleFraction: 1,
        confidence: 0.78,
        note: "Open carton with some milk left.",
      },
    ],
  },
  {
    id: "clean",
    src: "/samples/clean.jpg",
    alt: "Nearly empty tray with crumbs and a crumpled napkin, with a capped milk carton at its edge.",
    title: "Crumbs and a full carton",
    caption: "The compartments look clear. The carton is still sealed.",
    looksLike: "mon",
    overallConfidence: 0.78,
    notes: "The napkin is not food and is not counted. The tray looks empty, but the carton is a full portion.",
    lines: [
      {
        menuItemId: "tenders",
        fillFraction: 0.03,
        edibleFraction: 1,
        confidence: 0.6,
        note: "Crumbs only.",
      },
      {
        menuItemId: "milk",
        fillFraction: 1,
        edibleFraction: 1,
        confidence: 0.88,
        note: "Sealed carton at the edge of the tray. The cap is still on.",
      },
    ],
  },
];

export function demoPhotoById(id: string): DemoPhoto | undefined {
  return DEMO_PHOTOS.find((photo) => photo.id === id);
}
