/** PostNewsroom Tailwind preset — Design system built on Material Design 3.
 *  tailwind.config.js: module.exports = { presets: [require('./tailwind-preset.cjs')], content: [...] }
 *  Import tokens.css once. Then: <div class="bg-md-surface-container text-md-on-surface rounded-medium shadow-level1 font-plain text-body-large">
 *  Colours resolve through --md-sys-color-* so light/dark switch automatically. */
const tokens = {
  "colors": {
    "md": {
      "primary": "var(--md-sys-color-primary)",
      "on-primary": "var(--md-sys-color-on-primary)",
      "primary-container": "var(--md-sys-color-primary-container)",
      "on-primary-container": "var(--md-sys-color-on-primary-container)",
      "secondary": "var(--md-sys-color-secondary)",
      "on-secondary": "var(--md-sys-color-on-secondary)",
      "secondary-container": "var(--md-sys-color-secondary-container)",
      "on-secondary-container": "var(--md-sys-color-on-secondary-container)",
      "tertiary": "var(--md-sys-color-tertiary)",
      "on-tertiary": "var(--md-sys-color-on-tertiary)",
      "tertiary-container": "var(--md-sys-color-tertiary-container)",
      "on-tertiary-container": "var(--md-sys-color-on-tertiary-container)",
      "sun": "var(--md-sys-color-sun)",
      "on-sun": "var(--md-sys-color-on-sun)",
      "sun-container": "var(--md-sys-color-sun-container)",
      "on-sun-container": "var(--md-sys-color-on-sun-container)",
      "error": "var(--md-sys-color-error)",
      "on-error": "var(--md-sys-color-on-error)",
      "error-container": "var(--md-sys-color-error-container)",
      "on-error-container": "var(--md-sys-color-on-error-container)",
      "background": "var(--md-sys-color-background)",
      "on-background": "var(--md-sys-color-on-background)",
      "surface": "var(--md-sys-color-surface)",
      "on-surface": "var(--md-sys-color-on-surface)",
      "surface-variant": "var(--md-sys-color-surface-variant)",
      "on-surface-variant": "var(--md-sys-color-on-surface-variant)",
      "surface-dim": "var(--md-sys-color-surface-dim)",
      "surface-bright": "var(--md-sys-color-surface-bright)",
      "surface-container-lowest": "var(--md-sys-color-surface-container-lowest)",
      "surface-container-low": "var(--md-sys-color-surface-container-low)",
      "surface-container": "var(--md-sys-color-surface-container)",
      "surface-container-high": "var(--md-sys-color-surface-container-high)",
      "surface-container-highest": "var(--md-sys-color-surface-container-highest)",
      "outline": "var(--md-sys-color-outline)",
      "outline-variant": "var(--md-sys-color-outline-variant)",
      "inverse-surface": "var(--md-sys-color-inverse-surface)",
      "inverse-on-surface": "var(--md-sys-color-inverse-on-surface)",
      "inverse-primary": "var(--md-sys-color-inverse-primary)",
      "scrim": "var(--md-sys-color-scrim)",
      "shadow": "var(--md-sys-color-shadow)"
    },
    "brand": {
      "signal": "#FF5A28",
      "indigo": "#5A5CF2",
      "teal": "#12B3A0",
      "sun": "#FFBA35",
      "ink": "#1B1B1F",
      "surface": "#FBF8FD"
    },
    "agent": {
      "scoop": "#FF5A28",
      "slate": "#5A5CF2",
      "quill": "#FFBA35",
      "echo": "#FFB5A0",
      "ledger": "#12B3A0",
      "scout": "#A0A3FF",
      "beacon": "#008677"
    },
    "palette": {
      "primary": {
        "0": "#000000",
        "5": "#280500",
        "10": "#3B0900",
        "15": "#4D0F00",
        "20": "#601500",
        "25": "#731B00",
        "30": "#872100",
        "35": "#9B2800",
        "40": "#B02E00",
        "45": "#C63500",
        "50": "#D9400B",
        "60": "#FD5927",
        "70": "#FF8B6A",
        "80": "#FFB5A0",
        "90": "#FFDBD1",
        "95": "#FFEDE8",
        "98": "#FFF8F6",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      },
      "secondary": {
        "0": "#000000",
        "5": "#03004D",
        "10": "#07006C",
        "15": "#0C008A",
        "20": "#1100A9",
        "25": "#1D13BE",
        "30": "#2C28C8",
        "35": "#3A39D3",
        "40": "#4748DF",
        "45": "#5456EC",
        "50": "#6163F9",
        "60": "#8083FF",
        "70": "#A0A3FF",
        "80": "#C0C1FF",
        "90": "#E1E0FF",
        "95": "#F2EFFF",
        "98": "#FCF8FF",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      },
      "tertiary": {
        "0": "#000000",
        "5": "#001411",
        "10": "#00201C",
        "15": "#002C26",
        "20": "#003730",
        "25": "#00443C",
        "30": "#005047",
        "35": "#005D53",
        "40": "#006B5F",
        "45": "#00786B",
        "50": "#008677",
        "60": "#00A391",
        "70": "#2DBFAC",
        "80": "#54DBC7",
        "90": "#74F8E3",
        "95": "#B5FFF0",
        "98": "#E5FFF8",
        "99": "#F3FFFB",
        "100": "#FFFFFF"
      },
      "sun": {
        "0": "#000000",
        "5": "#1A0F00",
        "10": "#281900",
        "15": "#352200",
        "20": "#422C00",
        "25": "#513600",
        "30": "#5F4100",
        "35": "#6E4C00",
        "40": "#7E5700",
        "45": "#8E6200",
        "50": "#9E6E00",
        "60": "#BF8600",
        "70": "#E19F00",
        "80": "#FFBA35",
        "90": "#FFDEAC",
        "95": "#FFEED9",
        "98": "#FFF8F3",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      },
      "error": {
        "0": "#000000",
        "5": "#2D0001",
        "10": "#410002",
        "15": "#540003",
        "20": "#690005",
        "25": "#7E0007",
        "30": "#93000A",
        "35": "#A80710",
        "40": "#BA1A1A",
        "45": "#CC2925",
        "50": "#DE3730",
        "60": "#FF5449",
        "70": "#FF897D",
        "80": "#FFB4AB",
        "90": "#FFDAD6",
        "95": "#FFEDEA",
        "98": "#FFF8F7",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      },
      "neutral": {
        "0": "#000000",
        "5": "#111114",
        "10": "#1B1B1F",
        "15": "#262529",
        "20": "#303034",
        "25": "#3B3B3F",
        "30": "#47464A",
        "35": "#535256",
        "40": "#5F5E62",
        "45": "#6B6A6E",
        "50": "#78767A",
        "60": "#929094",
        "70": "#ACAAAF",
        "80": "#C8C5CA",
        "90": "#E4E1E6",
        "95": "#F3F0F4",
        "98": "#FBF8FD",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      },
      "neutral-variant": {
        "0": "#000000",
        "5": "#101018",
        "10": "#1A1B23",
        "15": "#25252D",
        "20": "#2F3038",
        "25": "#3A3B43",
        "30": "#46464F",
        "35": "#52525B",
        "40": "#5E5E67",
        "45": "#6A6A73",
        "50": "#777680",
        "60": "#90909A",
        "70": "#ABAAB4",
        "80": "#C7C5D0",
        "90": "#E3E1EC",
        "95": "#F1EFFA",
        "98": "#FBF8FF",
        "99": "#FFFBFF",
        "100": "#FFFFFF"
      }
    }
  },
  "fontFamily": {
    "brand": [
      "Outfit",
      "Roboto",
      "system-ui",
      "sans-serif"
    ],
    "plain": [
      "Roboto",
      "system-ui",
      "-apple-system",
      "Segoe UI",
      "sans-serif"
    ],
    "mono": [
      "Roboto Mono",
      "ui-monospace",
      "monospace"
    ]
  },
  "fontSize": {
    "display-large": [
      "3.5625rem",
      {
        "lineHeight": "4rem",
        "letterSpacing": "-0.015625rem",
        "fontWeight": "500"
      }
    ],
    "display-medium": [
      "2.8125rem",
      {
        "lineHeight": "3.25rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "display-small": [
      "2.25rem",
      {
        "lineHeight": "2.75rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "headline-large": [
      "2rem",
      {
        "lineHeight": "2.5rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "headline-medium": [
      "1.75rem",
      {
        "lineHeight": "2.25rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "headline-small": [
      "1.5rem",
      {
        "lineHeight": "2rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "title-large": [
      "1.375rem",
      {
        "lineHeight": "1.75rem",
        "letterSpacing": "0rem",
        "fontWeight": "500"
      }
    ],
    "title-medium": [
      "1rem",
      {
        "lineHeight": "1.5rem",
        "letterSpacing": "0.009375rem",
        "fontWeight": "500"
      }
    ],
    "title-small": [
      "0.875rem",
      {
        "lineHeight": "1.25rem",
        "letterSpacing": "0.00625rem",
        "fontWeight": "500"
      }
    ],
    "body-large": [
      "1rem",
      {
        "lineHeight": "1.5rem",
        "letterSpacing": "0.03125rem",
        "fontWeight": "400"
      }
    ],
    "body-medium": [
      "0.875rem",
      {
        "lineHeight": "1.25rem",
        "letterSpacing": "0.015625rem",
        "fontWeight": "400"
      }
    ],
    "body-small": [
      "0.75rem",
      {
        "lineHeight": "1rem",
        "letterSpacing": "0.025rem",
        "fontWeight": "400"
      }
    ],
    "label-large": [
      "0.875rem",
      {
        "lineHeight": "1.25rem",
        "letterSpacing": "0.00625rem",
        "fontWeight": "500"
      }
    ],
    "label-medium": [
      "0.75rem",
      {
        "lineHeight": "1rem",
        "letterSpacing": "0.03125rem",
        "fontWeight": "500"
      }
    ],
    "label-small": [
      "0.6875rem",
      {
        "lineHeight": "1rem",
        "letterSpacing": "0.03125rem",
        "fontWeight": "500"
      }
    ]
  },
  "borderRadius": {
    "none": "0px",
    "extra-small": "4px",
    "small": "8px",
    "medium": "12px",
    "large": "16px",
    "extra-large": "28px",
    "full": "9999px"
  },
  "boxShadow": {
    "level0": "none",
    "level1": "0 1px 2px 0 rgba(0,0,0,.30), 0 1px 3px 1px rgba(0,0,0,.15)",
    "level2": "0 1px 2px 0 rgba(0,0,0,.30), 0 2px 6px 2px rgba(0,0,0,.15)",
    "level3": "0 1px 3px 0 rgba(0,0,0,.30), 0 4px 8px 3px rgba(0,0,0,.15)",
    "level4": "0 2px 3px 0 rgba(0,0,0,.30), 0 6px 10px 4px rgba(0,0,0,.15)",
    "level5": "0 4px 4px 0 rgba(0,0,0,.30), 0 8px 12px 6px rgba(0,0,0,.15)"
  },
  "transitionTimingFunction": {
    "emphasized": "cubic-bezier(0.2, 0, 0, 1)",
    "emphasized-decelerate": "cubic-bezier(0.05, 0.7, 0.1, 1)",
    "emphasized-accelerate": "cubic-bezier(0.3, 0, 0.8, 0.15)",
    "standard": "cubic-bezier(0.2, 0, 0, 1)",
    "standard-decelerate": "cubic-bezier(0, 0, 0, 1)",
    "standard-accelerate": "cubic-bezier(0.3, 0, 1, 1)",
    "linear": "linear"
  },
  "transitionDuration": {
    "short1": "50ms",
    "short2": "100ms",
    "short3": "150ms",
    "short4": "200ms",
    "medium1": "250ms",
    "medium2": "300ms",
    "medium3": "350ms",
    "medium4": "400ms",
    "long1": "450ms",
    "long2": "500ms",
    "long3": "550ms",
    "long4": "600ms",
    "extra-long1": "700ms",
    "extra-long2": "800ms",
    "extra-long3": "900ms",
    "extra-long4": "1000ms"
  },
  "screens": {
    "medium": "600px",
    "expanded": "840px",
    "large": "1200px",
    "xl": "1600px"
  }
};
module.exports = {
  darkMode: ['variant', ['&:where([data-theme=dark], .dark, [data-theme=dark] *, .dark *)']],
  theme: { extend: tokens },
};
