// macOS WebKit uses Option+Tab to include links in the tab order.
export function linkTab(browserName: string, reverse = false) {
  const modifier = browserName === "webkit" && process.platform === "darwin" ? "Alt+" : "";
  return modifier + (reverse ? "Shift+Tab" : "Tab");
}
