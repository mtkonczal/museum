import { approach, original } from "./detail";
import { visitingGuide } from "./guide";
import { onWalk, walkY } from "./architecture/walk";
import * as T from "three";
import { geography } from "./path";
import { exportChart } from "./charts";
const $ = (id) => document.getElementById(id),
  pi = Math.PI;
function floorplan(layout, travel) {
  const { rooms, court: c } = layout;
  let svg = rect(0, 0, 2 * (c.x + c.walk), 2 * (c.z + c.walk), "#e6deca");
  function rect(x, z, w, d, fill) {
    return (
      '<rect x="' +
      (x - w / 2) +
      '" y="' +
      (z - d / 2) +
      '" width="' +
      w +
      '" height="' +
      d +
      '" fill="' +
      fill +
      '"/>'
    );
  }
  svg +=
    rect(0, 0, c.x * 2, c.z * 2, "#d6c8b1") +
    rect(0, 0, 2 * c.pool[0], 2 * c.pool[1], "#8eb9bb");
  for (const [x, z] of c.stones) svg += rect(x, z, 1.65, 0.85, "#eee6d4");
  svg +=
    '<g tabindex="0" data-id="court"><rect x="-15" y="-9" width="30" height="18" fill="transparent"/><text y="0.5">Water Court</text></g>';
  for (const r of rooms) {
    const [x, z] = r.world(0, r.d / 2),
      w = r.turn % 2 ? r.d : r.w,
      h = r.turn % 2 ? r.w : r.d;
    let words = {
      jobs: "Employment|Situation",
      jolts: "JOLTS",
      entry: "Entrance",
      pce: "Personal Income|& Outlays",
      study: "Prices &|Productivity",
      gdp: "GDP & PCE",
      eci: "Employment|Cost Index",
      cpi: "Consumer|Price Index",
    }[r.id].split("|");
    svg +=
      '<g tabindex="0" role="button" data-id="' +
      r.id +
      '" transform="translate(' +
      x +
      " " +
      z +
      ')">' +
      rect(0, 0, w, h, "inherit");
    if (r.hall) {
      const H = r.hall,
        dz = H.center - r.d / 2;
      svg += `<g transform="rotate(${-90 * r.turn})">`;
      svg += rect(0, dz, H.width, H.depth - H.throat, "inherit");
      for (const s of [-1, 1])
        for (let j = 0; j < 12; j++)
          svg += rect(
            s * (H.stairFoot + ((H.edge - H.stairFoot) * j) / 12),
            dz,
            0.12,
            H.stairWidth,
            "#b9ab94",
          );
      svg += rect(0, dz, H.tableWidth, H.tableDepth, "#957852") + "</g>";
    }
    const [u, v] = r.world(r.door, 0);
    svg += rect(
      u - x,
      v - z,
      r.turn % 2 ? 0.5 : layout.opening,
      r.turn % 2 ? layout.opening : 0.5,
      "#e6deca",
    );
    if (r.partition) {
      const [a, b, d, e] = r.partition,
        [X, Z] = r.world(a, b);
      svg += rect(
        X - x,
        Z - z,
        r.turn % 2 ? e : d,
        r.turn % 2 ? d : e,
        "#a29784",
      );
    }
    for (const [a, b, d, e] of r.flights || []) {
      for (let j = 0; j < 10; j++) {
        const [X, Z] = r.world(a, b + (j * e) / 10);
        svg += rect(
          X - x,
          Z - z,
          r.turn % 2 ? 0.11 : d,
          r.turn % 2 ? d : 0.11,
          "#b9ab94",
        );
      }
    }
    words.forEach(
      (s, i) =>
        (svg +=
          '<text x="' +
          (r.hall ? r.d / 2 - r.hall.throat / 2 + 2.6 : 0) +
          '" y="' +
          (i * 1.9 -
            0.4 +
            (r.partition ? (r.turn ? -2.9 : 4.8) : r.id === "gdp" ? -5.1 : 0)) +
          '">' +
          s +
          "</text>"),
    );
    svg += "</g>";
  }
  const study = rooms.find((r) => r.id === "study");
  const [tx, tz] = study.world(0, study.d);
  svg +=
    '<g tabindex="0" role="button" data-id="terrace" transform="translate(' +
    tx +
    " " +
    tz +
    ')">' +
    rect(0, 1.75, 5.2, 3.5, "inherit") +
    rect(1, 7.75, 18, 8.5, "inherit") +
    rect(22, 7.75, 24, 8.5, "inherit") +
    rect(10, 5.1, 0.5, 3.2, "#e6deca") +
    rect(0, 0, 3.4, 0.5, "#e6deca") +
    rect(0, 3.5, 3.4, 0.5, "#e6deca") +
    '<text y="8.5">River Terrace</text></g>' +
    '<g tabindex="0" role="button" aria-label="River Terrace near ECI" data-id="return">' +
    rect(tx + 30, tz - 16.75, 8, 40.5, "inherit") +
    rect(tx + 26, tz - 33, 0.5, 3.3, "#e6deca") +
    "</g>";
  svg += `<g tabindex="0" role="button" data-id="walk" transform="translate(${tx} ${tz})">
    ${rect(17, 16, 50, 8, "inherit")}${rect(38, -12.5, 8, 49, "inherit")}
    <text x="15" y="16.6">River Walk</text>
    <path stroke="#998b78" stroke-width=".32" d="M-7 13h2.2 M-7 14h2.2 M-7 15h2.2 M35 -35.5v2 M36 -35.5v2 M37 -35.5v2"/>
  </g>`;
  const corners = rooms.flatMap((r) =>
    [-1, 1].flatMap((s) => [
      r.world((s * r.w) / 2, 0),
      r.world((s * (r.hall?.width ?? r.w)) / 2, r.d),
    ]),
  );
  corners.push([tx + 42, tz + 20]);
  const ranges = [0, 1].map((i) => {
    const coords = corners.map((p) => p[i]);
    return [Math.min(...coords) - 2, Math.max(...coords) + 2];
  });
  const [[left, right], [top, bottom]] = ranges;
  $("plan").setAttribute(
    "viewBox",
    [left, top, right - left, bottom - top].join(" "),
  );
  $("plan").innerHTML =
    svg +
    '<path id="you" fill="#075864" stroke="white" stroke-width=".18" pointer-events="none" d="M0 -1.5L1 1L0 .6L-1 1Z"/>';
  for (let el of $("plan").querySelectorAll("g[data-id]")) {
    el.onclick = () => {
      if (!document.body.dataset.ready) return;
      $("map").close();
      travel(
        rooms.find((r) => r.id === el.dataset.id),
        el.dataset.id === "terrace" || el.dataset.id === "return",
        el.dataset.id === "return",
        el.dataset.id === "walk",
      );
    };
    el.onkeydown = (e) => {
      if (e.key === "Enter") el.onclick();
    };
  }
}
export function navigate(layout, camera, renderer, scene, initial) {
  const { rooms } = layout,
    canvas = renderer.domElement,
    geo = geography(layout),
    keys = new Set();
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
  function nearbySeat() {
    if (selected || inspection || route.length) return;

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
    if (!place || inspection) return;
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
    const yaw = place.yaw + ((area.turn ?? 0) * pi) / 2;
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    const approach = area.id === "eci" ? -1 : 1;
    stop();
    keys.clear();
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
  window.addEventListener("hashchange", () => {
    const targetRoom = rooms.find((r) => r.id === location.hash.slice(1));
    if (!targetRoom) return;
    leaveGuide();
    closeTable();
    selected = null;
    stop();
    approach(targetRoom);
    const [hp, ht] = arrive(targetRoom);
    pos.set(hp[0], 1.72 + hp[2], hp[1]);
    camera.lookAt(ht);
  });
  function go(end, target, rate) {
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
      camera.lookAt(target);
      route = [];
    }
    return true;
  }
  function travel(r, terrace, east, walk) {
    approach(terrace || walk ? study : r);
    closeTable();
    selected = null;
    if (walk)
      go(
        [...study.world(38, 36), walkY],
        new T.Vector3(study.x + 49, 0.45, study.z + 40),
        12,
      );
    else if (terrace && (east || here?.id === "eci"))
      go([...study.world(28, 1), 0], new T.Vector3(42, 1.55, 35), 12);
    else if (terrace)
      go(
        [...study.world(0, 23.35), 0],
        new T.Vector3(study.x, 1.56, study.z + 31),
        12,
      );
    else go(...arrive(r), 18);
  }
  let leaveGuide = () => {};
  floorplan(layout, (...args) => {
    leaveGuide();
    travel(...args);
  });
  window.addEventListener(
    "museum-ready",
    () => {
      leaveGuide = visitingGuide(rooms, travel, focus, stop, initial);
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
    },
    { once: true },
  );
  // A separate inspection camera leaves the walking position unchanged.
  let inspection = null;
  function closeTable() {
    inspection = null;
    drag = null;
    document.body.classList.remove("inspecting");
    $("tableTools").hidden = true;
  }
  function inspect() {
    if (!here?.hall) return;
    leaveGuide();
    stop();
    keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    inspection = {
      offsetX: 0,
      offsetZ: 0,
      azimuth: 0,
      pitch: 0.86,
      distance: 5.95,
      room: here,
    };
    document.body.classList.add("inspecting");
    $("browse").hidden = $("view").hidden = $("inspect").hidden = true;
    $("reliefs").hidden = true;
    $("tableTools").hidden = false;
  }
  $("inspect").onclick = $("resetTable").onclick = inspect;
  $("numbers").onclick = () => $("flows").showModal();
  $("leaveTable").onclick = closeTable;
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!inspection) return;
      e.preventDefault();
      const { room, distance } = inspection;
      if (!room.tableCamera) return;
      inspection.distance = T.MathUtils.clamp(
        inspection.distance * Math.exp(e.deltaY * 0.001),
        1.65,
        8,
      );
      // Keep the point beneath the cursor stationary on the relief plane.
      const ray = new T.Raycaster();
      ray.setFromCamera(
        {
          x: (2 * e.clientX) / innerWidth - 1,
          y: 1 - (2 * e.clientY) / innerHeight,
        },
        room.tableCamera,
      );
      const hit = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), -room.hall.floor - 1),
        new T.Vector3(),
      );
      if (!hit) return;
      const [u, v] = room.local(hit.x, hit.z);
      const shift = 1 - inspection.distance / distance;
      inspection.offsetX = T.MathUtils.clamp(
        inspection.offsetX + shift * (u - inspection.offsetX),
        -room.hall.tableWidth / 2,
        room.hall.tableWidth / 2,
      );
      inspection.offsetZ = T.MathUtils.clamp(
        inspection.offsetZ +
          shift * (v - room.hall.center - inspection.offsetZ),
        -room.hall.tableDepth / 2,
        room.hall.tableDepth / 2,
      );
    },
    { passive: false },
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
      return [...r.world(x, z), a.tilt ? 0 : a.obj.position.y - 1.75];
    }
    let dist = Math.min(0.76 * a.w, ideal);
    while (dist < ideal) {
      const next = Math.min(dist + 0.04, ideal),
        [x, z, h] = pose(next);
      const y = geo.ground(x, z, h);
      if (y === null || Math.abs(h - y) > 0.01) break;
      dist = next;
    }
    const fov = a.tilt ? 64 : (360 / pi) * Math.atan(halfSpan / dist);
    return { end: pose(dist), target, dist, fov };
  }
  function focus(a) {
    if (!a) return;
    leaveGuide();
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
          errors.push("relief collision");
      }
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
    reading = a;
    $("picture").replaceChildren();
    original(a).then(image => {
      if (reading === a) $("picture").replaceChildren(image);
    }).catch(() => {
      if (reading === a) $("status").textContent = "Chart unavailable. Reopen to retry.";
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
    $("status").textContent = "";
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
  $("reliefs").onclick = () => focus(here.charts.find((a) => a.relief));
  $("across").onclick = () =>
    focus(selected.room.charts.find((a) => a.relief && a !== selected));
  $("leave").onclick = stop;
  $("picture").onclick = () => $("picture").classList.toggle("zoom");
  $("read").onclick = () => reader(selected);
  $("libraryRead").onclick = () => reader(here.charts.find((a) => a.featured));
  $("view").onclick = () => focus(nearest());
  $("mapButton").onclick = () => $("map").showModal();
  $("helpButton").onclick = () => $("help").showModal();
  document
    .querySelectorAll(".close")
    .forEach((b) => (b.onclick = () => b.parentElement.close()));
  function wake() {
    clearTimeout(timer);
    document.body.classList.remove("idle");
    timer = setTimeout(() => {
      if (!selected && !inspection) document.body.classList.add("idle");
    }, 6500);
  }
  wake();
  window.addEventListener("pointermove", wake);
  window.onkeydown = (e) => {
    wake();
    const k = e.key.toLowerCase();
    if (document.querySelector("dialog[open]")) {
      if (k === "m") $("map").close();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (k === "enter" && e.target.closest?.("button") && !selected) return;
    if (["w", "a", "s", "d", "v", "t", "b", "l"].includes(k)) leaveGuide();
    if (k === "b" && !inspection && !e.repeat) {
      toggleSeat();
      return;
    }
    if (seat && ["w", "a", "s", "d", "escape"].includes(k)) stand();
    if (k === "t" && !e.repeat && here?.hall) {
      inspection ? closeTable() : inspect();
      return;
    }
    if (inspection) {
      if (k === "escape") closeTable();
      if (k === "f") $("flows").showModal();
      if (k === "m") $("mapButton").click();
      if (k === "arrowleft" || k === "arrowright")
        inspection.azimuth += k === "arrowleft" ? -0.1 : 0.1;
      return;
    }
    if (
      ["w", "a", "s", "d", "q", "e", "shift"].includes(k) ||
      (!selected && k.startsWith("arrow"))
    ) {
      keys.add(k);
      if (k !== "shift") stop();
    }
    if (e.repeat) return;
    if (k === "l" && !selected) {
      stop();
      if (document.pointerLockElement) document.exitPointerLock();
      else if (canvas.requestPointerLock)
        canvas.requestPointerLock()?.catch(() => {});
    }
    if (k === "f" && here?.hall) {
      if (document.pointerLockElement) document.exitPointerLock();
      $("flows").showModal();
    }
    if (k === "escape") {
      leaveGuide();
      stop();
    }
    if (k === "m") {
      if (document.pointerLockElement) document.exitPointerLock();
      $("mapButton").click();
    }
    if (k === "v" && !outside()) {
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
  };
  canvas.onpointerdown = (e) => {
    leaveGuide();
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, false];
  };

  canvas.onpointermove = (e) => {
    if (document.pointerLockElement === canvas) {
      if (selected || document.querySelector("dialog[open]")) {
        document.exitPointerLock();
        return;
      }
      if (e.movementX || e.movementY) stop();
      camera.rotation.y += e.movementX * 0.002 * ($("ix").checked ? 1 : -1);
      camera.rotation.x = T.MathUtils.clamp(
        camera.rotation.x + e.movementY * 0.002 * ($("iy").checked ? 1 : -1),
        -1.48,
        1.48,
      );
      return;
    }
    if (!drag) return;
    if (!drag[2] && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4)
      return;
    if (inspection) {
      inspection.azimuth += (e.clientX - drag[0]) * 0.006;
      inspection.pitch = T.MathUtils.clamp(
        inspection.pitch + (e.clientY - drag[1]) * 0.005,
        0.22,
        1.54,
      );
      drag = [e.clientX, e.clientY, true];
      return;
    }
    stop();
    camera.rotation.y +=
      (e.clientX - drag[0]) * 0.004 * ($("ix").checked ? 1 : -1);
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x +
        (e.clientY - drag[1]) * 0.004 * ($("iy").checked ? 1 : -1),
      -1.48,
      1.48,
    );
    drag = [e.clientX, e.clientY, true];
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (document.pointerLockElement === canvas) {
      document.exitPointerLock();
      drag = null;
      return;
    }
    if (!drag || drag[2]) {
      drag = null;
      return;
    }
    drag = null;
    if (inspection) {
      drag = null;
      return;
    }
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
      .find((h) => h.object.userData.labor || !h.object.material.transparent);
    const place =
      hit?.object.userData.seat ?? hit?.object.userData.seats?.[hit.instanceId];
    if (place) return sit(place);
    if (hit?.object.userData.labor) return inspect();
    if (!hit) return;
    if (hit.object.userData.chart) return reader(hit.object.userData.chart);
    const { x, y, z } = hit.point,
      h = geo.ground(x, z, y);
    if (h !== null && Math.abs(y - h) < 0.32) {
      stop();
      go([x, z, h], null, 5);
    }
  };
  function move(dx, dz) {
    const h = geo.ground(pos.x + dx, pos.z + dz, pos.y - 1.72);
    if (h === null || Math.abs(pos.y - 1.72 - h) > 0.23) return;
    pos.set(pos.x + dx, 1.72 + h, pos.z + dz);
  }
  let turn = 0,
    tilt = 0;
  return (dt) => {
    if (inspection) {
      const { room, azimuth, pitch, distance } = inspection;
      const c = (room.tableCamera ??= new T.PerspectiveCamera(
        43,
        1,
        0.03,
        150,
      ));
      c.aspect = camera.aspect;
      c.updateProjectionMatrix();
      const x = inspection.offsetX,
        z = room.hall.center + inspection.offsetZ;
      const y = room.hall.floor + 1;
      const d = distance * Math.max(1, 1.56 / c.aspect);
      c.position.set(
        x + d * Math.sin(azimuth) * Math.cos(pitch),
        y + d * Math.sin(pitch),
        z - d * Math.cos(azimuth) * Math.cos(pitch),
      );
      room.group.localToWorld(c.position);
      c.lookAt(room.group.localToWorld(new T.Vector3(x, y, z)));
      return room;
    }
    if (here?.tableCamera) here.tableCamera = null;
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
      if (!aim && !selected) {
        camera.rotation.y += turn * dt;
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
      if (!rising && delta.lengthSq()) {
        move(delta.x, 0);
        move(0, delta.z);
      }
    }
    here = geo.room(pos.x, pos.z);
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
    const title = outside()
      ? onWalk(...study.local(pos.x, pos.z))
        ? "River Walk"
        : "River Terrace"
      : here
        ? here.title +
          floorName +
          (here.vintage || here.id === "entry" ? "" : " · Demo")
        : "Water Court";
    if ($("where").textContent !== title) $("where").textContent = title;
    document.body.classList.toggle("viewing", !!selected);
    $("browse").hidden = !selected;
    $("inspect").hidden = !here?.hall || !!selected;
    $("reliefs").hidden =
      !here?.hall || !!selected || !here.charts.some((a) => a.relief);
    $("across").hidden =
      !selected?.relief ||
      !selected.room.charts.some((a) => a.relief && a !== selected);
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
    if ($("map").open)
      $("you").setAttribute(
        "transform",
        "translate(" +
          pos.x +
          " " +
          pos.z +
          ") rotate(" +
          (-camera.rotation.y * 180) / pi +
          ")",
      );
    return here;
  };
}
