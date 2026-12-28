import * as T from "three";
import { coaster as site, walkY } from "./architecture/walk";
import { EYE, clamp, course, formatHeight, mix, smooth, wrap } from "./coaster/course";
import { profile } from "./profile";

// The Wealth Inequality Roller Coaster. The row rises when a visitor comes
// through the gate and sinks after they leave. The full city downloads
// meanwhile, and is built once the row is up and the visitor stands still. The
// ride then lifts them off the deck, with the museum below.
const $ = (id) => document.getElementById(id);
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const RISE = 4.2, // seconds, plus easing at both ends
  FADE = 500, // ms
  AWAY = 30000; // ms before the city's memory is freed

export function createRide({ study, camera, scene, renderer, aboard, ashore }) {
  const row = study.coaster,
    { data } = row,
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const origin = { x: study.x + site.x, z: study.z + site.z };
  const { LANE, START, ...plan } = course(data);
  const button = $("ride"),
    label = $("rideAction"),
    end = $("endRide"),
    panel = $("ridePanel"),
    list = $("rideMarks"),
    veil = document.createElement("canvas");
  veil.id = "rideVeil";
  veil.hidden = true;
  $("stage").append(veil);

  let ride = null,
    view = null, // the city while it is drawn
    city = null,
    files = null,
    building = false,
    failed = false,
    wanted = false,
    percent = 0,
    still = 0,
    awaySince = 0,
    token = 0,
    speed = 0,
    inside = false,
    onDeck = false,
    swap = null,
    fading = null;

  // ---- The city ----------------------------------------------------------
  // Only fetches. Reading the files takes real work, and doing it now would
  // make the rise stutter.
  function download() {
    if (files) return files;
    failed = false;
    percent = 0;
    let done = 0;
    const mine = token,
      names = data.files;
    files = Promise.all([
      import("./coaster/view"),
      ...names.map(async (name) => {
        const response = await fetch("./wealth/" + name);
        if (!response.ok) throw Error(`${response.status} ${name}`);
        await response.blob();
        if (mine === token) percent = Math.round((++done / names.length) * 95);
      }),
    ]).then(([module]) => module);
    files.catch(() => {
      if (mine === token) files = null; // Asked for again when it is needed
    });
    return files;
  }
  async function build() {
    if (city || building) return;
    building = true;
    const mine = token;
    try {
      const module = await download(),
        parts = await module.loadCity(renderer, data.files);
      if (mine !== token) return;
      const made = await module.cityView(
        renderer,
        scene.environment,
        parts,
        camera,
        nextFrame,
      );
      if (mine !== token) made.dispose();
      else city = made;
    } catch (error) {
      if (mine === token) {
        console.error(error);
        failed = true;
        wanted = false;
        files = null;
      }
    } finally {
      building = false;
    }
  }
  function unload() {
    token++;
    city?.dispose();
    city = files = null;
    wanted = failed = false;
    percent = still = 0;
  }

  // ---- The row's rise ----------------------------------------------------
  // Speed changes are limited, so turning round in the doorway reverses it
  // smoothly from wherever it is.
  function raise(dt) {
    const target = inside || ride ? 1 : 0;
    let k = row.rise;
    if (k === target) {
      speed = 0;
      return;
    }
    if (reduced.matches) {
      row.change({ rise: target });
      return;
    }
    const top = 1 / RISE,
      pull = top / 0.7,
      left = target - k;
    const want = Math.sign(left) * Math.min(top, Math.sqrt(2 * pull * Math.abs(left)));
    speed += clamp(want - speed, -pull * 1.6 * dt, pull * 1.6 * dt);
    k += speed * dt;
    if (Math.abs(target - k) < 0.0004 || (target ? k >= 1 : k <= 0)) k = target;
    row.change({ rise: k });
  }

  // ---- Scene changes -----------------------------------------------------
  // Holds a picture of the last frame over the new one and lets it dissolve
  function dissolve(change) {
    swap = change;
  }
  function rendered() {
    if (!swap) return;
    const source = renderer.domElement;
    veil.width = source.width;
    veil.height = source.height;
    veil.getContext("2d").drawImage(source, 0, 0);
    veil.hidden = false;
    fading?.cancel();
    fading = veil.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE,
      easing: "ease-in-out",
    });
    fading.onfinish = () => (veil.hidden = true);
    const change = swap;
    swap = null;
    change();
  }
  function showCity(on) {
    view = on ? city : null;
    for (const o of study.scenery) o.visible = !on;
    if (!on) {
      scene.fog.density = 0.008;
      camera.near = 0.055;
      camera.far = 8000;
      camera.updateProjectionMatrix();
    }
  }

  // ---- The ride ----------------------------------------------------------
  function place(pose, carry = 0, settle = 0) {
    const { x, z, h } = pose,
      up = Math.max(0, h);
    row.movePlatform(x + ride.fromX * carry, up, z + ride.fromZ * carry);
    camera.position.set(
      origin.x + x + ride.fromX * settle,
      walkY + EYE + up,
      origin.z + z + ride.fromZ * settle,
    );
    if (ride.look)
      camera.rotation.set(
        pose.pitch + ride.offPitch * settle,
        pose.yaw + ride.offYaw * settle,
        0,
        "YXZ",
      );
    camera.near = clamp(0.055 + up * 0.0012, 0.055, 0.9);
    camera.far = 95000 + up * 40;
    camera.updateProjectionMatrix();
    // The museum's indoor haze would hide it from above
    scene.fog.density = 0.008 * (1 - smooth(1, 45, up));
  }
  // Wherever the visitor stood and looked eases into the next pose
  function easeFrom(pose) {
    Object.assign(ride, {
      t: 0,
      fromX: camera.position.x - origin.x - pose.x,
      fromZ: camera.position.z - origin.z - pose.z,
      offYaw: ride.look ? wrap(camera.rotation.y - pose.yaw) : 0,
      offPitch: ride.look ? camera.rotation.x - pose.pitch : 0,
    });
  }
  // At the top 10%, 1% and 0.1% the name and height are set bold
  function show(h, dollars, where, note = "", big = false) {
    panel.classList.toggle("big", big);
    $("rideNote").textContent = note;
    $("rideDollars").textContent = dollars;
    $("rideHeight").textContent = formatHeight(h);
    $("ridePlace").textContent = where;
  }
  function addMarks(at) {
    while (ride.marks.length && ride.marks[0].k <= at + 0.05) {
      const li = document.createElement("li");
      const { cells, own } = ride.marks.shift();
      li.classList.toggle("own", own);
      for (const text of cells) {
        const cell = document.createElement("span");
        cell.textContent = text;
        li.append(cell);
      }
      list.append(li);
    }
  }
  function moving(pose, part) {
    show(...plan.reading(pose, part));
    row.change({ lit: part < 2 ? Math.min(99, Math.round(pose.p)) : 0 });
    addMarks(part === 0 ? pose.p : pose.h);
  }
  function depart(leg) {
    // Split the top 1% while it is out of view at the median
    if (leg > 0) row.change({ split: true });
    Object.assign(ride, { phase: "move", leg, marks: [...plan.marks[leg]] });
    list.textContent = "";
    panel.hidden = false;
    easeFrom(plan.legPose(leg, 0));
    if (reduced.matches) dissolve(() => arrive());
  }
  function arrive() {
    if (!ride) return;
    const at = ride.leg + 1;
    place(plan.legPose(ride.leg, 1));
    ride.look = false; // The view is the visitor's from here on
    addMarks(Infinity);
    easeFrom(plan.stopPose(at));
    Object.assign(ride, { phase: "hold", at });
    const stop = plan.stops[at];
    show(stop.h, stop.money, stop.place, stop.note, stop.big);
    row.change({ lit: [0, 50, 90][at] ?? 0 });
  }
  function goHome() {
    if (reduced.matches) return leave();
    Object.assign(ride, { phase: "return", marks: [] });
    list.textContent = "";
    easeFrom(plan.returnPose(0));
  }
  function start() {
    if (ride) return next();
    if (!onDeck || row.rise < 1) return;
    wanted = !city;
    if (wanted) {
      build();
      return;
    }
    aboard();
    document.body.dataset.riding = "true";
    ride = { phase: "board", t: 0, marks: [], look: true, fromX: 0, fromZ: 0 };
    city.update(camera, 0, 1);
    dissolve(() => {
      showCity(true);
      if (ride?.phase !== "board") return;
      // From anywhere on the deck, walk to the platform first
      ride.t = 0;
    });
  }
  // Once the city has faded in
  function setOff() {
    const x = camera.position.x - origin.x,
      z = camera.position.z - origin.z,
      far = Math.hypot(x - LANE, z - START);
    if (far < 3 || reduced.matches) depart(0);
    else
      Object.assign(ride, {
        phase: "walk",
        t: 0,
        at: [x, z],
        dur: clamp(far / 28, 0.9, 3.4),
      });
  }
  // E, the button or a tap: on to the next stop, or skip ahead to it
  function next() {
    if (swap) return;
    if (ride.phase === "walk") {
      place(plan.stopPose(0));
      depart(0);
    } else if (ride.phase === "move") arrive();
    else if (ride.phase === "return") leave(true);
    else if (ride.phase === "hold") ride.at === plan.last ? goHome() : depart(ride.at);
  }
  // Back on the deck. After the full return the visitor is already there and
  // keeps their view; leaving early puts them at the platform.
  function leave(landed = false) {
    if (!ride || ride.phase === "leaving") return;
    ride.phase = "leaving";
    dissolve(() => {
      ride = null;
      row.change({ split: false, lit: 0 });
      row.movePlatform(LANE, 0, START);
      panel.hidden = true;
      delete document.body.dataset.riding;
      showCity(false);
      ashore(landed);
    });
  }
  function step(dt) {
    ride.t += dt;
    const ease = 1 - smooth(0, 0.8, ride.t);
    if (ride.phase === "board") {
      if (!swap && view && ride.t > FADE / 1000) setOff();
    } else if (ride.phase === "walk") {
      const u = Math.min(1, ride.t / ride.dur),
        e = smooth(0, 1, u),
        [x, z] = ride.at;
      camera.position.x = origin.x + mix(x, LANE, e);
      camera.position.z = origin.z + mix(z, START, e);
      if (u >= 1) depart(0);
    } else if (ride.phase === "move") {
      if (swap) return;
      const u = ride.t / plan.LEG[ride.leg];
      if (u >= 1) return arrive();
      const pose = plan.legPose(ride.leg, u);
      place(pose, ride.leg ? ease : 0, ease);
      moving(pose, plan.part(ride.leg));
    } else if (ride.phase === "return") {
      const u = ride.t / plan.RETURN;
      if (u >= 1) {
        place(plan.returnPose(1));
        return leave(true);
      }
      const pose = plan.returnPose(u);
      if (pose.part < 2) row.change({ split: false });
      place(pose, ease, ease);
      moving(pose, pose.part);
    } else if (ride.phase === "hold") {
      place(plan.stopPose(ride.at), ease, ease);
    }
  }
  function caption() {
    if (!ride)
      return failed
        ? "Ride unavailable. Try again"
        : wanted
          ? `Loading the city ${percent}%`
          : "Start the ride";
    if (ride.phase === "hold")
      return ride.at === plan.last ? "Back to the museum" : `Next stop: ${plan.names[ride.at + 1]}`;
    if (ride.phase === "move") return `Skip to ${plan.names[ride.leg + 1]}`;
    if (ride.phase === "return" || ride.phase === "leaving") return "Skip to the museum";
    return "Skip to the platform";
  }

  return {
    start,
    leave,
    rendered,
    get riding() {
      return !!ride;
    },
    get view() {
      return view;
    },
    // The visitor turned their head: keep their view until the next stop
    takeLook() {
      if (ride) ride.look = false;
    },
    // Every frame. deck: standing on it. u, v: study-local position.
    update(dt, { deck, u, v, busy }) {
      if (ride) {
        step(dt);
      } else {
        // The gate opens at the deck's edge and lets go three metres before it
        inside = deck || (inside && v < site.gate + 3 && u > 36);
        onDeck = deck;
        // Stepping off the deck, the map or DOOM mode calls off a waiting ride
        if (!deck || document.querySelector("dialog[open]")) wanted = false;
        if (inside) {
          awaySince = 0;
          if (!profile.mobile && !failed && !city) download();
          still = busy ? 0 : still || performance.now();
          if (row.rise === 1 && !failed && still && performance.now() - still > 500)
            if (!profile.mobile || wanted) build();
          if (wanted && city && deck) start();
        } else {
          wanted = false;
          still = 0;
          awaySince ||= performance.now();
          if (performance.now() - awaySince > AWAY && (city || files)) unload();
        }
        raise(dt);
      }
      // No boarding until the row is all the way up
      const hide = !ride && !(deck && row.rise === 1);
      if (button.hidden !== hide) button.hidden = hide;
      if (end.hidden === !!ride) end.hidden = !ride;
      const text = caption();
      if (label.textContent !== text) label.textContent = text;
    },
  };
}
