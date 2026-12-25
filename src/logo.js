/* The logos: exactly two files, each a transparent lockup (AUF CCS + AUF-ACM) with its own fixed colours (Sean, Dec 21, 2026).
   logo-on-dark.svg: white AUF DES + light-blue ACM, for the sidebar and any dark surface.
   logo-on-light.svg: navy AUF DES + blue ACM, for the top bar, sign-in and any light surface.
   CSS never recolours them and never puts anything behind them: no background, plate, border, shadow, glow, filter or blend.
   Both are built by scripts/make-logo-svgs.py from the chapter's own art; scripts/logo-check.mjs fails the build otherwise. */
export const LOGO = { dark: "/assets/logo-on-dark.svg", light: "/assets/logo-on-light.svg" };
/* the chapter's original art, offered as downloads on Templates and guides only; never drawn as a logo in the hub */
export const ORIGINALS = { acm: "/assets/auf-acm.png", ccs: "/assets/auf-ccs.png" };
export const logoHTML = (k) => `<span class="logos"><img class="logo" data-logo="${k}" src="${LOGO[k]}" alt="AUF College of Computer Studies and AUF-ACM" width="1178" height="300"></span>`;
