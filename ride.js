import { dusk } from "./architecture/sky";
import { profile } from "./profile";

// The ride is the page at /wealth/, with its own city and renderer. Nothing of
// it is requested until the visitor walks onto the roller coaster's deck. Then
// its files download, the city is built out of sight once the visitor stands
// still (that takes a second of the browser's attention), and E lays it over
// the museum.
const $ = (id) => document.getElementById(id);
const page = "./wealth/index.html?ride=museum";
const fadeMs = 450;

export function createRide({ aboard, ashore }) {
  let frame = null,
    ready = false,
    failed = false,
    wanted = false,
    riding = false,
    percent = 0,
    awaySince = 0,
    boarding = 0,
    fetched = false,
    still = 0;
  const button = $("ride"),
    label = $("rideAction");
  const fade = matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : fadeMs;

  async function download() {
    if (fetched || profile.mobile) return;
    fetched = true;
    try {
      const { files } = await (await fetch("./wealth/bars.json")).json();
      await Promise.all(
        files.map((f) =>
          fetch("./wealth/" + f, { priority: "low" }).then((r) => r.blob()),
        ),
      );
    } catch {
      fetched = false; // The ride page asks again for anything missing
    }
  }
  function load() {
    if (frame || profile.mobile) return;
    failed = ready = false;
    percent = 0;
    frame = document.createElement("iframe");
    frame.id = "rideFrame";
    frame.title = "Wealth Inequality Roller Coaster";
    frame.tabIndex = -1;
    frame.src = page;
    // A blocked page still fires load, but never reports any progress
    const mine = frame;
    const giveUp = () => {
      if (frame === mine && !ready && !percent) fail();
    };
    frame.onload = () => setTimeout(giveUp, 1500);
    setTimeout(giveUp, 45000);
    document.body.append(frame);
  }
  function fail() {
    failed = true;
    wanted = false;
  }
  function unload() {
    frame?.remove();
    frame = null;
    ready = wanted = false;
    still = 0;
  }
  function start() {
    if (riding) return;
    // Two 3D scenes at once are too much for a phone, so it opens the page
    if (profile.mobile) {
      location.assign(page + (dusk.value > 0.5 ? "&dusk" : ""));
      return;
    }
    if (failed) unload();
    load();
    if (!ready) {
      wanted = true;
      return;
    }
    wanted = false;
    riding = true;
    document.body.dataset.riding = "boarding";
    frame.contentWindow.__scfRoom.board({
      ...aboard(),
      dusk: dusk.value > 0.5,
    });
    frame.classList.add("shown");
    frame.tabIndex = 0;
    frame.focus();
    frame.contentWindow.focus();
    boarding = setTimeout(() => (document.body.dataset.riding = "true"), fade);
  }
  function leave(detail) {
    if (!riding || document.body.dataset.riding === "leaving") return;
    clearTimeout(boarding);
    ashore();
    window.dispatchEvent(new CustomEvent("ride-over", { detail }));
    document.body.dataset.riding = "leaving";
    frame.classList.remove("shown");
    frame.tabIndex = -1;
    window.focus();
    setTimeout(() => {
      riding = false;
      delete document.body.dataset.riding;
      frame.contentWindow.__scfRoom.rest();
    }, fade);
  }
  window.addEventListener("message", ({ origin, source, data }) => {
    if (origin !== location.origin || !frame || source !== frame.contentWindow)
      return;
    if (data.type === "coaster-progress") percent = data.pct;
    else if (data.type === "coaster-ready") {
      ready = true;
      if (wanted) start();
    } else if (data.type === "coaster-error") {
      fail();
    } else if (data.type === "coaster-leave") leave(data);
  });

  return {
    start,
    get riding() {
      return riding;
    },
    // Called every frame with whether the visitor is on the deck
    update(near, moving) {
      // Opening the floor map calls off a ride that is still loading
      if (document.querySelector("dialog[open]")) wanted = false;
      if (near) {
        awaySince = 0;
        download();
        still = moving ? 0 : still || performance.now();
        if (still && performance.now() - still > 600) load();
      } else if (frame && !riding) {
        wanted = false;
        still = 0;
        awaySince ||= performance.now();
        // Free the city's memory once the visitor has clearly moved on
        if (performance.now() - awaySince > 30000) unload();
      }
      button.hidden = !near;
      const text = failed
        ? "Ride unavailable. Try again"
        : wanted
          ? `Loading the city ${percent}%`
          : "Start the ride";
      if (label.textContent !== text) label.textContent = text;
    },
  };
}
