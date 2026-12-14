import guide from "./curation/guide.json";

const $ = (id) => document.getElementById(id);
const stops = ["jobs", "jolts", "gdp", "cpi", "eci", "study", "terrace"];

export function visitingGuide(rooms, travel, focus, stop) {
  const card = $("guide");
  let index = -1;
  const close = () => {
    card.hidden = true;
    index = -1;
  };
  function show(i) {
    if (i === stops.length) return close();
    const id = stops[i];
    const destination = rooms.find((r) => r.id === id);
    travel(destination, id === "terrace");
    if (id === "terrace" && $("dusk").textContent.includes("Dusk"))
      $("dusk").click();
    index = i;
    card.hidden = false;
    $("stopCount").textContent = [
      i + 1,
      "of",
      stops.length,
      " · ",
      destination?.title || "River Terrace",
    ].join(" ");
    $("question").textContent = guide[id].question;
    $("interpretation").textContent = guide[id].text;
    $("previousStop").hidden = i === 0;
    $("nextStop").textContent =
      i === stops.length - 1 ? "Finish" : "Next stop →";
  }
  $("tour").onclick = () => {
    $("map").close();
    stop();
    show(0);
  };
  $("previousStop").onclick = () => show(index - 1);
  $("nextStop").onclick = () => show(index + 1);
  $("endTour").onclick = () => {
    stop();
    close();
  };
  $("releases").onclick = () => {
    $("map").close();
    stop();
    close();
    $("editions").showModal();
  };
  const leads = rooms.flatMap((room) => room.charts.filter((a) => a.featured));
  for (const a of leads.sort((a, b) =>
    b.published.localeCompare(a.published),
  )) {
    const button = document.createElement("button");
    button.textContent =
      (a.collectionTitle || a.room.title) + " · " + a.vintage;
    button.onclick = () => {
      $("editions").close();
      focus(a);
    };
    $("releaseList").append(button);
  }
  $("tour").disabled = $("releases").disabled = false;
  return close;
}
