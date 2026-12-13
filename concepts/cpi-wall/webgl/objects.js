async function buildSample(T, r, renderer) {
  // In this test only, replace old baked frame shadows with a diffuse floor
  // on the back wall. Do not touch the overnight meshes or files.
  r.group.traverse((o) => {
    if (!o.material?.lightMap) return;
    const m = o.material,
      original = m.onBeforeCompile;
    m.onBeforeCompile = (shader) => {
      original(shader);
      shader.vertexShader =
        "varying vec3 testPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n testPoint=(modelMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 testPoint;\n" +
        shader.fragmentShader.replace(
          "vec3 totalDiffuse = baked",
          "if(abs(testPoint.z+35.)<.005 && testPoint.y<3.8) baked=max(baked,vec3(1.12,.93,.67)*diffuseColor.rgb); vec3 totalDiffuse = baked",
        );
    };
    m.needsUpdate = true;
  });
  const { GLTFLoader } =
    await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
  const loader = new GLTFLoader();
  const names =
    "long_life_food alarm_clock_01 vintage_electric_kettle boombox multi_cleaner_bottle food_apple_01 russian_food_cans_01 plastic_bottle_gallon leather_cleaner_can".split(
      " ",
    );
  const sets = await Promise.all(
    names.map((n) =>
      loader
        .loadAsync("/samples/" + n + "/" + n + ".gltf")
        .then((g) => g.scene),
    ),
  );
  const stock = sets.flatMap((s, i) =>
    i === 0 || i === 6 ? [...s.children] : [s],
  );
  const rates = (
    await (await fetch("/history.json")).json()
  ).CPIAUCNS.values.slice((1965 - 1914) * 12, (2025 - 1914) * 12);
  const group = new T.Group();
  group.position.set(1.9, 0, 20.98);
  group.rotation.y = Math.PI;
  r.group.add(group);
  const V = T.Vector3,
    batches = new Map();
  function batch(mesh) {
    mesh.updateMatrixWorld(true);
    mesh.traverse((o) => {
      if (!o.isMesh || o.material.name === "alarm_clock_01_Glass") return;
      if (o.material.map) o.material.map.anisotropy = 8;
      if (!batches.has(o.geometry)) batches.set(o.geometry, [o.material, []]);
      batches.get(o.geometry)[1].push(o.matrixWorld.clone());
    });
  }
  const brass = new T.MeshStandardMaterial({
    color: 0xb2854e,
    metalness: 0.68,
    roughness: 0.38,
  });
  const cube = new T.Mesh(new T.BoxGeometry(), brass);
  function bar(x, y, z, w, h, d) {
    cube.position.set(x, y, z);
    cube.scale.set(w, h, d);
    batch(cube);
  }
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 128;
  const ctx = shadow.getContext("2d");
  ctx.filter = "blur(10px)";
  ctx.fillRect(21, 21, 86, 86);
  const mask = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadow),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      color: 0x271607,
    }),
  );
  let seed = 38;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rotation = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const catalog = stock.map((o, i) => {
    const ob = new T.Group();
    ob.add(o.clone());
    ob.rotation.y = rotation[i];
    const box = new T.Box3().setFromObject(ob, true),
      size = box.getSize(new V());
    console.log(
      "item",
      i,
      o.name,
      size
        .toArray()
        .map((x) => x.toFixed(2))
        .join(" "),
    );
    return { ob, size, center: box.getCenter(new V()) };
  });
  let count = 0;
  const N = 54,
    w = 0.24,
    zero = 1.32;
  bar(0, zero - 0.027, 0.15, N * w + 0.18, 0.054, 0.31);
  const ids = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13];
  const feature = {
    2: 4,
    7: 6,
    12: 5,
    17: 4,
    24: 6,
    30: 5,
    34: 4,
    41: 6,
    48: 5,
  };
  const choices = Array.from({ length: N }, () => []);

  for (let j = 0; j < N; j++) {
    const x = (j - (N - 1) / 2) * w,
      segment = rates.slice(
        Math.floor((j * 720) / N),
        Math.floor(((j + 1) * 720) / N),
      );
    const v = segment.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    let y = zero + (v < 0 ? v * 0.36 : 0);
    const end = zero + Math.max(0, v) * 0.36;
    function place(id, x, width, y, limit) {
      const { ob, size, center } = catalog[id];
      const scale = Math.min(
        (width - 0.014) / size.x,
        (limit - y - 0.015) / size.y,
        0.415 / size.z,
      );
      const h = size.y * scale,
        d = size.z * scale,
        bw = size.x * scale;
      const pivot = new T.Group(),
        item = ob.clone();
      item.position.copy(center).multiplyScalar(-1);
      pivot.add(item);
      pivot.scale.setScalar(scale);
      pivot.rotation.y = (rand() - 0.5) * 0.35;
      pivot.position.set(x, y + h / 2 + 0.003, 0.036 + d / 2);
      batch(pivot);
      mask.position.set(x + 0.035, y + h * 0.36, 0.009);
      mask.scale.set(bw * 1.7, h * 1.85, 1);
      batch(mask);
      if (y !== zero) bar(x, y - 0.007, d * 0.31, bw * 0.84, 0.014, d * 0.62);
      count++;
      return h + 0.018;
    }
    if (feature[j] !== undefined) {
      choices[j].base = place(feature[j], x + w / 2, 2 * w, y, y + 0.58);
    }
    y += choices[j].base || choices[j - 1]?.base || 0;
    let last = -1;
    while (y < end - 0.09) {
      const available = ids.filter(
        (i) =>
          i !== last &&
          !choices[j - 1]?.includes(i) &&
          (catalog[i].size.y / catalog[i].size.x) * w < (end - y) * 1.4,
      );
      const id = available.length
        ? available[Math.floor(rand() * available.length)]
        : 3;
      last = id;
      choices[j].push(id);
      y += place(id, x, w, y, end);
    }
  }
  for (const [geo, [mat, arr]] of batches) {
    const mesh = new T.InstancedMesh(geo, mat, arr.length);
    arr.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = mesh.castShadow = !mat.transparent;
    group.add(mesh);
  }
  console.log("sample", count, batches.size);
  renderer.shadowMap.needsUpdate = true;
}
await buildSample(
  T,
  rooms.find((r) => r.id === "cpi"),
  renderer,
);
