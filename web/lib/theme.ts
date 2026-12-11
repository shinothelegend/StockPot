export type Theme = "light" | "dark";

export const THEME_KEY = "stockpot-theme";

/** Runs before first paint, so a dark-mode visitor never sees a light flash. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;
