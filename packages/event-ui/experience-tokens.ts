/** EXP01.03 — Fusion Looga, normed from approved EXP00.05 v0.2.
 * Platform-neutral literal tokens. Intentionally not exported by the legacy barrel.
 * Native apps may adopt the values in a later dedicated lot; no runtime dependency.
 */
export const experienceTokens = {
  "color": {
    "brand": {
      "violet": "#622CBD",
      "violetDeep": "#351850",
      "violetTint": "#F1E9FF",
      "orangeAction": "#BF4119",
      "orangeHover": "#A93715",
      "orangeActive": "#8E2B10",
      "orangeGlow": "#FF925B"
    },
    "surface": {
      "page": "#F8F7FA",
      "panel": "#FFFFFF",
      "subtle": "#F0EDF1",
      "immersive": "#351850",
      "disabled": "#EDE9EF"
    },
    "text": {
      "primary": "#261B31",
      "secondary": "#665B70",
      "inverse": "#FFFFFF",
      "disabled": "#6A6073"
    },
    "border": {
      "subtle": "#E7E1E9",
      "control": "#82758D",
      "focusLight": "#622CBD",
      "focusDark": "#FFFFFF"
    },
    "status": {
      "success": {
        "text": "#166640",
        "background": "#E4F4EA"
      },
      "warning": {
        "text": "#83510D",
        "background": "#FFF1D8"
      },
      "danger": {
        "text": "#A72C39",
        "background": "#FDE6E9"
      },
      "info": {
        "text": "#285CA2",
        "background": "#E5EEFB"
      },
      "neutral": {
        "text": "#5F5268",
        "background": "#F0EDF1"
      }
    }
  },
  "typography": {
    "family": {
      "heading": [
        "Archivo",
        "Inter",
        "system-ui",
        "sans-serif"
      ],
      "body": [
        "Inter",
        "system-ui",
        "sans-serif"
      ]
    },
    "scale": {
      "display": {
        "desktop": {
          "size": 56,
          "lineHeight": 58,
          "weight": 800
        },
        "mobile": {
          "size": 36,
          "lineHeight": 39,
          "weight": 800
        }
      },
      "h1": {
        "desktop": {
          "size": 40,
          "lineHeight": 44,
          "weight": 750
        },
        "mobile": {
          "size": 30,
          "lineHeight": 34,
          "weight": 750
        }
      },
      "h2": {
        "desktop": {
          "size": 28,
          "lineHeight": 34,
          "weight": 700
        },
        "mobile": {
          "size": 24,
          "lineHeight": 30,
          "weight": 700
        }
      },
      "h3": {
        "desktop": {
          "size": 20,
          "lineHeight": 26,
          "weight": 700
        },
        "mobile": {
          "size": 18,
          "lineHeight": 24,
          "weight": 700
        }
      },
      "body": {
        "size": 16,
        "lineHeight": 24,
        "weight": 400
      },
      "label": {
        "size": 14,
        "lineHeight": 20,
        "weight": 600
      },
      "caption": {
        "size": 12,
        "lineHeight": 16,
        "weight": 500
      }
    },
    "numerals": "tabular-nums pour les montants et quantités"
  },
  "space": {
    "0": 0,
    "1": 4,
    "2": 8,
    "3": 12,
    "4": 16,
    "5": 20,
    "6": 24,
    "8": 32,
    "10": 40,
    "12": 48,
    "16": 64
  },
  "radius": {
    "small": 6,
    "control": 8,
    "card": 16,
    "immersive": 24,
    "pill": 999
  },
  "size": {
    "button": {
      "small": 40,
      "default": 44,
      "primary": 48
    },
    "touchTargetMin": 44,
    "icon": {
      "small": 16,
      "default": 20,
      "large": 24
    },
    "focusRing": 2,
    "focusOffset": 2
  },
  "layout": {
    "breakpoints": {
      "smallMobile": 320,
      "mobileReference": 390,
      "tablet": 768,
      "desktop": 1024,
      "wide": 1440
    },
    "containerMax": 1280,
    "gutter": {
      "mobile": 16,
      "tablet": 24,
      "desktop": 32
    },
    "catalogueColumns": {
      "320-767": 2,
      "768-1023": 3,
      "1024+": 4
    },
    "modeListSingleColumnWhenNeeded": true
  },
  "motion": {
    "durationMs": {
      "instantFeedback": 100,
      "control": 160,
      "panel": 220,
      "transitionMax": 300
    },
    "easing": "cubic-bezier(0.2, 0.8, 0.2, 1)",
    "reducedMotion": "disable nonessential transitions, autoplay and parallax"
  },
  "shadow": {
    "rest": "none or 0 1px 4px rgba(38,27,49,.05)",
    "hover": "0 6px 18px rgba(38,27,49,.10)",
    "overlay": "0 12px 32px rgba(38,27,49,.16)"
  }
} as const;
export type ExperienceTone = keyof typeof experienceTokens.color.status;
