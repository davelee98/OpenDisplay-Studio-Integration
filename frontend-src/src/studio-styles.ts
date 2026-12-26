import { css, unsafeCSS, type CSSResult } from "lit";

/**
 * Black or white, whichever stands out from a color that only the theme knows. It is white up
 * to a luminance of `lightest`, and black above it. Never translucent, as colors of a theme
 * can be. Browsers that cannot work it out drop the declaration, so put it in `@supports`.
 */
export const blackOrWhiteOn = (color: string, lightest: number): CSSResult => {
  const luminance = "0.2126 * r + 0.7152 * g + 0.0722 * b";
  const channel = `clamp(0, (${lightest} - (${luminance})) * 10000, 1)`;
  return unsafeCSS(
    `color(from ${color} srgb-linear ${channel} ${channel} ${channel} / 1)`
  );
};

/** Reset and controls every element needs: each element has its own shadow root. */
export const baseStyles = css`
  * {
    box-sizing: border-box;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
  }
  button {
    cursor: pointer;
  }
  ha-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    color: currentColor;
    line-height: 1;
  }
  /* A message for screen readers; the picture shows the same. */
  .only-spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

/** Small pieces used by more than one element. */
export const chromeStyles = css`
  .status {
    padding: 5px 10px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .status.ready {
    color: #197438;
    background: #dff5e6;
  }
  .status.draft {
    color: #635b00;
    background: #f7efc3;
  }
  .status.broken {
    color: var(--studio-text);
    background: color-mix(
      in srgb,
      var(--error-color, #db4437) 22%,
      transparent
    );
  }
  .eyebrow {
    display: block;
    color: var(--studio-muted);
    font: 700 9px/1.2 var(--code-font-family, monospace);
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .icon-button {
    border: 0;
    border-radius: 7px;
    width: 34px;
    height: 34px;
    display: inline-grid;
    place-items: center;
    background: transparent;
    color: var(--studio-muted);
  }
  .icon-button:hover {
    background: var(--studio-accent-soft);
    color: var(--studio-accent);
  }
  /**
   * Home Assistant shows it only while its sidebar is hidden. It is a large button, so the gap
   * of the row beside it is left out, which is there without it too.
   */
  ha-menu-button {
    flex: none;
    margin-inline-end: calc(-1 * var(--menu-button-gap, 8px));
  }
  .count {
    min-width: 22px;
    padding: 2px 6px;
    border-radius: 999px;
    text-align: center;
    background: var(--secondary-background-color, #eef1f2);
  }
  ha-dialog {
    --dialog-content-padding: 0;
  }
`;

/** One of a few actions in a popover, below each other. */
export const popoverEntryStyles = css`
  .popover-entry {
    width: 100%;
    min-height: 40px;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 8px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--studio-text);
    font-size: 13px;
    text-align: start;
  }
  .popover-entry:hover,
  .popover-entry:focus-visible {
    background: var(--studio-accent-soft);
    outline: 0;
  }
  .popover-entry ha-icon {
    --mdc-icon-size: 18px;
    color: var(--studio-muted);
  }
`;

/** A hint over the editor. A long text scrolls, and Close stays in sight. */
export const hintStyles = css`
  .hint {
    pointer-events: auto;
    border-radius: 8px;
    background: var(--studio-surface);
    box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
  }
  ha-alert.hint {
    max-width: 560px;
  }
  .hint-text {
    max-height: 4.5em;
    overflow-y: auto;
    overflow-wrap: anywhere;
  }
`;

/** The look shared by a dashboard card and the "add dashboard" tile next to it. */
export const tileStyles = css`
  .dashboard-card,
  .dashboard-add-card {
    min-width: 0;
    padding: 0;
    border: 1px solid var(--studio-border);
    border-radius: 13px;
    text-align: start;
    background: var(--studio-surface);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  /* A card is as tall as its picture and its two lines; the add card matches it. */
  .dashboard-add-card {
    min-height: 200px;
  }
  .dashboard-card:hover,
  .dashboard-card:focus-within,
  .dashboard-add-card:hover,
  .dashboard-add-card:focus-visible {
    border-color: color-mix(
      in srgb,
      var(--studio-accent) 55%,
      var(--studio-border)
    );
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.09);
    outline: 0;
    transform: translateY(-1px);
  }
`;

/** The parts of a card in the gallery: its picture, its lines of text and the whole as a button. */
export const cardStyles = css`
  .dashboard-card {
    position: relative;
    display: grid;
    grid-template-rows: 150px auto;
  }
  .dashboard-card-open {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: transparent;
  }
  .dashboard-card-open:focus-visible {
    outline: 2px solid var(--studio-accent);
    outline-offset: 2px;
  }
  .dashboard-card-preview {
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 35px 23px 23px;
    border-radius: 12px 12px 0 0;
    background: color-mix(
      in srgb,
      var(--primary-background-color, #f5f7f8) 70%,
      var(--studio-surface)
    );
    pointer-events: none;
  }
  .dashboard-card-copy {
    min-width: 0;
    display: grid;
    align-content: start;
    gap: 7px;
    padding: 13px 15px 15px;
    border-radius: 0 0 12px 12px;
    pointer-events: none;
  }
  .dashboard-card-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .dashboard-card-title strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }
  .dashboard-card-title .status {
    flex: none;
    padding: 3px 7px;
    font-size: 8px;
  }
  .dashboard-card-copy small {
    color: var(--studio-muted);
    font-size: 10px;
  }
`;

/**
 * The compact controls of the properties panel, measured on the reference designer: a 28 px
 * box with its label inside at the left and its unit inside at the right, a 7 px radius
 * and a 1 px border. Longer values put an 11 px label above a 28-30 px control.
 */
export const fieldStyles = css`
  .box {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
  }
  .box:hover {
    border-color: color-mix(
      in srgb,
      var(--studio-text) 25%,
      var(--studio-border)
    );
  }
  .box:focus-within {
    border-color: var(--primary-color);
  }
  .box.disabled {
    opacity: 0.55;
  }
  .box .inner-label,
  .box .unit {
    flex: none;
    color: var(--studio-muted);
    font-size: 10px;
  }
  .box input,
  .box select {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 12px;
  }
  .box input.mono {
    font-family: var(--code-font-family, monospace);
  }
  .field-label {
    display: block;
    margin-bottom: 4px;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  textarea.compact {
    display: block;
    width: 100%;
    min-height: 56px;
    padding: 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
    font-size: 12px;
    resize: vertical;
  }
  textarea.compact.mono {
    font-family: var(--code-font-family, monospace);
  }
  textarea.compact:focus {
    border-color: var(--primary-color);
    outline: 0;
  }
  .segmented {
    display: flex;
    height: 28px;
    padding: 2px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
  }
  .segmented button {
    flex: 1;
    min-width: 0;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  .segmented button[aria-pressed="true"] {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
`;

/** The layout of the settings in a section of the properties: fields, help and more fields. */
export const settingsStyles = css`
  .disclosure {
    margin-top: 10px;
  }
  .disclosure > summary {
    display: flex;
    align-items: center;
    gap: 7px;
    list-style: none;
    color: var(--studio-muted);
    font-size: 11px;
    cursor: pointer;
  }
  .disclosure > summary::-webkit-details-marker {
    display: none;
  }
  .disclosure > summary::before {
    content: "";
    flex: none;
    border: 4px solid transparent;
    border-left: 5px solid currentColor;
    border-right: 0;
    transition: transform 0.12s;
  }
  .disclosure[open] > summary::before {
    transform: rotate(90deg);
  }
  .value-fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 8px;
    margin-top: 10px;
  }
  .value-fields:first-child {
    margin-top: 0;
  }
  .value-field {
    min-width: 0;
  }
  .value-field.wide {
    grid-column: span 2;
  }
  .text-button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--primary-color);
    font-size: 11px;
  }
  .field-help {
    color: var(--studio-muted);
    font-size: 10px;
    line-height: 1.45;
  }
`;

/** What a display does for a while, with the buttons that change that. */
export const stateStyles = css`
  .state {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 8px;
  }
  .state.marked {
    padding: 8px 8px 8px 12px;
    border-radius: 10px;
    background: var(--studio-accent-soft);
  }
  .state p {
    flex: 1 1 140px;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 13px;
    font-weight: 700;
  }
  .state p:empty {
    position: absolute;
  }
  .change {
    min-height: 34px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 12px;
    border: 1px solid var(--studio-border);
    border-radius: 999px;
    background: var(--studio-surface);
    color: var(--studio-text);
    font-size: 12px;
    font-weight: 600;
  }
  .change:hover {
    border-color: var(--studio-accent);
  }
  .change[aria-disabled="true"] {
    opacity: 0.5;
    cursor: default;
  }
  .change ha-icon {
    --mdc-icon-size: 16px;
    width: 16px;
    height: 16px;
  }
`;

/** The look of a view that is one large text: the YAML and the ODL of the dashboard. */
export const codePanelStyles = css`
  .code-workspace {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: clamp(18px, 3vw, 36px);
    background: var(--primary-background-color, #f5f7f8);
  }
  .code-panel {
    width: min(1080px, 100%);
    min-height: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-inline: auto;
    padding: clamp(16px, 2vw, 24px);
    border: 1px solid var(--studio-border);
    border-radius: 12px;
    background: var(--studio-surface);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  .code-panel > header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }
  .code-panel h1 {
    margin: 4px 0 0;
    font-size: 20px;
  }
  .code-panel p {
    margin: 5px 0 0;
    color: var(--studio-muted);
    font-size: 12px;
  }
  .code-panel textarea {
    flex: 1;
    min-height: 420px;
    width: 100%;
    resize: none;
    padding: 15px;
    border: 1px solid var(--studio-border);
    border-radius: 9px;
    outline: 0;
    color: #d9e4ee;
    background: #121a24;
    font: 12px/1.55 var(--code-font-family, monospace);
    white-space: pre;
    tab-size: 2;
  }
  .code-panel textarea:focus {
    border-color: var(--studio-accent);
    box-shadow: 0 0 0 1px var(--studio-accent);
  }
  .code-status {
    min-height: 16px;
    color: var(--studio-muted);
    font-size: 11px;
    text-align: end;
  }
  @media (max-width: 600px) {
    .code-workspace {
      padding: 10px;
    }
    .code-panel {
      padding: 13px;
    }
    .code-panel > header {
      align-items: stretch;
      flex-direction: column;
    }
  }
`;
