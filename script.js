/* =========================================================
   Rob Helsby - Site script
   ========================================================= */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktop = window.matchMedia("(min-width: 62em)");
  const hero = document.querySelector(".hero");

  /* ---------------------------------------------------------
     0. Hero load-in - headline rises in line by line
     --------------------------------------------------------- */
  const docEl = document.documentElement;

  // Wrap each word of the headline so lines can be staggered
  function splitHeadline(el) {
    const units = [];
    const wrap = () => {
      const span = document.createElement("span");
      span.className = "hw";
      units.push(span);
      return span;
    };

    function splitText(node) {
      const frag = document.createDocumentFragment();
      node.textContent.split(/([ \t\n\r]+)/).forEach((part, i) => {
        if (!part) return;
        if (/^[ \t\n\r]+$/.test(part)) {
          frag.appendChild(document.createTextNode(" "));
        } else if (i === 0 && part.startsWith("\u00a0") && units.length) {
          // Non-breaking space: keep this word glued to the one before (the "&")
          units[units.length - 1].appendChild(document.createTextNode(part));
        } else {
          wrap().textContent = part;
          frag.appendChild(units[units.length - 1]);
        }
      });
      node.replaceWith(frag);
    }

    [...el.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        splitText(node);
      } else if (node.classList?.contains("amp")) {
        const unit = wrap();
        node.replaceWith(unit);
        unit.appendChild(node);
      } else {
        [...node.childNodes].forEach((inner) => {
          if (inner.nodeType === Node.TEXT_NODE) splitText(inner);
        });
      }
    });

    // Number each word by the line it sits on
    let line = -1;
    let lastTop = null;
    units.forEach((unit) => {
      const top = unit.offsetTop;
      if (lastTop === null || Math.abs(top - lastTop) > 4) {
        line += 1;
        lastTop = top;
      }
      unit.style.setProperty("--line", line);
    });
    return line + 1;
  }

  if (docEl.classList.contains("intro")) {
    const title = document.querySelector(".hero__title");
    let started = false;
    const play = () => {
      if (started) return;
      started = true;
      const lines = title ? splitHeadline(title) : 4;
      docEl.style.setProperty("--intro-after", `${350 + lines * 110 + 250}ms`);
      requestAnimationFrame(() => docEl.classList.add("intro-play"));
    };
    // Wait for the fonts (so lines are measured correctly), but never longer than 0.8s
    Promise.race([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise((resolve) => window.setTimeout(resolve, 800)),
    ]).then(play);
  }

  /* ---------------------------------------------------------
     1. Pause control for the logo ticker
     --------------------------------------------------------- */
  let heroVisible = true;
  let userPaused = false;

  // Pause / play button
  const pauseBtn = document.querySelector(".hero__pause");
  pauseBtn?.addEventListener("click", () => {
    userPaused = !userPaused;
    hero.classList.toggle("is-paused", userPaused);
    pauseBtn.setAttribute("aria-label", userPaused ? "Play client logos" : "Pause client logos");
    syncTicker();
  });

  // Text with a start date: swaps itself for the data-then wording from that day on
  document.querySelectorAll("[data-from]").forEach((el) => {
    if (new Date() >= new Date(`${el.dataset.from}T00:00:00`)) el.textContent = el.dataset.then;
  });

  /* ---------------------------------------------------------
     2. Logo ticker - seamless loop at a constant speed
     --------------------------------------------------------- */
  const TICKER_SPEED = 45; // pixels per second

  // Tickers slow to a stop and ease back up to speed, rather than halting dead.
  // Hovering stops them; hold(true) keeps them stopped until hold(false)
  function glider(root, moving) {
    const EASE_MS = 600;
    let held = false;
    let hovered = false;
    let frame;
    const animation = () => moving.getAnimations?.()[0];

    function settle(instant) {
      const anim = animation();
      if (!anim) return;
      window.cancelAnimationFrame(frame);
      const from = anim.playbackRate;
      const to = held || hovered ? 0 : 1;
      if (instant || from === to) { anim.playbackRate = to; return; }
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / EASE_MS);
        anim.playbackRate = from + (to - from) * (1 - (1 - t) ** 3);
        if (t < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }

    // Only when the mouse itself moves: scrolling a ticker under a still cursor doesn't stop it
    root.addEventListener("pointermove", (e) => {
      if (hovered || e.pointerType !== "mouse" || !(e.movementX || e.movementY)) return;
      hovered = true;
      settle();
    });
    root.addEventListener("pointerleave", () => { if (hovered) { hovered = false; settle(); } });
    moving.addEventListener("animationstart", () => settle(true));
    return { hold(on) { held = on; settle(); } };
  }

  const ticker = document.querySelector("[data-ticker]");
  const track = ticker?.querySelector(".ticker__track");
  const list = track?.querySelector(".ticker__list");
  const originals = list ? [...list.children] : [];
  if (track) glider(ticker, track);

  // Paused when the hero is off screen or the pause button is on
  function syncTicker() {
    ticker?.classList.toggle("is-paused", !heroVisible || userPaused);
    syncStrip();
  }

  // Below desktop (and for reduced motion) the logos are a strip you can swipe.
  // It drifts by itself until touched, then carries on a moment after you let go
  const strip = { on: false, pos: 0, last: 0, frame: 0, resumeAt: 0, touching: false };

  function stepStrip(now) {
    strip.frame = window.requestAnimationFrame(stepStrip);
    const dt = Math.min(0.1, (now - strip.last) / 1000);
    strip.last = now;
    const loop = list.offsetWidth;
    if (strip.touching || now < strip.resumeAt) {
      // Let people carry on swiping past either end
      if (!strip.touching && ticker.scrollLeft <= 0) ticker.scrollLeft += loop;
      else if (!strip.touching && ticker.scrollLeft >= loop) ticker.scrollLeft -= loop;
      strip.pos = ticker.scrollLeft;
      return;
    }
    strip.pos += TICKER_SPEED * dt;
    if (strip.pos >= loop) strip.pos -= loop;
    ticker.scrollLeft = strip.pos;
  }

  function syncStrip() {
    if (!ticker) return;
    strip.on = !desktop.matches || reduceMotion.matches;
    ticker.classList.toggle("is-strip", strip.on);
    if (strip.on) {
      ticker.tabIndex = 0;
      ticker.setAttribute("role", "group");
      ticker.setAttribute("aria-label", "Client logos, scroll sideways for more");
    } else {
      ["tabindex", "role", "aria-label"].forEach((name) => ticker.removeAttribute(name));
      ticker.scrollLeft = 0;
    }
    window.cancelAnimationFrame(strip.frame);
    if (strip.on && heroVisible && !userPaused && !reduceMotion.matches) {
      strip.pos = ticker.scrollLeft;
      strip.last = performance.now();
      strip.frame = window.requestAnimationFrame(stepStrip);
    }
  }

  if (ticker) {
    const rest = () => { strip.resumeAt = performance.now() + 2500; };
    ticker.addEventListener("touchstart", () => { strip.touching = true; }, { passive: true });
    ["touchend", "touchcancel"].forEach((type) =>
      ticker.addEventListener(type, () => { strip.touching = false; rest(); }, { passive: true }));
    ["wheel", "keydown", "pointerdown"].forEach((type) => ticker.addEventListener(type, rest, { passive: true }));
    desktop.addEventListener("change", syncTicker);
    reduceMotion.addEventListener("change", syncTicker);
  }

  function buildTicker() {
    if (!ticker) return;
    track.querySelectorAll("[data-clone]").forEach((n) => n.remove());
    list.querySelectorAll("[data-fill]").forEach((n) => n.remove());

    let guard = 0;
    while (list.offsetWidth < ticker.clientWidth && guard++ < 10) {
      originals.forEach((item) => {
        const copy = item.cloneNode(true);
        copy.dataset.fill = "";
        copy.setAttribute("aria-hidden", "true");
        list.appendChild(copy);
      });
    }

    const clone = list.cloneNode(true);
    clone.dataset.clone = "";
    clone.setAttribute("aria-hidden", "true");
    clone.removeAttribute("aria-label");
    track.appendChild(clone);

    track.style.setProperty("--ticker-duration", `${list.offsetWidth / TICKER_SPEED}s`);
  }

  /* ---------------------------------------------------------
     3. Navigation
     --------------------------------------------------------- */
  const nav = document.querySelector(".site-nav");
  const navList = nav.querySelector(".site-nav__list");
  const navCurrent = nav.querySelector(".site-nav__current");
  const navLabel = nav.querySelector(".site-nav__label");
  const navToggle = nav.querySelector(".site-nav__toggle");
  const brand = document.querySelector(".brand");

  const links = [...nav.querySelectorAll('a[href^="#"]')];
  const targets = links
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);
  const themed = [...document.querySelectorAll("main [data-theme]")];

  const COLLAPSE_AFTER_PX = 160; // scroll this far after opening the menu and it folds back to the label
  const SWAP_MS = 450;

  let mode = "links";     // mobile bar: "links" | "label"
  let expandedAt = null;  // scroll position when the menu button was tapped
  let pendingId = null;   // section a tapped link is scrolling towards
  let pendingTimer;
  let labelTimer;

  // Which themed section sits behind an element? ("light" or "dark")
  function themeUnder(el) {
    const r = el.getBoundingClientRect();
    const probe = r.top + r.height / 2;
    const under = themed.find((s) => {
      const b = s.getBoundingClientRect();
      return b.top <= probe && b.bottom > probe;
    });
    return under ? under.dataset.theme : "dark";
  }

  // Which nav section is the reader in?
  function currentSectionId() {
    const line = window.innerHeight * 0.4;
    // The last one passed stays current, so Experience also covers the testimonials
    let active = targets.filter((t) => t.getBoundingClientRect().top <= line).pop();
    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom) active = targets[targets.length - 1];
    return active ? active.id : null;
  }

  const linkFor = (id) => links.find((a) => a.hash === `#${id}`);

  // Mobile bar: fade one layer out upwards, the other in from below
  function show(el) {
    el.classList.remove("is-leaving");
    el.classList.add("is-shown");
  }
  function hide(el) {
    if (!el.classList.contains("is-shown")) return;
    el.classList.remove("is-shown");
    el.classList.add("is-leaving");
    window.setTimeout(() => {
      if (!el.classList.contains("is-shown")) el.classList.remove("is-leaving");
    }, SWAP_MS);
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    nav.dataset.mode = mode;
    if (mode === "label") {
      hide(navList);
      show(navCurrent);
      navToggle.setAttribute("aria-expanded", "false");
    } else {
      hide(navCurrent);
      show(navList);
      navToggle.setAttribute("aria-expanded", "true");
    }
  }

  // Swap the label text: old one out upwards, new one in from below
  function setLabel(text) {
    if (navLabel.dataset.text === text) return;
    navLabel.dataset.text = text;
    window.clearTimeout(labelTimer);

    const animate = mode === "label" && navLabel.textContent && !reduceMotion.matches;
    if (!animate) {
      navLabel.textContent = text;
      return;
    }
    navLabel.classList.add("is-out");
    labelTimer = window.setTimeout(() => {
      navLabel.textContent = text;
      navLabel.classList.remove("is-out");
      navLabel.classList.add("is-in");
      void navLabel.offsetWidth; // commit the start position
      navLabel.classList.remove("is-in");
    }, 250);
  }

  function clearPending() {
    pendingId = null;
    window.clearTimeout(pendingTimer);
  }

  // Mobile: tuck "Rob Helsby" away while scrolling down, bring it back on the way up
  const TUCK_THRESHOLD = 8; // px of scroll before it reacts, so small jitters are ignored
  let lastScrollY = window.scrollY;

  function updateBrandTuck() {
    if (!brand) return;
    const y = window.scrollY;
    if (hero && y < hero.offsetHeight * 0.6) {
      brand.classList.add("is-tucked");        // the headline already says the name
    } else if (y > lastScrollY + TUCK_THRESHOLD) {
      brand.classList.add("is-tucked");
    } else if (y < lastScrollY - TUCK_THRESHOLD) {
      brand.classList.remove("is-tucked");
    } else {
      return; // not moved far enough yet: keep measuring from the same point
    }
    lastScrollY = y;
  }

  function updateNav() {
    // Colours
    if (brand) brand.dataset.on = themeUnder(brand);
    updateBrandTuck();

    // Active section (a tapped link wins until we arrive)
    let id = currentSectionId();
    if (pendingId) {
      if (id === pendingId) clearPending();
      else id = pendingId;
    }

    links.forEach((a) => {
      const isActive = !!id && a.hash === `#${id}`;
      a.classList.toggle("is-active", isActive);
      if (isActive) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });

    if (desktop.matches) return;

    // Mobile bar state
    if (id) setLabel(linkFor(id).textContent.trim());
    if (expandedAt !== null && Math.abs(window.scrollY - expandedAt) > COLLAPSE_AFTER_PX) {
      expandedAt = null;
    }
    setMode(id && expandedAt === null ? "label" : "links");
  }

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(() => {
      ticking = false;
      updateNav();
    });
  }

  // Menu button: back to the full set of links
  navToggle.addEventListener("click", (e) => {
    expandedAt = window.scrollY;
    setMode("links");
    if (e.detail === 0) links[0].focus({ preventScroll: true }); // keyboard users
  });

  // Tapping a link: show its label straight away rather than every section on the way
  links.forEach((a) =>
    a.addEventListener("click", () => {
      expandedAt = null;
      pendingId = a.hash.slice(1);
      window.clearTimeout(pendingTimer);
      pendingTimer = window.setTimeout(clearPending, 1500);
      onScroll();
    })
  );

  brand?.addEventListener("click", () => {
    clearPending();
    expandedAt = null;
  });

  /* ---------------------------------------------------------
     4. Work - locked text, scrolling images
     --------------------------------------------------------- */
  const work = document.querySelector(".work");

  if (work) {
    const SWITCH_AT = 0.5;    // the next case takes over when its image passes half way up the window
    const FADE_FROM = 0.56;   // the text and the first image fade in together as that image
    const FADE_TO = 0.34;     // rises between these two points

    const grid = work.querySelector(".work__grid");
    const locked = window.matchMedia("(min-width: 62em) and (min-height: 37.5em)");   // keep in step with the CSS
    const cases = [...work.querySelectorAll(".case")].map((el) => ({
      el,
      head: el.querySelector(".case__head"),
      media: el.querySelector(".case__media"),
      foot: el.querySelector(".case__foot"),
    }));

    // The tapes never stop. As a case arrives, and only while its tape can't be seen,
    // wind it to two seconds before the first result reaches the left edge
    const setLive = (c, on) => {
      if (on && !c.el.classList.contains("is-live")) {
        const tape = c.foot.querySelector(".tape");
        const run = tape?.querySelector(".tape__track")?.getAnimations?.()[0];
        const seen = run && [c.foot, tape, tape.firstElementChild]
          .reduce((o, el) => o * getComputedStyle(el).opacity, 1);
        if (run && seen < 0.05 && !tape.classList.contains("is-paused")) {
          run.currentTime = Math.max(0, run.effect.getComputedTiming().duration - 2000);
        }
      }
      c.el.classList.toggle("is-live", on);
    };

    const updateWork = () => {
      const vh = window.innerHeight;

      if (locked.matches) {
        const tops = cases.map((c) => c.media.getBoundingClientRect().top / vh);
        const panel = Math.min(1, Math.max(0, (FADE_FROM - tops[0]) / (FADE_FROM - FADE_TO)));
        grid.style.setProperty("--panel", panel.toFixed(3));
        grid.style.setProperty("--brand", Math.min(1, Math.max(0, (0.42 - tops[0]) / 0.1)).toFixed(3));

        let active = 0;
        tops.forEach((t, i) => { if (t <= SWITCH_AT) active = i; });
        const onScreen = panel > 0 && work.getBoundingClientRect().bottom > 0;
        cases.forEach((c, i) => {
          setLive(c, i === active && onScreen);
          c.el.classList.toggle("is-active", i === active);
          c.el.classList.toggle("is-prev", i < active);
          c.head.classList.toggle("is-on", i === active);
          c.foot.classList.toggle("is-on", i === active);
        });
      } else {
        // Stacked or side by side: each part rises in once, as it scrolls into view
        cases.forEach((c) => {
          [c.head, c.media, c.foot].forEach((part) => {
            if (part.getBoundingClientRect().top < vh * 0.86) part.classList.add("is-on");
          });
          const r = c.foot.getBoundingClientRect();
          setLive(c, r.top < vh && r.bottom > 0);
        });
      }
    };

    let workTicking = false;
    const queueWork = () => {
      if (workTicking) return;
      workTicking = true;
      window.requestAnimationFrame(() => {
        workTicking = false;
        updateWork();
      });
    };

    work.classList.add("is-enhanced");
    updateWork();
    window.addEventListener("scroll", queueWork, { passive: true });
    window.addEventListener("resize", queueWork);
    window.addEventListener("load", queueWork, { once: true });
    locked.addEventListener("change", () => {
      cases.forEach((c) => {
        c.el.classList.remove("is-active", "is-prev", "is-live");
        [c.head, c.media, c.foot].forEach((part) => part.classList.remove("is-on"));
      });
      updateWork();
    });

    // Phones: "More about this project" opens the description in place
    work.querySelectorAll(".case__toggle").forEach((button) => {
      const more = document.getElementById(button.getAttribute("aria-controls"));
      button.addEventListener("click", () => {
        const open = button.getAttribute("aria-expanded") !== "true";
        button.setAttribute("aria-expanded", String(open));
        button.textContent = open ? "Less about this project" : "More about this project";
        more.classList.toggle("is-open", open);
      });
    });
  }

  /* ---------------------------------------------------------
     Results ticker tape - built from each case's results list.
     Hover holds it; a tap or click pauses it until tapped again
     --------------------------------------------------------- */
  const TAPE_SPEED = 38; // pixels per second

  document.querySelectorAll("[data-tape]").forEach((tape) => {
    const results = [...tape.parentElement.querySelectorAll(".case__results li")].map((li) => li.textContent);
    if (!results.length) { tape.remove(); return; }

    tape.innerHTML = `
      <div class="tape__window" aria-hidden="true"><div class="tape__track"></div></div>
      <button class="tape__btn" type="button" aria-label="Pause results">
        <svg class="tape__pause" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.5" height="9" rx="0.5"/><rect x="7.5" y="1.5" width="2.5" height="9" rx="0.5"/></svg>
        <svg class="tape__play" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.500v9l7.500-4.500z"/></svg>
      </button>`;
    const tapeTrack = tape.querySelector(".tape__track");
    const button = tape.querySelector(".tape__btn");

    const addGroup = () => {
      const group = document.createElement("div");
      group.className = "tape__group";
      results.forEach((text) => {
        const item = document.createElement("span");
        item.textContent = text;
        group.appendChild(item);
      });
      tapeTrack.appendChild(group);
      return group;
    };
    const first = addGroup();

    // Enough copies to fill the bar however short the results are
    const fill = () => {
      const width = first.offsetWidth;
      if (!width) return;
      const copies = Math.ceil(tape.clientWidth / width) + 1;
      while (tapeTrack.children.length < copies) addGroup();
      tape.style.setProperty("--tape-shift", `${width}px`);
      tape.style.setProperty("--tape-time", `${width / TAPE_SPEED}s`);
    };
    fill();
    document.fonts?.ready.then(fill);
    window.addEventListener("resize", fill);

    const glide = glider(tape, tapeTrack);
    tape.addEventListener("click", () => {
      if (reduceMotion.matches) return;
      const paused = tape.classList.toggle("is-paused");
      glide.hold(paused);
      button.setAttribute("aria-label", paused ? "Play results" : "Pause results");
    });
  });

  /* ---------------------------------------------------------
     Testimonials - one at a time below desktop width. Native sideways
     scrolling does the swiping; these are the buttons and the count
     --------------------------------------------------------- */
  const voices = document.querySelector(".voices");

  if (voices) {
    const scroller = voices.querySelector(".voices__grid");
    const quotes = [...voices.querySelectorAll(".voice")];
    const pad = (n) => String(n).padStart(2, "0");
    let at = 0;

    const controls = document.createElement("div");
    controls.className = "voices__nav";
    controls.innerHTML = `
      <button class="voices__btn" type="button" aria-label="Previous testimonial"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3M7 4L3 8l4 4"/></svg></button>
      <button class="voices__btn" type="button" aria-label="Next testimonial"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg></button>
      <p class="voices__count" aria-hidden="true"></p>
      <p class="visually-hidden" aria-live="polite"></p>`;
    voices.appendChild(controls);
    const [prevBtn, nextBtn] = controls.querySelectorAll("button");
    const [count, status] = controls.querySelectorAll("p");

    const paint = () => {
      count.textContent = `${pad(at + 1)} / ${pad(quotes.length)}`;
      prevBtn.setAttribute("aria-disabled", String(at === 0));
      nextBtn.setAttribute("aria-disabled", String(at === quotes.length - 1));
    };
    const step = (by) => {
      const to = Math.min(quotes.length - 1, Math.max(0, at + by));
      if (to === at) return;
      scroller.scrollTo({ left: to * scroller.clientWidth, behavior: reduceMotion.matches ? "auto" : "smooth" });
      status.textContent = `Testimonial ${to + 1} of ${quotes.length}, ${quotes[to].querySelector(".voice__name").textContent}`;
    };
    prevBtn.addEventListener("click", () => step(-1));
    nextBtn.addEventListener("click", () => step(1));
    scroller.addEventListener("scroll", () => {
      const now = Math.round(scroller.scrollLeft / scroller.clientWidth);
      if (now !== at) { at = now; paint(); }
    }, { passive: true });

    const setUp = () => {
      const on = !desktop.matches;
      voices.classList.toggle("is-carousel", on);
      const set = (el, attrs) => Object.entries(attrs).forEach(([k, v]) =>
        on ? el.setAttribute(k, v) : el.removeAttribute(k));
      set(scroller, { role: "region", "aria-roledescription": "carousel", "aria-label": "Testimonials", tabindex: "0" });
      quotes.forEach((q, i) => set(q, { role: "group", "aria-roledescription": "slide", "aria-label": `${i + 1} of ${quotes.length}` }));
      if (on) scroller.scrollLeft = at * scroller.clientWidth;
      paint();
    };
    setUp();
    desktop.addEventListener("change", setUp);
    window.addEventListener("resize", () => {
      if (!desktop.matches) scroller.scrollLeft = at * scroller.clientWidth;   // stay on the same quote when rotated
    });
  }

  /* ---------------------------------------------------------
     Reveals - anything with data-reveal animates in once, as it scrolls into view.
     Without this script, or with reduced motion, everything simply shows
     --------------------------------------------------------- */
  // Break plain-text elements into the lines they're sitting on, animate
  // those, then put the original text back so it can reflow and be selected
  function riseLines(el) {
    const blocks = el.children.length ? [...el.children] : [el];
    let n = 0;
    const originals = blocks.map((block) => {
      const node = block.firstChild;
      const text = node.textContent;
      const lines = [];
      const range = document.createRange();
      let lastTop = null;
      for (const word of text.matchAll(/\S+/g)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const top = range.getBoundingClientRect().top;
        if (lastTop === null || Math.abs(top - lastTop) > 4) {
          lines.push([]);
          lastTop = top;
        }
        lines[lines.length - 1].push(word[0]);
      }
      return { block, text, lines };
    });
    originals.forEach(({ block, lines }) => {
      block.replaceChildren(...lines.flatMap((words) => {
        const line = document.createElement("span");
        line.className = "ln";
        const inner = document.createElement("span");
        inner.textContent = words.join(" ");
        inner.style.setProperty("--l", n++);
        line.appendChild(inner);
        return [line, document.createTextNode(" ")];
      }));
    });
    window.setTimeout(() => {
      originals.forEach(({ block, text }) => { block.textContent = text; });
    }, 1600 + n * 80);
  }

  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    const parts = [...document.querySelectorAll("[data-reveal]")];
    docEl.classList.add("reveals");
    document.querySelectorAll('[data-reveal="fade"]').forEach((list) =>
      [...list.children].forEach((item, i) => item.style.setProperty("--i", i))
    );
    const play = (el) => {
      if (el.classList.contains("is-in")) return;
      reveal.unobserve(el);
      if (el.dataset.reveal === "lines") riseLines(el);
      el.classList.add("is-in");
      // Once the testimonial carousel is in view, have the other slides ready to swipe to
      if (el.closest(".voices.is-carousel .voice")) {
        parts.filter((p) => p.closest(".voice") && !el.closest(".voice").contains(p) && !p.classList.contains("is-in"))
          .forEach((p) => { reveal.unobserve(p); p.classList.add("is-in"); });
      }
    };
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) play(entry.target); });
    }, { rootMargin: "0px 0px -18% 0px" });
    // At the very end of the page nothing can scroll any higher, so finish off whatever's left
    const footer = document.querySelector(".site-footer");
    const end = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      document.querySelectorAll(".contact [data-reveal]").forEach(play);
      end.disconnect();
    }, { threshold: 0.9 });

    // Wait for the fonts, so lines break where they'll finally sit
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      parts.forEach((el) => reveal.observe(el));
      if (footer) end.observe(footer);
    });
  }

  /* ---------------------------------------------------------
     Media carousels - drag, tap or use the pips
     --------------------------------------------------------- */
  function initCarousel(root) {
    const viewport = root.querySelector(".carousel__viewport");
    const track = root.querySelector(".carousel__track");
    const pipsWrap = root.querySelector(".carousel__pips");
    const items = [...track.querySelectorAll(".carousel__slide")];
    const count = items.length;
    const label = root.dataset.label || "Project";
    let index = 0;
    let inView = false;

    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute("aria-label", `${label} project media`);

    items.forEach((item, i) => {
      item.setAttribute("role", "group");
      item.setAttribute("aria-roledescription", "slide");
      item.setAttribute("aria-label", `${i + 1} of ${count}`);
    });

    // One pip per slide, built automatically
    const pips = items.map((_, i) => {
      const pip = document.createElement("button");
      pip.type = "button";
      pip.className = "carousel__pip";
      pip.setAttribute("aria-label", `Show ${i + 1} of ${count}`);
      pip.addEventListener("click", () => goTo(i));
      pipsWrap.appendChild(pip);
      return pip;
    });

    if (count < 2) {
      pipsWrap.hidden = true;
      root.classList.add("is-single");
    } else {
      viewport.tabIndex = 0;
      viewport.setAttribute("aria-label", `${label} media. Use the arrow keys to browse.`);
    }

    // Only the visible slide's video plays, and only while on screen
    function syncVideos() {
      items.forEach((item, i) => {
        const video = item.querySelector("video");
        if (!video) return;
        video.muted = true; // Safari only autoplays when this is set in code as well
        if (i === index && inView && !reduceMotion.matches) {
          video.play().catch(() => {
            // Refused (an iPhone in Low Power Mode, say): try again when the page is next tapped
            if (video.paused) window.addEventListener("pointerup", syncVideos, { once: true });
          });
        } else video.pause();
      });
    }

    // Slides after the first carry data-src / data-poster until they're needed
    function hydrate(n) {
      const media = items[(n + count) % count]?.querySelector("img, video");
      if (!media) return;
      if (media.dataset.poster) {
        media.poster = media.dataset.poster;
        media.removeAttribute("data-poster");
      }
      if (media.dataset.srcset) {
        media.srcset = media.dataset.srcset;
        media.removeAttribute("data-srcset");
      }
      if (media.dataset.src) {
        media.src = media.dataset.src;
        media.removeAttribute("data-src");
      }
    }

    function goTo(i, animate = true) {
      index = (i + count) % count;
      hydrate(index);
      if (animate) hydrate(index + 1); // get the next one ready
      track.style.transition = animate ? "" : "none";
      track.style.transform = `translateX(${-index * 100}%)`;
      pips.forEach((pip, n) => pip.setAttribute("aria-current", n === index ? "true" : "false"));
      items.forEach((item, n) => item.setAttribute("aria-hidden", n === index ? "false" : "true"));
      syncVideos();
    }

    // Pointer handling: drag sideways to move through the slides
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let dx = 0;
    let axis = null;

    viewport.addEventListener("pointerdown", (e) => {
      if (count < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startTime = performance.now();
      dx = 0;
      axis = null;
    });

    viewport.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointerId) return;
      const mx = e.clientX - startX;
      const my = e.clientY - startY;

      if (!axis) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        axis = Math.abs(mx) > Math.abs(my) ? "x" : "y";
        if (axis === "x") {
          viewport.setPointerCapture(pointerId);
          viewport.classList.add("is-dragging");
          track.style.transition = "none";
        }
      }
      if (axis !== "x") return;

      dx = mx;
      const pastEdge = (index === 0 && dx > 0) || (index === count - 1 && dx < 0);
      const offset = pastEdge ? dx * 0.35 : dx; // resist at the ends
      track.style.transform = `translateX(calc(${-index * 100}% + ${offset}px))`;
    });

    function release(e, cancelled) {
      if (e.pointerId !== pointerId) return;
      pointerId = null;
      viewport.classList.remove("is-dragging");

      if (axis === "x") {
        const elapsed = performance.now() - startTime;
        const flick = Math.abs(dx) > 30 && Math.abs(dx) / elapsed > 0.5;
        const far = Math.abs(dx) > viewport.clientWidth * 0.2;
        if (!cancelled && (flick || far)) {
          const next = index + (dx < 0 ? 1 : -1);
          goTo(Math.min(count - 1, Math.max(0, next)));
        } else {
          goTo(index);
        }
      }
      dragged = axis === "x";
      axis = null;
    }

    // A tap or click (not the end of a drag) moves on to the next slide
    let dragged = false;
    viewport.addEventListener("click", () => {
      if (dragged) { dragged = false; return; }
      if (count > 1) goTo(index + 1);
    });

    viewport.addEventListener("pointerup", (e) => release(e, false));
    viewport.addEventListener("pointercancel", (e) => release(e, true));

    viewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        syncVideos();
      }, { threshold: 0.4 }).observe(viewport);
    }

    // "Drag" cursor that follows the mouse over the media
    if (count > 1 && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const cursor = document.createElement("span");
      cursor.className = "carousel__cursor";
      cursor.setAttribute("aria-hidden", "true");
      cursor.textContent = "Drag";
      viewport.appendChild(cursor);
      root.classList.add("has-cursor");

      const place = (e) => {
        const r = viewport.getBoundingClientRect();
        cursor.style.translate = `${e.clientX - r.left}px ${e.clientY - r.top}px`;
      };
      viewport.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        place(e);
        viewport.classList.add("show-cursor");
      });
      viewport.addEventListener("pointermove", (e) => {
        if (e.pointerType === "mouse") place(e);
      });
      viewport.addEventListener("pointerleave", () => viewport.classList.remove("show-cursor"));
    }

    // As the carousel approaches, fetch the second slide so the first move is instant
    if ("IntersectionObserver" in window) {
      const near = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        hydrate(1);
        near.disconnect();
      }, { rootMargin: "300px 0px" });
      near.observe(viewport);
    } else {
      items.forEach((_, n) => hydrate(n));
    }
    viewport.addEventListener("pointerdown", () => { hydrate(index + 1); hydrate(index - 1); }, { passive: true });

    goTo(0, false);
  }

  document.querySelectorAll("[data-carousel]").forEach(initCarousel);

  /* ---------------------------------------------------------
     5. Portrait reveal - hover (mouse) or press and hold (touch)
     --------------------------------------------------------- */
  document.querySelectorAll("[data-portrait]").forEach((wrap) => {
    const card = wrap.querySelector(".portrait__reveal");
    if (!card) return;

    // Headshot frames, shown in a random order while the card is up
    const FRAME_MS = 500; // how long each headshot shows
    const frameImg = card.querySelector("img");
    const frames = (card.dataset.frames || "")
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
    const ready = [];        // frames that have finished downloading
    const requested = new Set();
    let current = null;
    let frameTimer = null;

    function load(list) {
      list.forEach((src) => {
        if (requested.has(src)) return;
        requested.add(src);
        const img = new Image();
        img.onload = () => ready.push(src);
        img.src = src;
      });
    }

    // Only cycle through frames that are ready, so it never flashes blank
    function randomFrame() {
      const pool = ready.length ? ready : frames.slice(0, 1);
      if (!pool.length) return;
      let next = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && next === current) next = pool[(pool.indexOf(next) + 1) % pool.length];
      current = next;
      frameImg.src = next;
    }

    function startFrames() {
      randomFrame(); // a new face every time it appears
      window.clearInterval(frameTimer);
      if (frames.length > 1 && !reduceMotion.matches) {
        frameTimer = window.setInterval(randomFrame, FRAME_MS);
      }
    }
    function stopFrames() {
      window.clearInterval(frameTimer);
      frameTimer = null;
    }

    // A handful of frames load as the section approaches, so the first hover is
    // instant; the full set only downloads once someone actually interacts
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        load(frames.slice(0, 4));
        io.disconnect();
      }, { rootMargin: "600px 0px" });
      io.observe(wrap);
    } else {
      load(frames.slice(0, 4));
    }
    ["pointerenter", "pointerdown", "focusin"].forEach((type) =>
      wrap.addEventListener(type, () => load(frames), { once: true, passive: true })
    );

    let x = 0, y = 0;      // current card position
    let tx = 0, ty = 0;    // target position
    let raf = null;
    let hideTimer;
    let pressStart = 0;

    const apply = () => { card.style.translate = `${x}px ${y}px`; };

    function centre() {
      tx = (wrap.clientWidth - card.offsetWidth) / 2;
      ty = (wrap.clientHeight - card.offsetHeight) / 2;
    }

    // Ease the card towards the cursor
    function loop() {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      apply();
      raf = Math.abs(tx - x) > 0.1 || Math.abs(ty - y) > 0.1 ? requestAnimationFrame(loop) : null;
    }

    function aim(e, jump) {
      if (reduceMotion.matches) {
        centre();
      } else {
        const r = wrap.getBoundingClientRect();
        tx = e.clientX - r.left - card.offsetWidth / 2;
        ty = e.clientY - r.top - card.offsetHeight / 2;
      }
      if (jump) {
        x = tx; y = ty; apply();
      } else if (!raf) {
        raf = requestAnimationFrame(loop);
      }
    }

    function show() {
      window.clearTimeout(hideTimer);
      if (!wrap.classList.contains("is-revealed")) startFrames();
      wrap.classList.add("is-revealed");
    }
    function hide(delay = 0) {
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        wrap.classList.remove("is-revealed");
        stopFrames(); // the last face stays put while the card fades out
      }, delay);
    }

    // Mouse: follow the cursor while hovering
    wrap.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      aim(e, true);
      show();
    });
    wrap.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") aim(e);
    });
    wrap.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") hide();
    });

    // Touch and pen: show while pressed, centred over the photo
    wrap.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      centre();
      x = tx; y = ty; apply();
      pressStart = performance.now();
      show();
    });
    wrap.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return;
      const held = performance.now() - pressStart;
      hide(held < 400 ? 1200 : 0); // a quick tap still gets a proper look
    });
    wrap.addEventListener("pointercancel", () => hide()); // started scrolling
    wrap.addEventListener("contextmenu", (e) => e.preventDefault()); // no long-press menu
  });

  /* ---------------------------------------------------------
     Goals: hand-drawn marker loops around each key phrase
     --------------------------------------------------------- */
  const goals = document.querySelector(".goals");
  const marks = goals ? [...goals.querySelectorAll(".goal__mark")] : [];
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Small repeatable wobble, so every loop is a little different but stable
  const wobble = (seed, i) => {
    const x = Math.sin(seed * 97.13 + i * 13.7) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1; // -1 to 1
  };

  // A loose loop that starts top right, goes round anticlockwise and
  // overshoots past where it began, like a quick circle with a marker
  function loopPath(W, H, seed) {
    const j = (i, amt) => wobble(seed, i) * amt;
    const p = (x, y, i) => `${(W * x + j(i, W * 0.015)).toFixed(1)} ${(H * y + j(i + 50, H * 0.04)).toFixed(1)}`;
    return [
      `M ${p(0.8, 0.12, 1)}`,
      `C ${p(0.55, 0.0, 2)}, ${p(0.12, 0.03, 3)}, ${p(0.035, 0.46, 4)}`,
      `C ${p(0.0, 0.8, 5)}, ${p(0.26, 0.99, 6)}, ${p(0.53, 0.96, 7)}`,
      `C ${p(0.83, 0.93, 8)}, ${p(1.0, 0.7, 9)}, ${p(0.97, 0.38, 10)}`,
      `C ${p(0.95, 0.12, 11)}, ${p(0.74, 0.03, 12)}, ${p(0.5, 0.06, 13)}`,
    ].join(" ");
  }

  function drawLoops() {
    marks.forEach((mark, n) => {
      mark.querySelector(".goal__loop")?.remove();
      const w = mark.offsetWidth;
      const h = mark.offsetHeight;
      if (!w || !h) return;

      const padX = Math.max(8, h * 0.32);
      const padY = h * 0.34;
      const W = w + padX * 2;
      const H = h + padY * 2;

      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "goal__loop");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("width", W);
      svg.setAttribute("height", H);
      svg.style.left = `${-padX}px`;
      svg.style.top = `${-padY}px`;
      svg.style.rotate = `${(wobble(n + 1, 99) * 1.6).toFixed(2)}deg`;

      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", loopPath(W, H, n + 1));
      svg.appendChild(path);
      mark.appendChild(svg);

      const len = Math.ceil(path.getTotalLength());
      path.style.strokeDasharray = `${len} ${len}`;
      path.style.setProperty("--loop-len", len);
    });
  }

  if (marks.length) {
    drawLoops();

    if ("IntersectionObserver" in window && !reduceMotion.matches) {
      goals.classList.add("will-reveal"); // without this the loops simply show
      const goalsObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        goals.classList.add("is-inview");
        goalsObserver.disconnect();
      }, { rootMargin: "0px 0px -18% 0px" });   // in step with the other reveals
      goalsObserver.observe(goals);
    }

    // Redraw to the new size when fonts load or the width changes
    document.fonts?.ready.then(drawLoops);
    let loopWidth = window.innerWidth;
    window.addEventListener("resize", () => {
      if (window.innerWidth === loopWidth) return;
      loopWidth = window.innerWidth;
      window.clearTimeout(drawLoops.t);
      drawLoops.t = window.setTimeout(drawLoops, 150);
    });
  }

  /* ---------------------------------------------------------
     Calendly - pop-up booking, loaded only when it's needed
     --------------------------------------------------------- */
  const calendlyLinks = [...document.querySelectorAll("[data-calendly]")];
  let calendlyLoading = null;

  function loadCalendly() {
    if (window.Calendly) return Promise.resolve();
    if (calendlyLoading) return calendlyLoading;

    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://assets.calendly.com/assets/external/widget.css";
    document.head.appendChild(css);

    calendlyLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://assets.calendly.com/assets/external/widget.js";
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return calendlyLoading;
  }

  calendlyLinks.forEach((link) => {
    // Start loading as soon as someone shows interest, so the pop-up opens quickly
    ["pointerenter", "focus", "touchstart"].forEach((type) =>
      link.addEventListener(type, () => loadCalendly().catch(() => {}), { once: true, passive: true })
    );

    link.addEventListener("click", (e) => {
      e.preventDefault();
      const fallback = () => window.open(link.href, "_blank", "noopener");
      const timeout = new Promise((_, reject) => window.setTimeout(reject, 5000));

      Promise.race([loadCalendly(), timeout])
        .then(() => window.Calendly.initPopupWidget({ url: link.dataset.calendly }))
        .catch(fallback); // blocked or slow to load: open Calendly in a new tab instead
    });
  });

  /* ---------------------------------------------------------
     6. Contact - click the email to copy it
     --------------------------------------------------------- */
  const emailLink = document.querySelector("[data-copy-email]");
  const emailHint = document.querySelector(".contact__hint");

  if (emailLink && emailHint) {
    const touch = window.matchMedia("(hover: none)").matches;
    const idleText = touch ? "Tap to copy" : "Click to copy";
    let resetTimer;
    emailHint.textContent = idleText;

    emailLink.addEventListener("click", async (e) => {
      if (!navigator.clipboard?.writeText) return; // no clipboard: open the mail app instead
      e.preventDefault();
      try {
        await navigator.clipboard.writeText(emailLink.dataset.copyEmail);
      } catch {
        window.location.href = emailLink.href; // copy blocked: fall back to mail app
        return;
      }
      emailHint.textContent = "Email address copied";
      emailHint.classList.add("is-copied");
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        emailHint.classList.remove("is-copied");
        emailHint.textContent = idleText;
      }, 2500);
    });
  }

  /* ---------------------------------------------------------
     7. Wiring
     --------------------------------------------------------- */
  if ("IntersectionObserver" in window && hero) {
    new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncTicker();
    }).observe(hero);
  }

  desktop.addEventListener("change", updateNav);
  window.addEventListener("scroll", onScroll, { passive: true });

  let lastWidth = window.innerWidth;
  let resizeTimer;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (window.innerWidth !== lastWidth) {
        lastWidth = window.innerWidth;
        buildTicker();
      }
      updateNav();
    }, 150);
  });

  buildTicker();
  syncTicker();
  updateNav();
  // Positions shift slightly once fonts and images arrive, so measure again
  window.addEventListener("load", updateNav, { once: true });
})();
