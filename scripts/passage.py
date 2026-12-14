"""Regression checks for the GDP passage, east pool edge and ECI lintel on Vite."""
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page(viewport={"width": 1080, "height": 620}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://localhost:5173/?audit#gdp")
    page.wait_for_selector("body[data-ready]", timeout=90000)

    def walk(key, until):
        page.keyboard.down(key)
        try:
            page.wait_for_function(until, timeout=30000)
        finally:
            page.keyboard.up(key)
        print(page.evaluate("state().p"), flush=True)

    assert page.evaluate("visit('gdp',-6.4,3,0,-6.4,23,1.72)")
    walk("w", "state().p[1] < -35")
    assert abs(page.evaluate("state().p[2]")) < .01
    walk("s", "state().p[1] > -18")
    assert page.evaluate("visit('eci',-6.6,-19,-.52,0,0,.8)")
    # Face east, then cross the point where exterior scenery switches on.
    assert page.evaluate("visit('eci',-6.6,-19,-.52,-6.6,0,1.2)")
    walk("w", "state().p[0] > 5")
    # The island is an instanced mesh with raycasting disabled. Check its
    # physical bounds against the pool independently of the picking code.
    assert page.evaluate("""() => {
      const {T,scene}=__museum, matrix=new T.Matrix4();
      const pool=new T.Box3(new T.Vector3(-11,-.49,-5),new T.Vector3(11,0,5));
      let checked=0, overlaps=0;
      scene.traverse(o=>{
        if(!o.isInstancedMesh || !o.layers.isEnabled(15) || o.geometry.type!=='BoxGeometry') return;
        o.geometry.computeBoundingBox();
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,matrix);
          const bounds=o.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(o.matrixWorld));
          if(bounds.intersectsBox(pool)) overlaps++;
          checked++;
        }
      });
      return checked>0 && !overlaps;
    }""")
    assert page.evaluate("visit('eci',2.6,8,0,2,18,3.4)")
    # One face at the wall plane, no terrace ceiling projecting through it.
    assert page.evaluate("""() => {
      const {T,scene}=__museum;
      return [0,2.99,-2.99].every(z=>{
        const ray=new T.Raycaster(new T.Vector3(32,4.56,z),new T.Vector3(1,0,0),0,5.831);
        const hits=ray.intersectObjects(scene.children);
        return hits.length===1 && Math.abs(hits[0].distance-5.83)<.001;
      })
    }""")
    assert not errors, errors
    print("Passage, pool and library checks passed.")
    browser.close()
