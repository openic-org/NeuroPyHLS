// Project styling for Mermaid diagrams.
//
// The theme loads Mermaid on demand and renders each diagram in a closed
// shadow DOM, so page CSS cannot reach it. Instead, this script waits for the
// theme to load Mermaid and appends our rules to the theme's own `themeCSS`
// when the theme calls `mermaid.initialize`.
(() => {
  const EXTRA = [
    // `alt`, `opt`, `loop`, `par` frames: thicker purple border, filled label
    ".loopLine{stroke:#7F77DD;stroke-width:2.5px}",
    ".labelBox{fill:#7F77DD;stroke:#7F77DD}",
    ".labelText,.labelText>tspan,.labelText>span{fill:#fff;font-weight:700}",
    // first line of a note reads as its title
    "rect.note+text.noteText{font-weight:700 !important}",
    // `code` written between backticks in a label (see renderCode below)
    ".npd-code{font-family:var(--md-code-font-family,monospace);font-size:0.85em}",
    // `rect rgba(...)` backgrounds: the theme paints them
    // all one colour; keep the colours we use in the diagrams
    'rect.rect[fill^="rgba(226,75,74"]{fill:rgba(226,75,74,0.14)}',
    'rect.rect[fill^="rgba(29,158,117"]{fill:rgba(29,158,117,0.16)}',
  ].join("");

  // Mermaid sequence diagrams have no inline code style: show `text` between
  // backticks in a monospace font, and drop the backticks.
  const renderCode = (svg) =>
    svg.replace(/(<tspan[^>]*>)([^<]*)<\/tspan>/g, (all, open, text) =>
      text.includes("`")
        ? open + text.replace(/`([^`]+)`/g, '<tspan class="npd-code">$1</tspan>') + "</tspan>"
        : all,
    );

  // Sequence diagrams have no empty row: a note whose whole text is `gap`
  // (for example `Note over You: gap`) is not drawn, and the space it takes
  // is halved by moving everything below it up.
  const GAP_KEEP = 0.5;
  const shiftPairs = (list, limit, cut) =>
    list.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (all, x, y) =>
      +y >= limit ? `${x},${+y - cut}` : all,
    );
  const hideGaps = (svg) => {
    if (!svg.includes(">gap</tspan>")) return svg;
    const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
    if (doc.querySelector("parsererror")) return svg;
    const root = doc.documentElement;
    const gaps = [...root.querySelectorAll("rect.note")]
      .filter((rect) => {
        const text = rect.nextElementSibling;
        return text?.classList.contains("noteText") && text.textContent.trim() === "gap";
      })
      .map((rect) => ({ rect, y: +rect.getAttribute("y"), h: +rect.getAttribute("height") }))
      .sort((a, b) => b.y - a.y);
    for (const { rect, y, h } of gaps) {
      rect.setAttribute("visibility", "hidden");
      rect.nextElementSibling.setAttribute("visibility", "hidden");
      const limit = y + h;
      const cut = h * (1 - GAP_KEEP);
      for (const el of root.querySelectorAll("*")) {
        if (el.closest("defs, marker, style")) continue;
        if (el.tagName === "rect" && el.hasAttribute("height")) {
          const ry = +el.getAttribute("y");
          const rh = +el.getAttribute("height");
          if (ry < limit && ry + rh > limit) el.setAttribute("height", rh - cut);
        }
        for (const name of ["y", "y1", "y2", "cy"]) {
          if (el.hasAttribute(name) && +el.getAttribute(name) >= limit) {
            el.setAttribute(name, +el.getAttribute(name) - cut);
          }
        }
        if (el.hasAttribute("points")) {
          el.setAttribute("points", shiftPairs(el.getAttribute("points"), limit, cut));
        }
        const d = el.tagName === "path" && el.getAttribute("d");
        if (d && /^[MLCQ\d.,\s-]+$/.test(d)) {
          el.setAttribute("d", d.replace(/([MLCQ])?\s*(-?[\d.]+)[ ,](-?[\d.]+)/g, (all, cmd, x, py) =>
            +py >= limit ? `${cmd || " "}${x},${+py - cut}` : all,
          ));
        }
      }
      const box = root.getAttribute("viewBox")?.split(/[\s,]+/).map(Number);
      if (box?.length === 4) root.setAttribute("viewBox", `${box[0]} ${box[1]} ${box[2]} ${box[3] - cut}`);
    }
    return new XMLSerializer().serializeToString(root);
  };

  let current;
  Object.defineProperty(window, "mermaid", {
    configurable: true,
    get() {
      return current;
    },
    set(value) {
      if (value && typeof value.initialize === "function" && !value.__npdStyled) {
        const initialize = value.initialize.bind(value);
        value.initialize = (config = {}) =>
          initialize({ ...config, themeCSS: (config.themeCSS || "") + EXTRA });
        const render = value.render.bind(value);
        value.render = async (...args) => {
          const result = await render(...args);
          return { ...result, svg: hideGaps(renderCode(result.svg)) };
        };
        value.__npdStyled = true;
      }
      current = value;
    },
  });
})();
