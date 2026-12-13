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
      gdp: "Gross Domestic|Product",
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
        dz = H.center - h / 2;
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
      svg += rect(0, dz, H.tableWidth, H.tableDepth, "#957852");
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
      for (let j = 0; j < 10; j++)
        svg += rect(
          a * Math.cos((r.turn * pi) / 2),
          (b - r.d / 2 + (j * e) / 10) * Math.cos((r.turn * pi) / 2),
          d,
          0.11,
          "#b9ab94",
        );
    }
    words.forEach(
      (s, i) =>
        (svg +=
          '<text y="' +
          (i * 1.9 -
            0.4 +
            (r.hall ? -14 : r.partition ? -2.9 : r.id === "gdp" ? -5.1 : 0)) +
          '">' +
          s +
          "</text>"),
    );
    if (r.updated)
      svg +=
        '<circle class="pulse" fill="#c85418" stroke="none" cx="' +
        (w / 2 - 1.8) +
        '" cy="' +
        (1.8 - h / 2) +
        '" r=".72"/>';
    svg += "</g>";
  }
  $("plan").innerHTML =
    svg +
    '<path id="you" fill="#075864" stroke="white" stroke-width=".18" pointer-events="none" d="M0 -1.5L1 1L0 .6L-1 1Z"/>';
  for (let el of $("plan").querySelectorAll("g")) {
    el.onclick = () => {
      if (!document.body.dataset.ready) return;
      $("map").close();
      travel(rooms.find((r) => r.id === el.dataset.id));
    };
    el.onkeydown = (e) => {
      if (e.key === "Enter") el.onclick();
    };
  }
}
export function navigate(layout, camera, renderer, scene) {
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
    current = () => [pos.x, pos.z, pos.y - 1.72];
  function arrive(r) {
    if (!r) return [[0, 7, geo.ground(0, 7)], new T.Vector3(0, 0.4, 0)];
    const [x, z, u, v] = r.view;
    return [
      [...r.world(x, z), r.hall ? geo.ground(...r.world(x, z)) : 0],
      r.group.localToWorld(new T.Vector3(u, r.view[4] ?? 2.85, v)),
    ];
  }
  const [p, t] = arrive(
    rooms.find((r) => r.id === location.hash.slice(1)) || rooms[0],
  );
  pos.set(p[0], 1.72 + p[2], p[1]);
  camera.lookAt(t);
  function go(end, target, rate) {
    const path = geo.route(current(), end);
    if (!path) return false;
    route = path;
    aim = target;
    speed = rate;
    return true;
  }
  floorplan(layout, (r) => {
    closeTable();
    selected = null;
    go(...arrive(r), 18);
  });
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
      const [x, z] = room.world(0, room.hall.center);
      const shift = 1 - inspection.distance / distance;
      inspection.offsetX = T.MathUtils.clamp(
        inspection.offsetX + shift * (hit.x - x - inspection.offsetX),
        -room.hall.tableWidth / 2,
        room.hall.tableWidth / 2,
      );
      inspection.offsetZ = T.MathUtils.clamp(
        inspection.offsetZ + shift * (hit.z - z - inspection.offsetZ),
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
    const dist = a.tilt
      ? 0.89 * a.w
      : Math.max(0.76, 0.59 / camera.aspect) * a.w;
    const x = a.obj.position.x + Math.sin(a.yaw) * dist,
      z = a.obj.position.z + Math.cos(a.yaw) * dist;
    const end = [...r.world(x, z), a.tilt ? 0 : a.obj.position.y - 1.75];
    return { end, target };
  }
  function focus(a) {
    if (!a) return;
    const { end, target } = viewpoint(a);
    if (go(end, target, 9)) selected = a;
  }
  if (import.meta.env.DEV && location.search.includes("audit")) {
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
      if (!geo.line([c.bridge, 8, -c.depth / 2], [c.bridge, -8, -c.depth / 2]))
        errors.push("bridge obstruction");
      for (const r of rooms) {
        const start = arrive(r)[0];
        if (!geo.route(current(), start)) errors.push(r.id + " inaccessible");
        let prev = start;
        for (const a of r.charts) {
          const { end, target } = viewpoint(a);
          const y = geo.ground(end[0], end[1], end[2]);
          if (y === null || Math.abs(y - end[2]) > 0.1)
            errors.push(a.id + " blocked " + end);
          if (!geo.route(prev, end)) errors.push(a.id + " no path");
          const origin = new T.Vector3(end[0], 1.72 + end[2], end[1]);
          const hit = new T.Raycaster(
            origin,
            target.clone().sub(origin).normalize(),
          )
            .intersectObjects(scene.children, true)
            .find((h) => !h.object.material.transparent);
          if (hit?.object !== a.obj) errors.push(a.id + " obstructed");
          if (a.tilt)
            for (const dy of [-0.42, 0.42]) {
              const panel = a.obj.localToWorld(new T.Vector3(0, dy, 0));
              const intersection = new T.Raycaster(
                origin,
                panel.sub(origin).normalize(),
              )
                .intersectObjects(scene.children, true)
                .find((h) => !h.object.material.transparent);
              if (intersection?.object !== a.obj)
                errors.push(a.id + " edge blocked");
            }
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
    selected = aim = null;
    route = [];
  }
  function reader(a) {
    if (!a) return;
    reading = a;
    $("picture").replaceChildren(a.source);
    $("headline").textContent = a.title;
    $("notes").textContent = a.commentary || "";
    $("collection").textContent =
      a.room.title + (a.chartId ? " · " + a.unit : "");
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
  $("leave").onclick = stop;
  $("picture").onclick = () => $("picture").classList.toggle("zoom");
  $("read").onclick = () => reader(selected);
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
    if (k === "escape") stop();
    if (k === "m") {
      if (document.pointerLockElement) document.exitPointerLock();
      $("mapButton").click();
    }
    if (k === "v") {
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
      const [cx, cz] = room.world(0, room.hall.center);
      const x = cx + inspection.offsetX,
        z = cz + inspection.offsetZ;
      const y = room.hall.floor + 1;
      const d = distance * Math.max(1, 1.56 / c.aspect);
      c.position.set(
        x + d * Math.sin(azimuth) * Math.cos(pitch),
        y + d * Math.sin(pitch),
        z - d * Math.cos(azimuth) * Math.cos(pitch),
      );
      c.lookAt(x, y, z);
      return room;
    }
    if (here?.tableCamera) here.tableCamera = null;
    if (!document.querySelector("dialog[open]")) {
      let distance = speed * dt;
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
      if (delta.lengthSq()) {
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
    const title = here
      ? here.title + floorName + (here.vintage ? "" : " · Demo")
      : "Water Court";
    if ($("where").textContent !== title) $("where").textContent = title;
    document.body.classList.toggle("viewing", !!selected);
    $("browse").hidden = !selected;
    $("inspect").hidden = !here?.hall || !!selected;
    $("view").hidden = !!selected || !here?.charts.length;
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
