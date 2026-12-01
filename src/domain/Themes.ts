/** Editor colour schemes for the monospace test: background, text, then token colours. */
export interface Theme {
  readonly bg: string
  readonly fg: string
  readonly comment: string
  readonly keyword: string
  readonly string: string
  readonly number: string
  readonly fn: string
  /** Deleted lines and errors. */
  readonly red: string
}

const theme = (
  bg: string, fg: string, comment: string, keyword: string, string: string, number: string, fn: string, red: string
): Theme => ({ bg, fg, comment, keyword, string, number, fn, red })

// Twenty widely used schemes, light ones included.
export const THEMES: Readonly<Record<string, Theme>> = {
  "One Dark": theme("#282c34", "#abb2bf", "#5c6370", "#c678dd", "#98c379", "#d19a66", "#61afef", "#e06c75"),
  "Dracula": theme("#282a36", "#f8f8f2", "#6272a4", "#ff79c6", "#f1fa8c", "#bd93f9", "#50fa7b", "#ff5555"),
  "Monokai": theme("#272822", "#f8f8f2", "#75715e", "#f92672", "#e6db74", "#ae81ff", "#a6e22e", "#f92672"),
  "GitHub Dark": theme("#0d1117", "#e6edf3", "#8b949e", "#ff7b72", "#a5d6ff", "#79c0ff", "#d2a8ff", "#f85149"),
  "GitHub Light": theme("#ffffff", "#1f2328", "#6e7781", "#cf222e", "#0a3069", "#0550ae", "#8250df", "#d1242f"),
  "Solarized Dark": theme("#002b36", "#839496", "#586e75", "#859900", "#2aa198", "#d33682", "#268bd2", "#dc322f"),
  "Solarized Light": theme("#fdf6e3", "#657b83", "#93a1a1", "#859900", "#2aa198", "#d33682", "#268bd2", "#dc322f"),
  "Nord": theme("#2e3440", "#d8dee9", "#616e88", "#81a1c1", "#a3be8c", "#b48ead", "#88c0d0", "#bf616a"),
  "Gruvbox Dark": theme("#282828", "#ebdbb2", "#928374", "#fb4934", "#b8bb26", "#d3869b", "#fabd2f", "#fb4934"),
  "Gruvbox Light": theme("#fbf1c7", "#3c3836", "#928374", "#9d0006", "#79740e", "#8f3f71", "#b57614", "#9d0006"),
  "Tokyo Night": theme("#1a1b26", "#c0caf5", "#565f89", "#bb9af7", "#9ece6a", "#ff9e64", "#7aa2f7", "#f7768e"),
  "Catppuccin Mocha": theme("#1e1e2e", "#cdd6f4", "#7f849c", "#cba6f7", "#a6e3a1", "#fab387", "#89b4fa", "#f38ba8"),
  "Catppuccin Latte": theme("#eff1f5", "#4c4f69", "#8c8fa1", "#8839ef", "#40a02b", "#fe640b", "#1e66f5", "#d20f39"),
  "Rosé Pine": theme("#191724", "#e0def4", "#6e6a86", "#31748f", "#f6c177", "#c4a7e7", "#ebbcba", "#eb6f92"),
  "Everforest Dark": theme("#2d353b", "#d3c6aa", "#859289", "#e67e80", "#a7c080", "#d699b6", "#83c092", "#e67e80"),
  "Night Owl": theme("#011627", "#d6deeb", "#637777", "#c792ea", "#ecc48d", "#f78c6c", "#82aaff", "#ef5350"),
  "Kanagawa": theme("#1f1f28", "#dcd7ba", "#727169", "#957fb8", "#98bb6c", "#d27e99", "#7e9cd8", "#e46876"),
  "Tomorrow Night": theme("#1d1f21", "#c5c8c6", "#969896", "#b294bb", "#b5bd68", "#de935f", "#81a2be", "#cc6666"),
  "Ayu Dark": theme("#0b0e14", "#bfbdb6", "#5c6773", "#ff8f40", "#aad94c", "#d2a6ff", "#ffb454", "#f07178"),
  "Material Palenight": theme("#292d3e", "#a6accd", "#676e95", "#c792ea", "#c3e88d", "#f78c6c", "#82aaff", "#ff5370")
}

export const THEME_NAMES = Object.keys(THEMES)
export const DEFAULT_THEME = "One Dark"

/** CSS custom properties for `.sample.code` and its token spans. */
export const themeVars = (name: string) => {
  const t = THEMES[name] ?? THEMES[DEFAULT_THEME]!
  return {
    "--code-bg": t.bg,
    "--code-fg": t.fg,
    "--t-comment": t.comment,
    "--t-keyword": t.keyword,
    "--t-string": t.string,
    "--t-number": t.number,
    "--t-fn": t.fn,
    "--t-red": t.red
  }
}
