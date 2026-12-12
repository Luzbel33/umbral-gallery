import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export function direction(main) {
  const hero = main.querySelector(".hero");
  let change,
    reveal,
    paused = false;
  const media = gsap.matchMedia();
  let first = true;
  function run() {
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        if (hero) {
          // Keep the room links interactive throughout the opening.
          if (first)
            gsap
              .timeline({ defaults: { ease: "expo.out" } })
              .from(".masthead path", {
                yPercent: 105,
                duration: 0.94,
                stagger: 0.048,
                clearProps: "transform",
              })
              .from(
                ".plinth",
                {
                  yPercent: 15,
                  rotation: -14,
                  scale: 0.6,
                  opacity: 0,
                  duration: 1.12,
                  clearProps: "transform,opacity",
                },
                0.13,
              )
              .from(
                ".edition-info,.hero-pager,.enter-box",
                {
                  y: 24,
                  opacity: 0,
                  duration: 0.55,
                  stagger: 0.065,
                  clearProps: "transform,opacity",
                },
                0.32,
              );
          first = false;
          gsap
            .timeline({
              scrollTrigger: {
                trigger: hero,
                start: "top top",
                end: "bottom top",
                scrub: 0.45,
              },
            })
            .to(".type-wall", { yPercent: -32, scale: 0.88, ease: "none" }, 0)
            .to(
              "#atlas",
              { rotation: 30, yPercent: 16, scale: 0.68, ease: "none" },
              0,
            )
            .to(".floor-shadow", { scaleX: 0.45, opacity: 0 }, 0);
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
    step(sign) {
      change?.revert();
      if (paused || reduced.matches) return;
      change = gsap
        .timeline()
        .from(".masthead path", {
          yPercent: sign * 17,
          clearProps: "transform",
          stagger: { each: 0.042, from: sign > 0 ? "start" : "end" },
          duration: 0.65,
          ease: "power3.out",
        })
        .from(
          ".metadata,#hero-detail,#hero-desc",
          {
            y: sign * 14,
            opacity: 0,
            stagger: 0.06,
            duration: 0.5,
            ease: "power3.out",
          },
          0,
        )
        .from("#slide-no", { rotationX: 90, duration: 0.32 }, 0);
    },
    pause(value) {
      paused = value;
      if (paused) {
        media.revert();
        change?.revert();
        reveal?.revert();
        fade?.progress(1);
      } else run();
    },
    dispose() {
      media.revert();
      change?.revert();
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
