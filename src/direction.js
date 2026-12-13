import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export function direction(main) {
  const hero = main.querySelector(".hero");
  let reveal,
    paused = false;
  const media = gsap.matchMedia();
  let first = true;
  function run() {
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        if (hero) {
          if (first)
            gsap.from(".welcome > *", {
              y: 22,
              opacity: 0.84,
              duration: 0.62,
              stagger: 0.062,
              clearProps: "opacity,transform",
              ease: "power3.out",
            });
          first = false;
          gsap.to("#foyer", {
            scale: 1.08,
            yPercent: 7,
            ease: "none",
            scrollTrigger: {
              trigger: hero,
              start: "top top",
              end: "bottom top",
              scrub: 0.46,
            },
          });
        }
        if (main.querySelector(".artist-invite")) {
          gsap.from(".artist-invite img", {
            scale: 1.28,
            rotation: 4,
            ease: "none",
            scrollTrigger: {
              trigger: ".artist-invite",
              start: "top bottom",
              end: "bottom bottom",
              scrub: 0.55,
            },
          });
        }
      },
      main,
    );
  }
  run();
  const pictures = main.querySelector(".cards");
  const preview = main.querySelector(".room-preview");
  let active, fade;
  function choose(card) {
    if (!preview || active === card || !card) return;
    active?.classList.remove("featured-row");
    active = card;
    card.classList.add("featured-row");
    const link = card.querySelector(".card-cover");
    const image = link.querySelector("img");
    preview.href = link.href;
    preview.setAttribute("aria-label", link.getAttribute("aria-label"));
    const art = (image || link.firstElementChild).cloneNode(true);
    if (image) art.loading = "eager";
    fade?.progress(1);
    const prior = preview.firstElementChild;
    if (paused || reduced.matches || !prior)
      return preview.replaceChildren(art);
    preview.append(art);
    fade = gsap.fromTo(
      art,
      { scale: 1.1, clipPath: "inset(0 0 100% 0)" },
      {
        scale: 1,
        clipPath: "inset(0 0 0% 0)",
        duration: 0.52,
        ease: "power3.out",
        clearProps: "transform,clipPath",
        onComplete: () => prior.remove(),
      },
    );
  }
  const select = (e) => choose(e.target.closest(".card"));
  pictures.addEventListener("pointerover", select);
  pictures.addEventListener("focusin", select);
  function catalog() {
    const rows = Array.from(pictures.children);
    preview.hidden = !rows.length;
    if (!active?.isConnected) choose(rows[0]);
    reveal?.revert();
    if (paused || reduced.matches || !rows.length) return;
    reveal = gsap.context(() => {
      gsap.from(rows, {
        y: 26,
        opacity: 0.12,
        stagger: { each: 0.046, amount: Math.min(0.36, rows.length * 0.06) },
        ease: "power3.out",
        duration: 0.68,
        scrollTrigger: { trigger: pictures, start: "top 96%", once: true },
      });
      ScrollTrigger.refresh();
    }, pictures);
  }
  return {
    catalog,
    pause(value) {
      paused = value;
      if (paused) {
        media.revert();
        reveal?.revert();
        fade?.progress(1);
      } else run();
    },
    dispose() {
      media.revert();
      reveal?.revert();
      fade?.kill();
      pictures.removeEventListener("pointerover", select);
      pictures.removeEventListener("focusin", select);
    },
  };
}

export function setupMenu(root) {
  const toggle = root.querySelector("#menu-toggle"),
    menu = root.querySelector("#site-menu");
  function open(value) {
    toggle.setAttribute("aria-expanded", String(value));
    menu.hidden = !value;
    if (value && !reduced.matches)
      gsap.fromTo(
        menu,
        { y: -10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.28, overwrite: true },
      );
  }
  toggle.onclick = () => open(menu.hidden);
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !toggle.contains(e.target)) open(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      open(false);
      toggle.focus();
    }
  });
  root.addEventListener("focusout", (e) => {
    if (
      e.relatedTarget &&
      !menu.contains(e.relatedTarget) &&
      !toggle.contains(e.relatedTarget)
    )
      open(false);
  });
}
