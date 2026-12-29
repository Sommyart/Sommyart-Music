export type Skin = "cyan" | "green";
const KEY = "sommyart-skin";

export function getSkin(): Skin {
  try {
    return localStorage.getItem(KEY) === "green" ? "green" : "cyan";
  } catch {
    return "cyan";
  }
}

export function applySkin(skin: Skin = getSkin()) {
  document.documentElement.classList.toggle("skin-green", skin === "green");
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", skin === "green" ? "#39ff14" : "#00d4ff");
}

export function setSkin(skin: Skin) {
  try {
    localStorage.setItem(KEY, skin);
  } catch {
    /* the skin still applies for this visit */
  }
  applySkin(skin);
}
