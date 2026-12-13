// Hex values are display colors shared by the UI and WebGL.
export const palettes = {
  aurora: {
    name: "Aurora",
    accent: "#85edff",
    cool: "#3970eb",
    hot: "#a3f8ff",
    rim: "#8efbfb",
    mist: "#2245ab",
    dust: "#984ddb",
  },
  violet: {
    name: "Violet",
    accent: "#c6a8ff",
    cool: "#7446e1",
    hot: "#ffd0f5",
    rim: "#ffa3ce",
    mist: "#522aaf",
    dust: "#ec6285",
  },
  ember: {
    name: "Ember",
    accent: "#ffab79",
    cool: "#e45227",
    hot: "#ffcb7a",
    rim: "#ffc167",
    mist: "#126d94",
    dust: "#b9492a",
  },
  silver: {
    name: "Silver",
    accent: "#efbe86",
    cool: "#7aa6eb",
    hot: "#fae3b8",
    rim: "#ff9645",
    mist: "#1a3a7d",
    dust: "#8a4720",
  },
} as const;

export type Palette = keyof typeof palettes;
export const defaultPalette: Palette = "aurora";
