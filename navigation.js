import { destinationList, floorplan, planZ } from "./floorplan";
import { approach, original } from "./detail";
import { coaster, onCoaster, onWalk, walkY } from "./architecture/walk";
import { createRide } from "./ride";
import * as T from "three";
import { geography } from "./path";
import { exportChart } from "./charts";
const $ = (id) => document.getElementById(id),
  pi = Math.PI;

export function navigate(layout, camera, renderer, scene, initial) {
  const { rooms } = layout,
    canvas = renderer.domElement,
    geo = geography(layout),
    keys = new Set();
  let zombies = null,
    loadingZombies = null,
    portalTriggered = false;
  camera.rotation.order = "YXZ";
  let aim = null,
    route = [],
    selected = null,
    here,
    drag,
    reading,
    timer,
    speed = 5;
  const pos = camera.position,
    shift = new T.Vector3(),
    current = () => [
      pos.x + shift.x * offset,
      pos.z + shift.z * offset,
      pos.y + offset * 0.5 - 1.72,
    ];
  const study = rooms.find((r) => r.id === "study");
  let seat = null,
    offset = 0;
  function outside() {
    return (
      here === study && (pos.z >= study.z + study.d || pos.x >= study.x + 8)
    );
  }
  // The whole deck north of the gate starts the ride with E
  function byCoaster() {
    return outside() && onCoaster(...study.local(pos.x, pos.z));
  }
  const ride = createRide({
    study,
    camera,
    scene,
    renderer,
    aboard: () => {
      closeLocationMenu();
      closeHelpPanel();
      dismissMoveHint();
      stand();
      keys.clear();
      drag = null;
    },
    ashore: (landed) => {
      keys.clear();
      const { x, y } = camera.rotation;
      board();
      if (landed) camera.rotation.set(x, y, 0, "YXZ");
    },
  });
  // Stand at the platform, facing along the bars as the ride's first view does
  function board() {
    stop();
    const [x, z] = study.world(coaster.x + coaster.lane, coaster.z + coaster.start);
    pos.set(x, walkY + 1.72, z);
    camera.rotation.set((-9 * pi) / 180, (-312 * pi) / 180, 0, "YXZ");
    here = study;
  }
  function nearbySeat() {
    if (selected || route.length) return;

    const area = here ?? layout.court;
    const [x, z] = area.local ? area.local(pos.x, pos.z) : [pos.x, pos.z];
    // Measure from the closest edge, including the ends of long benches.
    let nearest,
      limit = 1;
    for (const s of area.seats ?? []) {
      if (Math.abs(pos.y - 1.72 - s.y) > 0.15) continue;
      const distance = Math.hypot(
        Math.max(0, Math.abs(x - s.x) - s.w / 2),
        Math.max(0, Math.abs(z - s.z) - s.d / 2),
      );
      if (distance <= limit) {
        nearest = s;
        limit = distance;
      }
    }
    return nearest;
  }
  function sit(place) {
    if (!place) return;
    // Finish the rise before planning a second seat from the standing point.
    if (offset) {
      pos.addScaledVector(shift, offset);
      pos.y += offset * 0.5;
      offset = 0;
    }
    const area = [...rooms, layout.court].find((r) => r.seats?.includes(place));
    const [x, z] = area.world
      ? area.world(place.x, place.z)
      : [place.x, place.z];
    const baseYaw = place.yaw + ((area.turn ?? 0) * pi) / 2;
    const approach = area.id === "eci" ? -1 : 1;
    // Backless benches can be sat on facing either perpendicular direction;
    // prefer the side aligned with the visitor's current look direction when clear.
    const candidates = [baseYaw];
    if (place.twoSided && area.id !== "eci") {
      const lookDir = camera.getWorldDirection(new T.Vector3());
      const dot = lookDir.x * Math.sin(baseYaw) + lookDir.z * Math.cos(baseYaw);
      if (dot < -0.25) candidates.unshift(baseYaw + pi);
      else candidates.push(baseYaw + pi);
    }
    stop();
    keys.clear();
    for (const yaw of candidates) {
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw);
      if (
        go(
          [x + approach * dx, z + approach * dz, place.y],
          new T.Vector3(
            x + 10 * dx,
            place.y + (area.id === "eci" ? -1.5 : 1.38),
            z + 10 * dz,
          ),
          5,
        )
      ) {
        shift.set(dx, 0, dz).multiplyScalar(approach);
        seat = place;
        return;
      }
    }
  }
  function toggleSeat() {
    if (seat) stand();
    else sit(nearbySeat());
  }
  function stand() {
    seat = null;
    stop();
  }
  $("sit").onclick = toggleSeat;
  function arrive(r) {
    if (!r) return [[0, 7, geo.ground(0, 7)], new T.Vector3(0, 0.4, 0)];
    const [x, z, u, v] = r.view;
    return [
      [...r.world(x, z), r.hall ? geo.ground(...r.world(x, z)) : 0],
      r.group.localToWorld(new T.Vector3(u, r.view[4] ?? 2.85, v)),
    ];
  }
  const [p, t] = arrive(initial);
  pos.set(p[0], 1.72 + p[2], p[1]);
  camera.lookAt(t);
  // A link straight to the ride
  if (new URLSearchParams(location.search).get("at") === "wealth") board();
  window.addEventListener("hashchange", () => {
    if (ride.riding) return;
    const targetRoom = rooms.find((r) => r.id === location.hash.slice(1));
    if (!targetRoom) return;
    closeLocationMenu();
    closeHelpPanel();
    drag = null;
    selected = null;
    stop();
    approach(targetRoom);
    const [hp, ht] = arrive(targetRoom);
    pos.set(hp[0], 1.72 + hp[2], hp[1]);
    camera.lookAt(ht);
  });
  window.addEventListener("resize", () => {
    if (selected) camera.userData.viewFov = viewpoint(selected).fov;
  });
  function go(end, target, rate) {
    dismissMoveHint();
    const path = geo.route(current(), end);
    if (!path) return false;
    seat = null;
    route = path;
    aim = target;
    speed = rate;
    if (
      target &&
      matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !offset
    ) {
      pos.set(end[0], 1.72 + end[2], end[1]);
      here = geo.room(pos.x, pos.z);
    if (
      !portalTriggered &&
      !zombies?.active &&
      document.body.dataset.ready &&
      here?.id === "entry" &&
      pos.x <= -14.65 &&
      Math.abs(pos.z - 39.5) <= 2.1
    ) {
      portalTriggered = true;
      stop();
      window.location.assign("https://www.workingmacro.org");
    }
      camera.lookAt(target);
      route = [];
    }
    return true;
  }
  function travel(r, terrace, east, walk, garden, wealth) {
    approach(terrace || walk || wealth ? study : r);
    drag = null;
    selected = null;
    if (garden) go([0, 27, 0], new T.Vector3(0, 1.5, 44), 12);
    else if (wealth)
      go(
        [...study.world(coaster.x + coaster.lane, coaster.z + coaster.start + 2), walkY],
        new T.Vector3(study.x + coaster.x + 1, walkY + 6, study.z + coaster.z - 20),
        18,
      );
    else if (walk)
      go(
        [...study.world(44, 36), walkY],
        new T.Vector3(study.x + 55, 0.45, study.z + 40),
        12,
      );
    else if (terrace && (east || here?.id === "eci"))
      go([...study.world(28, 1), 0], new T.Vector3(42, 1.55, 35), 12);
    else if (terrace)
      go(
        [...study.world(11.0, 26.2), 0],
        new T.Vector3(study.x + 20.5, 1.8, study.z + 31.4),
        12,
      );
    else go(...arrive(r), 18);
  }
  window.addEventListener(
    "museum-ready",
    () => {
      if (initial.id === "jobs") {
        const side = new URLSearchParams(location.search).get("relief");
        const id =
          side === "people"
            ? "jobs-prime-age"
            : side === "payroll"
              ? "jobs-payroll-revisions"
              : null;
        if (id) focus(initial.charts.find((a) => a.relief && a.chartId === id));
      }
      const params = new URLSearchParams(location.search);
      if (params.has("doom") || params.has("zombies")) {
        enterZombies();
      } else if (!selected && !moveHintDismissed) {
        if (matchMedia("(hover: none)").matches) {
          $("moveHintText").textContent =
            "Tap the floor to walk, drag to look around, or tap any chart to read.";
        }
        moveHint.hidden = false;
      }
    },
    { once: true },
  );
  function nearest() {
    // The first View at a curated arrival follows editorial order. Once the
    // visitor walks away, keep spatial selection for nearby exhibits.
    if (here?.mounts && here.charts[0]?.obj) {
      const [x, z] = arrive(here)[0];
      if (Math.hypot(pos.x - x, pos.z - z) < 0.5) return here.charts[0];
    }
    const ray = camera.getWorldDirection(new T.Vector3());
    return here?.charts
      .filter((a) => a.obj)
      .map((a) => {
        const delta = a.obj.getWorldPosition(new T.Vector3()).sub(pos);
        return [a, delta.length() + 4 * (1 - ray.dot(delta.normalize()))];
      })
      .sort((a, b) => a[1] - b[1])[0]?.[0];
  }
  function viewpoint(a) {
    if (!a) return;
    const r = a.room,
      target = a.obj.getWorldPosition(new T.Vector3());
    // Fit the face at 64 degrees vertically, reserving side margins on
    // narrow displays. Stay on the same continuous patch of walkable floor.
    const halfSpan =
      0.5 * Math.max(a.obj.scale.y / 0.56, a.w / (0.8 * camera.aspect));
    const ideal = a.tilt ? 0.89 * a.w : halfSpan / Math.tan((32 * pi) / 180);
    function pose(dist) {
      const x = a.obj.position.x + Math.sin(a.yaw) * dist,
        z = a.obj.position.z + Math.cos(a.yaw) * dist;
      return [...r.world(x, z), a.tilt || a.relief ? 0 : a.obj.position.y - 1.75];
    }
    let dist = Math.min(0.76 * a.w, ideal);
    while (dist < ideal) {
      const next = Math.min(dist + 0.04, ideal),
        [x, z, h] = pose(next);
      const y = geo.ground(x, z, h);
      if (y === null || Math.abs(h - y) > 0.01) break;
      dist = next;
    }
    const rawFov = (360 / pi) * Math.atan(halfSpan / dist);
    const fov =
      camera.aspect < 1
        ? a.tilt
          ? Math.max(64, Math.min(92, rawFov))
          : Math.min(108, rawFov)
        : a.tilt
          ? 64
          : rawFov;
    return { end: pose(dist), target, dist, fov };
  }
  function focus(a) {
    if (!a) return;
    closeLocationMenu();
    closeHelpPanel();
    approach(a.room);
    const { end, target, fov } = viewpoint(a);
    if (go(end, target, 9)) {
      selected = a;
      camera.userData.viewFov = fov;
    }
  }
  if (import.meta.env.DEV && location.search.includes("audit")) {
    window.framing = () =>
      rooms.flatMap((r) =>
        r.charts.map((a) => {
          const { dist, fov, end, target } = viewpoint(a);
          const view = new T.PerspectiveCamera(fov, camera.aspect, 0.055, 160);
          view.position.set(end[0], end[2] + 1.72, end[1]);
          view.lookAt(target);
          view.updateMatrixWorld();
          const bounds = new T.Box3();
          for (const x of [-0.5, 0.5])
            for (const y of [-0.5, 0.5])
              bounds.expandByPoint(
                a.obj.localToWorld(new T.Vector3(x, y, 0)).project(view),
              );
          const size = bounds.getSize(new T.Vector3());
          return {
            id: a.id,
            dist,
            fov,
            width: size.x / 2,
            height: size.y / 2,
            bottom: (1 - bounds.min.y) / 2,
          };
        }),
      );
    window.audit = () => {
      scene.updateMatrixWorld(true);
      const errors = [];
      for (const hall of rooms)
        for (const [x, z, w, d, top, base] of hall.flights || []) {
          const low = [...hall.world(x, z + d), base],
            high = [...hall.world(x, z), top];
          if (!geo.line(low, high) || !geo.line(high, low))
            errors.push(hall.id + " stair disconnected");
          const start = hall.group.localToWorld(
            new T.Vector3(x, 1.72 + base, z + d),
          );
          const end = hall.group.localToWorld(new T.Vector3(x, 1.72 + top, z));
          const ray = new T.Raycaster(
            start,
            end.clone().sub(start).normalize(),
            0,
            start.distanceTo(end),
          );
          if (ray.intersectObjects(scene.children, true).length)
            errors.push(hall.id + " stair obstruction");
        }
      const c = layout.court;
      const entrance = rooms.find((r) => r.id === "entry");
      for (const x of [-3.2, 0, 3.2]) {
        const ray = new T.Raycaster(
          new T.Vector3(x, 1.72, 65),
          new T.Vector3(0, 0, -1),
          0,
          65 - entrance.z - entrance.d - 0.2,
        );
        if (ray.intersectObjects(scene.children, true).length)
          errors.push("entrance approach blocked " + x);
      }
      for (const r of rooms) {
        const outside = [...r.world(r.door, -1), 0],
          inside = [...r.world(r.door, 1), 0];
        if (!geo.line(outside, inside) || !geo.line(inside, outside))
          errors.push(r.id + " door");
        if (!r.hall) continue;
        const h = r.hall;
        for (const s of [-1, 1]) {
          const foot = [...r.world(s * h.stairFoot, h.center), h.floor],
            top = [...r.world(s * h.edge, h.center), h.deck];
          if (!geo.line(foot, top) || !geo.line(top, foot))
            errors.push("balcony stair " + s);
        }
        if (geo.ground(...r.world(0, h.center), h.floor) !== null)
          errors.push("Survey tablet collision");
        if (
          geo.ground(...r.world(0, 9.2)) !== 0 ||
          geo.ground(...r.world(2.3, h.center), h.floor) !== h.floor
        )
          errors.push("Former display obstruction");
      }
      if (geo.ground(2.87, 15.78) !== 0)
        errors.push("Entrance aisle obstruction");
      const spur = [-14.8, 39.5, 0],
        junction = [0, 39.5, 0];
      if (
        !geo.line(junction, spur) ||
        !geo.line(spur, junction) ||
        geo.ground(-15.5, 39.5) !== null ||
        geo.ground(-8, 37.6) !== null
      )
        errors.push("Garden Path spur");
      const path = [
        [0, 19, 0],
        [0, 39, 0],
        [7, 39, 0],
      ];
      for (let i = 1; i < path.length; i++)
        if (!geo.line(path[i - 1], path[i]) || !geo.line(path[i], path[i - 1]))
          errors.push("Garden Path obstruction");
      if (geo.ground(0, 45) !== null || geo.ground(2, 21) !== null)
        errors.push("Garden boundary");
      if (!geo.line([c.bridge, 8, -c.depth / 2], [c.bridge, -8, -c.depth / 2]))
        errors.push("bridge obstruction");
      for (const r of rooms) {
        const start = arrive(r)[0];
        if (!geo.route(current(), start)) errors.push(r.id + " inaccessible");
        let prev = start;
        for (const a of r.charts) {
          const { end } = viewpoint(a);
          const y = geo.ground(end[0], end[1], end[2]);
          if (y === null || Math.abs(y - end[2]) > 0.1)
            errors.push(a.id + " blocked " + end);
          if (!geo.route(prev, end)) errors.push(a.id + " no path");
          const origin = new T.Vector3(end[0], 1.72 + end[2], end[1]);
          // Keep the centre probe just off the face's triangle seam.
          for (const [dx, dy] of [
            [0.0001, 0],
            [-0.498, -0.498],
            [-0.498, 0.498],
            [0.498, -0.498],
            [0.498, 0.498],
          ]) {
            const point = a.obj.localToWorld(new T.Vector3(dx, dy, 0));
            const hit = new T.Raycaster(origin, point.sub(origin).normalize())
              .intersectObjects(r.group.children, true)
              .find((h) => !h.object.material.transparent);
            if (hit?.object !== a.obj)
              errors.push(a.id + " blocked at " + dx + " " + dy);
          }
          if (!geo.route(end, prev)) errors.push(a.id + " no return");
          prev = end;
        }
      }
      return {
        errors,
        triangles: renderer.info.render.triangles,
        calls: renderer.info.render.calls,
      };
    };
    window.visit = (id, x, z, y, X, Z, Y) => {
      const r = rooms.find((r) => r.id === id);
      stop();
      return go(
        [...r.world(x, z), y],
        r.group.localToWorld(new T.Vector3(X, Y, Z)),
        17,
      );
    };
    window.state = () => ({
      seated: !!seat && offset > 0.99,
      eye: pos.y,
      fov: camera.fov,
      aiming:
        !seat &&
        !!aim &&
        camera
          .getWorldDirection(new T.Vector3())
          .angleTo(aim.clone().sub(pos)) > 0.002,
      angle: camera.rotation.y,
      room: here?.id,
      moving: !!route.length,
      chart: selected?.id,
      p: current(),
    });
  }
  function cycle(n) {
    if (!selected) return focus(nearest());
    const list = selected.room.charts;
    focus(list[(list.indexOf(selected) + n + list.length) % list.length]);
  }
  function stop() {
    if (route.length) seat = null;
    selected = aim = null;
    route = [];
  }
  function reader(a) {
    if (!a) return;
    dismissMoveHint();
    closeHelpPanel();
    reading = a;
    $("picture").replaceChildren();
    $("status").textContent =
      a.imageUrl && !a.full ? "Loading full resolution…" : "";
    original(a)
      .then((image) => {
        if (reading === a) {
          $("picture").replaceChildren(image);
          $("status").textContent = "";
        }
      })
      .catch(() => {
        if (reading === a)
          $("status").textContent = "Chart unavailable. Reopen to retry.";
      });
    $("headline").textContent = a.title;
    $("notes").textContent = [a.interpretation, a.commentary]
      .filter(Boolean)
      .join(" ");
    $("collection").textContent =
      (a.collectionTitle || a.room.title) +
      (a.vintage ? " · " + a.vintage : "") +
      (a.chartId && a.unit ? " · " + a.unit : "");
    $("briefing").hidden = !a.briefing;
    $("briefing").href = a.briefing || "";
    $("picture").classList.remove("zoom");
    $("picture").scrollTo(0, 0);
    $("source").textContent =
      a.imageUrl || a.kind === "identity"
        ? a.sourceNote || ""
        : "Illustrative data. These values are synthetic and do not represent an economic release.";
    $("exports").lastElementChild.hidden = a.kind === "identity";
    $("exports").lastElementChild.disabled = !a.csvUrl && !a.csv;
    $("reader").showModal();
  }
  for (const button of $("exports").children)
    button.onclick = async () => {
      try {
        await exportChart(reading, button.textContent);
        $("status").textContent =
          button.textContent === "COPY" ? "Image copied" : "Download started";
      } catch {
        $("status").textContent =
          "Export unavailable. Check browser permissions and source files.";
      }
    };
  $("back").onclick = () => cycle(-1);
  $("next").onclick = () => cycle(1);
  function opposite() {
    if (!selected?.relief || !selected.room.hall) return;
    return selected.room.charts.find(
      (a) => a.relief && a !== selected && a.obj.position.z === selected.obj.position.z,
    );
  }
  $("across").onclick = () => focus(opposite());
  $("leave").onclick = stop;
  $("picture").onclick = () => $("picture").classList.toggle("zoom");
  $("read").onclick = () => reader(selected);
  $("libraryRead").onclick = () => reader(here.charts.find((a) => a.featured));
  $("view").onclick = () => focus(nearest());
  let resumeLookAfterMap = false;
  function restoreLookIfNeeded() {
    if (!resumeLookAfterMap) return;
    resumeLookAfterMap = false;
    if (document.querySelector("dialog[open]") || selected) return;
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock()?.catch(() => {});
    }
  }
  function currentLocationId() {
    if (here?.id === "entry" && pos.z > here.z + here.d) return "path";
    if (outside()) {
      const [u, v] = study.local(pos.x, pos.z);
      if (onCoaster(u, v)) return "wealth";
      if (onWalk(u, v)) return "walk";
      if (v < 22.5 && u >= 26) return "return";
      return "terrace";
    }
    return here ? here.id : "court";
  }
  const locationButton = $("where");
  const locationLabel = $("whereLabel");
  const locationMenu = $("locationMenu");
  const locationItems = new Map();
  const helpButton = $("helpButton");
  const helpPanel = $("helpPanel");
  const invertYInput = $("invertY");
  const invertYKey = "museum-invert-y";
  let invertY = false;
  try {
    invertY = localStorage.getItem(invertYKey) === "1";
  } catch {}
  if (invertYInput) {
    invertYInput.checked = invertY;
    invertYInput.onchange = () => {
      invertY = invertYInput.checked;
      try {
        localStorage.setItem(invertYKey, invertY ? "1" : "0");
      } catch {}
    };
  }
  const moveHint = $("moveHint");
  const moveHintMore = $("moveHintMore");
  let moveHintDismissed = false;
  function dismissMoveHint() {
    if (moveHintDismissed) return;
    moveHintDismissed = true;
    if (moveHint.hidden) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      moveHint.hidden = true;
      return;
    }
    moveHint.classList.add("fading");
    const hide = () => {
      moveHint.hidden = true;
      moveHint.classList.remove("fading");
    };
    moveHint.addEventListener("transitionend", hide, { once: true });
    setTimeout(hide, 550);
  }
  function closeHelpPanel() {
    if (helpPanel.hidden) return;
    if (helpPanel.contains(document.activeElement))
      document.activeElement.blur();
    helpPanel.hidden = true;
    helpButton.setAttribute("aria-expanded", "false");
  }
  function openHelpPanel() {
    if (!document.body.dataset.ready || zombies?.active || selected) return;
    closeLocationMenu();
    dismissMoveHint();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    helpPanel.hidden = false;
    helpButton.setAttribute("aria-expanded", "true");
  }
  helpButton.onclick = (e) => {
    e.stopPropagation();
    if (helpPanel.hidden) openHelpPanel();
    else closeHelpPanel();
  };
  moveHintMore.onclick = (e) => {
    e.stopPropagation();
    openHelpPanel();
  };
  function closeLocationMenu() {
    if (locationMenu.hidden) return;
    locationMenu.hidden = true;
    locationButton.setAttribute("aria-expanded", "false");
  }
  function openLocationMenu() {
    if (!document.body.dataset.ready || zombies?.active || selected) return;
    closeHelpPanel();
    dismissMoveHint();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    const activeId = currentLocationId();
    for (const [id, item] of locationItems) {
      if (id === activeId) item.setAttribute("aria-current", "location");
      else item.removeAttribute("aria-current");
    }
    locationMenu.hidden = false;
    locationButton.setAttribute("aria-expanded", "true");
  }
  for (const { id, name, exhibit } of destinationList(rooms)) {
    const item = document.createElement("button");
    item.type = "button";
    item.role = "menuitem";
    item.innerHTML = exhibit
      ? `${name} <em class="exhibit">· ${exhibit}</em>`
      : name;
    item.onclick = () => {
      closeLocationMenu();
      if (!document.body.dataset.ready) return;
      travel(
        rooms.find((r) => r.id === id),
        id === "terrace" || id === "return",
        id === "return",
        id === "walk",
        id === "path",
        id === "wealth",
      );
      locationButton.blur();
    };
    locationMenu.append(item);
    locationItems.set(id, item);
  }
  locationButton.onclick = (e) => {
    e.stopPropagation();
    if (locationMenu.hidden) openLocationMenu();
    else closeLocationMenu();
  };
  document.addEventListener("pointerdown", (e) => {
    if (!locationMenu.hidden && !$("locationPicker").contains(e.target)) {
      closeLocationMenu();
    }
    if (!helpPanel.hidden && !$("helpWrap").contains(e.target)) {
      closeHelpPanel();
    }
  });
  $("mapButton").onclick = () => {
    closeLocationMenu();
    closeHelpPanel();
    dismissMoveHint();
    if (!$("you"))
      floorplan(layout, (...args) => {
        travel(...args);
        restoreLookIfNeeded();
      });
    $("mapLocation").textContent = locationLabel.textContent;
    $("map").showModal();
  };
  $("map").addEventListener("close", () => {
    if (document.querySelector("dialog[open]")) resumeLookAfterMap = false;
  });
  let pointerLockBlocked = false;
  let lastFreeMouse = null;
  let freeEdgeTurn = 0;

  function requestFpsLock() {
    if (pointerLockBlocked || !canvas.requestPointerLock) {
      pointerLockBlocked = true;
      zombies?.setPaused(false);
      return;
    }
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === "function") {
        result.catch(() => {
          pointerLockBlocked = true;
          zombies?.setPaused(false);
        });
      }
    } catch {
      pointerLockBlocked = true;
      zombies?.setPaused(false);
    }
  }

  function syncZombieLockState() {
    if (!zombies?.active) return;
    if (pointerLockBlocked) {
      zombies.setPaused(false);
      return;
    }
    const locked = document.pointerLockElement === canvas;
    zombies.setPaused(
      !locked,
      "Click anywhere to lock mouse and play. Esc pauses, R reloads, 1-2 switches weapon, Z exits.",
    );
  }

  function setZombieLoadProgress(pct, phase) {
    const overlay = $("zombieLoading");
    if (!overlay) return;
    overlay.hidden = false;
    $("zLoadProgress").value = pct;
    $("zLoadPercent").textContent = pct + "%";
    $("zLoadPhase").textContent = phase;
  }

  async function ensureZombies() {
    if (zombies) return zombies;
    if (!loadingZombies) {
      setZombieLoadProgress(10, "Loading DOOM mode");
      await new Promise((r) => requestAnimationFrame(r));
      loadingZombies = import("./zombies")
        .then(async ({ createZombieMode }) => {
          zombies = await createZombieMode({
            layout,
            camera,
            scene,
            renderer,
            geo,
            onProgress: setZombieLoadProgress,
          });
          setZombieLoadProgress(100, "Ready");
          await new Promise((r) => requestAnimationFrame(r));
          $("zombieLoading").hidden = true;
          return zombies;
        })
        .catch((err) => {
          $("zombieLoading").hidden = true;
          loadingZombies = null;
          throw err;
        });
    }
    return loadingZombies;
  }

  async function enterZombies() {
    closeLocationMenu();
    closeHelpPanel();
    dismissMoveHint();
    stand();
    stop();
    selected = null;
    drag = null;
    lastFreeMouse = null;
    freeEdgeTurn = 0;
    const alreadyLoaded = Boolean(zombies);
    // If already loaded, lock pointer synchronously inside the click gesture.
    if (alreadyLoaded) requestFpsLock();
    const z = await ensureZombies();
    z.start();
    if (!alreadyLoaded) requestFpsLock();
    syncZombieLockState();
  }
  function syncLookButton() {
    const btn = $("lookButton");
    if (!btn) return;
    const locked = document.pointerLockElement === canvas;
    btn.querySelector("span").textContent = locked ? "Free cursor" : "Mouse look";
  }
  $("lookButton").onclick = () => {
    closeLocationMenu();
    closeHelpPanel();
    dismissMoveHint();
    stop();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    else if (canvas.requestPointerLock)
      canvas.requestPointerLock()?.catch(() => {});
    $("lookButton").blur();
  };
  $("zombiesButton").onclick = () => {
    resumeLookAfterMap = false;
    if ($("map").open) $("map").close();
    if (zombies?.active) zombies.stop();
    else enterZombies();
    $("zombiesButton").blur();
  };
  $("zRestart").onclick = () => {
    if (!zombies) return;
    zombies.restart();
    requestFpsLock();
    syncZombieLockState();
    $("zRestart").blur();
  };
  $("zExit").onclick = () => {
    zombies?.stop();
    $("zExit").blur();
  };
  document.addEventListener("pointerlockchange", () => {
    syncLookButton();
    syncZombieLockState();
  });
  document.addEventListener("pointerlockerror", () => {
    if (!zombies?.active) return;
    pointerLockBlocked = true;
    zombies.setPaused(false);
  });
  // Reliable pointer-lock mouse look (and fallback hover-look if pointer lock is blocked).
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas) {
      if (selected || document.querySelector("dialog[open]")) {
        document.exitPointerLock();
        return;
      }
      if (e.movementX || e.movementY) {
        dismissMoveHint();
        stop();
        ride.takeLook();
      }
      const ySign = invertY ? -1 : 1;
      camera.rotation.y -= e.movementX * 0.0022;
      camera.rotation.x = T.MathUtils.clamp(
        camera.rotation.x - e.movementY * 0.0022 * ySign,
        -1.48,
        1.48,
      );
      return;
    }
    if (
      zombies?.active &&
      pointerLockBlocked &&
      !zombies.gameOver &&
      !document.querySelector("dialog[open]")
    ) {
      if (lastFreeMouse) {
        const ySign = invertY ? -1 : 1;
        const dx = e.clientX - lastFreeMouse[0];
        const dy = e.clientY - lastFreeMouse[1];
        camera.rotation.y -= dx * 0.0032;
        camera.rotation.x = T.MathUtils.clamp(
          camera.rotation.x - dy * 0.0026 * ySign,
          -1.48,
          1.48,
        );
      }
      lastFreeMouse = [e.clientX, e.clientY];
      // Gentle continuous turn near left/right screen edges for 360° aiming without pointer lock.
      const edge = innerWidth * 0.14;
      if (e.clientX < edge) {
        freeEdgeTurn = (1 - e.clientX / edge) * 2.1;
      } else if (e.clientX > innerWidth - edge) {
        freeEdgeTurn = -((e.clientX - (innerWidth - edge)) / edge) * 2.1;
      } else {
        freeEdgeTurn = 0;
      }
    }
  });
  document.addEventListener("mousedown", (e) => {
    if (!zombies?.active || zombies.gameOver || e.button !== 0) return;
    if (document.querySelector("dialog[open]")) return;
    if (document.pointerLockElement === canvas) {
      zombies.shoot(0, 0);
    }
  });
  document.addEventListener(
    "wheel",
    (e) => {
      if (!zombies?.active || zombies.gameOver || zombies.paused) return;
      if (document.querySelector("dialog[open]")) return;
      if (Math.abs(e.deltaY) > 10) {
        zombies.cycleWeapon?.();
      }
    },
    { passive: true },
  );
  document.querySelectorAll(".close").forEach(
    (b) =>
      (b.onclick = () => {
        const dlg = b.parentElement;
        dlg.close();
        if (dlg.id === "map") restoreLookIfNeeded();
      }),
  );
  function wake() {
    clearTimeout(timer);
    document.body.classList.remove("idle");
    timer = setTimeout(() => {
      if (!selected) document.body.classList.add("idle");
    }, 6500);
  }
  wake();
  window.addEventListener("pointermove", wake);
  window.addEventListener("pointerdown", wake);
  $("endRide").onclick = () => {
    $("endRide").blur();
    ride.leave();
  };
  $("ride").onclick = () => {
    $("ride").blur();
    ride.start();
  };
  window.onkeydown = (e) => {
    wake();
    const k = e.key.toLowerCase();
    if (ride.riding) {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]"))
        return;
      if (k.startsWith("arrow")) {
        e.preventDefault();
        ride.takeLook();
        keys.add(k);
      } else if (e.repeat) return;
      else if (k === "e") ride.start();
      else if (k === "escape") ride.leave();
      else if (k === "l") $("lookButton").click();
      return;
    }
    if (!document.body.dataset.ready || (k === "m" && e.repeat)) return;
    if (document.querySelector("dialog[open]")) {
      if (k === "m") {
        $("map").close();
        restoreLookIfNeeded();
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === "enter" && e.target.closest?.("button") && !selected) return;
    if (k === "z" && !e.repeat) {
      if (zombies?.active) zombies.stop();
      else enterZombies();
      return;
    }
    if (zombies?.active) {
      if (k === "r" && !e.repeat) {
        zombies.reload();
        return;
      }
      if (k === "1" && !e.repeat) {
        zombies.selectWeapon?.("pistol");
        return;
      }
      if (k === "2" && !e.repeat) {
        zombies.selectWeapon?.("shotgun");
        return;
      }
      if ((k === " " || k === "f") && !e.repeat) {
        e.preventDefault();
        zombies.shoot(0, 0);
        return;
      }
    }
    if (k === "b" && !e.repeat && !zombies?.active) {
      toggleSeat();
      return;
    }
    if (k === "e" && !zombies?.active && byCoaster()) {
      if (!e.repeat) ride.start();
      return;
    }
    if (seat && ["w", "a", "s", "d", "escape"].includes(k)) stand();
    if (
      ["w", "a", "s", "d", "q", "e", "shift"].includes(k) ||
      (!selected && k.startsWith("arrow"))
    ) {
      keys.add(k);
      if (k !== "shift") {
        dismissMoveHint();
        closeHelpPanel();
        stop();
      }
    }
    if (e.repeat) return;
    if (k === "?" && !zombies?.active && !selected) {
      if (helpPanel.hidden) openHelpPanel();
      else closeHelpPanel();
      return;
    }
    if (k === "l" && !selected) {
      dismissMoveHint();
      closeHelpPanel();
      stop();
      if (document.pointerLockElement) document.exitPointerLock();
      else if (canvas.requestPointerLock)
        canvas.requestPointerLock()?.catch(() => {});
    }
    if (k === "escape") {
      if (!helpPanel.hidden) {
        closeHelpPanel();
        helpButton.focus();
        return;
      }
      if (!locationMenu.hidden) {
        closeLocationMenu();
        locationButton.focus();
        return;
      }
      stop();
    }
    if (k === "m") {
      if (document.pointerLockElement === canvas) {
        resumeLookAfterMap = true;
        document.exitPointerLock();
      }
      $("mapButton").click();
    }
    if (k === "v" && !outside() && !zombies?.active) {
      if (document.pointerLockElement) document.exitPointerLock();
      selected ? stop() : focus(nearest());
    }
    if (selected && (k === "arrowleft" || k === "arrowright"))
      cycle(k === "arrowleft" ? -1 : 1);
    if (k === "enter" && selected) {
      e.preventDefault();
      reader(selected);
    }
  };
  window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
  window.onblur = () => {
    keys.clear();
    drag = null;
    lastFreeMouse = null;
    freeEdgeTurn = 0;
  };
  canvas.onpointerdown = (e) => {
    closeLocationMenu();
    closeHelpPanel();
    if (zombies?.active) {
      if (zombies.gameOver || e.button !== 0) return;
      if (document.pointerLockElement === canvas) return;
      if (pointerLockBlocked) {
        zombies.shoot(0, 0);
      } else {
        requestFpsLock();
      }
      return;
    }
    if (drag && drag.id !== e.pointerId) {
      drag = null;
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      type: e.pointerType,
    };
  };

  canvas.onpointermove = (e) => {
    if (document.pointerLockElement === canvas || zombies?.active) return;
    if (!drag || e.pointerId !== drag.id) return;
    const slop = drag.type === "touch" ? 10 : 4;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < slop)
      return;
    dismissMoveHint();
    stop();
    const ySign = invertY ? -1 : 1;
    camera.rotation.y -= (e.clientX - drag.x) * 0.004;
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x - (e.clientY - drag.y) * 0.004 * ySign,
      -1.48,
      1.48,
    );
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved = true;
    ride.takeLook();
  };
  canvas.onpointercancel = (e) => {
    if (drag && e.pointerId === drag.id) drag = null;
  };
  canvas.onpointerup = (e) => {
    if (zombies?.active) {
      drag = null;
      return;
    }
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
      drag = null;
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    if (moved || ride.riding) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (e.clientX / innerWidth) * 2 - 1,
        y: 1 - (e.clientY / innerHeight) * 2,
      },
      camera,
    );
    const hit = ray
      .intersectObjects(scene.children, true)
      .find((h) => h.object.userData.portal || !h.object.material.transparent);
    const place =
      hit?.object.userData.seat ?? hit?.object.userData.seats?.[hit.instanceId];
    if (place) return sit(place);
    if (!hit) return;
    if (hit.object.userData.portal) {
      stop();
      go([-14.9, 39.5, 0], new T.Vector3(-22, 1.6, 39.5), 5);
      return;
    }
    if (hit.object.userData.chart) return reader(hit.object.userData.chart);
    const { x, y, z } = hit.point,
      h = geo.ground(x, z, y);
    if (h !== null && Math.abs(y - h) < 0.32) {
      stop();
      go([x, z, h], null, 5);
    }
  };
  function move(dx, dz) {
    if (portalTriggered) return;
    const h = geo.ground(pos.x + dx, pos.z + dz, pos.y - 1.72);
    if (h === null || Math.abs(pos.y - 1.72 - h) > 0.23) return;
    pos.set(pos.x + dx, 1.72 + h, pos.z + dz);
  }
  let turn = 0,
    tilt = 0;
  function look(dt) {
    const pressed = (k) => Number(keys.has(k)),
      gain = 1 - Math.exp(-14 * dt);
    turn += ((pressed("arrowleft") - pressed("arrowright")) * 1.72 - turn) * gain;
    tilt += ((pressed("arrowup") - pressed("arrowdown")) * 1.15 - tilt) * gain;
    camera.rotation.y += turn * dt;
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x + tilt * dt, -1.48, 1.48);
  }
  const step = (dt) => {
    if (ride.riding) {
      look(dt);
      ride.update(dt, {});
      if (locationLabel.textContent !== "On the ride")
        locationLabel.textContent = "On the ride";
      here = study;
      return here;
    }
    // Navigate from the clear floor in front of the bench. Apply the
    // seated eye offset only for rendering so paths never start in stone.
    pos.y += offset * 0.5;
    pos.addScaledVector(shift, offset);
    const rising = (!seat || route.length > 0) && offset > 0;
    if (!document.querySelector("dialog[open]")) {
      let distance = rising ? 0 : speed * dt;
      while (route.length && distance > 0) {
        const [x, z, h] = route[0],
          d = Math.hypot(pos.x - x, pos.z - z);
        if (d <= distance) {
          pos.set(x, 1.72 + h, z);
          route.shift();
          distance -= d;
        } else {
          const X = pos.x + ((x - pos.x) * distance) / d,
            Z = pos.z + ((z - pos.z) * distance) / d;
          pos.set(X, 1.72 + (geo.ground(X, Z, pos.y - 1.72) ?? h), Z);
          break;
        }
      }
      if (aim || (route.length && speed > 5)) {
        const q = route[0],
          target =
            q && speed > 5 && Math.hypot(q[0] - pos.x, q[1] - pos.z) > 1
              ? new T.Vector3(q[0], 1.72 + q[2], q[1])
              : aim;
        if (target) {
          let rot = camera.quaternion.clone();
          camera.lookAt(target);
          camera.quaternion.slerp(rot, Math.exp(-8 * dt));
        }
      }
      const pressed = (k) => Number(keys.has(k));
      const gain = 1 - Math.exp(-14 * dt);
      turn +=
        ((pressed("q") +
          pressed("arrowleft") -
          pressed("e") -
          pressed("arrowright")) *
          1.72 -
          turn) *
        gain;
      tilt +=
        ((pressed("arrowup") - pressed("arrowdown")) * 1.15 - tilt) * gain;
      if (!aim && !selected && !(zombies?.active && zombies.paused)) {
        camera.rotation.y += (turn + (zombies?.active && pointerLockBlocked ? freeEdgeTurn : 0)) * dt;
        camera.rotation.x = T.MathUtils.clamp(
          camera.rotation.x + tilt * dt,
          -1.48,
          1.48,
        );
      }
      const delta = new T.Vector3(
        pressed("d") - pressed("a"),
        0,
        pressed("s") - pressed("w"),
      )
        .normalize()
        .multiplyScalar(dt * (keys.has("shift") ? 6 : 3.2))
        .applyAxisAngle(new T.Vector3(0, 1, 0), camera.rotation.y);
      if (!rising && !zombies?.gameOver && !(zombies?.active && zombies.paused) && delta.lengthSq()) {
        move(delta.x, 0);
        move(0, delta.z);
      }
    }
    here = geo.room(pos.x, pos.z);
    if (
      !portalTriggered &&
      !zombies?.active &&
      document.body.dataset.ready &&
      here?.id === "entry" &&
      pos.x <= -14.65 &&
      Math.abs(pos.z - 39.5) <= 2.1
    ) {
      portalTriggered = true;
      stop();
      window.location.assign("https://www.workingmacro.org");
    }
    const elevation = pos.y - 1.72;
    const floorName =
      here?.hall && elevation > 1.4
        ? here.local(pos.x, pos.z)[0] > 0
          ? " · Household survey"
          : " · Payroll survey"
        : here?.decks && elevation > 3.9
          ? " · Level " + (elevation > 8 ? 3 : 2)
          : "";
    const lower = seat && !route.length;
    offset = T.MathUtils.clamp(offset + (lower ? 1 : -1) * dt * 1.7, 0, 1);
    pos.y -= offset * 0.5;
    pos.addScaledVector(shift, -offset);
    const title =
      here?.id === "entry" && pos.z > here.z + here.d
        ? "Garden Path"
        : outside()
          ? byCoaster()
            ? "Wealth Roller Coaster"
            : onWalk(...study.local(pos.x, pos.z))
            ? "River Walk"
            : "River Terrace"
          : here
            ? here.title +
              floorName +
              (here.vintage || here.id === "entry" ? "" : " · Demo")
            : "Water Court";
    if (locationLabel.textContent !== title) locationLabel.textContent = title;
    document.body.classList.toggle("viewing", !!selected);
    $("browse").hidden = !selected;
    $("across").hidden = !opposite();
    $("view").hidden = !!selected || !here?.charts.length || outside();
    $("libraryRead").hidden = !(lower && here?.id === "eci");
    $("sit").hidden = !seat && !nearbySeat();
    const action = seat
      ? route.length
        ? "Cancel"
        : "Stand up"
      : here?.id === "eci"
        ? "Sit at table"
        : "Sit on bench";
    if ($("seatAction").textContent !== action)
      $("seatAction").textContent = action;
    if (selected) {
      const list = selected.room.charts,
        text =
          list.indexOf(selected) +
          1 +
          " / " +
          list.length +
          (selected.kind === "identity"
            ? "   ·   Read tablet"
            : "   ·   Read chart");
      if ($("read").textContent !== text) $("read").textContent = text;
    }
    const [u, v] = study.local(pos.x, pos.z);
    ride.update(dt, {
      deck: !!document.body.dataset.ready && byCoaster() && !zombies?.active,
      u,
      v,
      busy: route.length > 0 || keys.size > 0 || !!drag,
    });
    if ($("map").open)
      $("you").setAttribute(
        "transform",
        "translate(" +
          pos.x +
          " " +
          planZ(pos.x, pos.z) +
          ") rotate(" +
          (-camera.rotation.y * 180) / pi +
          ")",
      );
    zombies?.update(dt);
    return here;
  };
  step.ride = ride;
  return step;
}
