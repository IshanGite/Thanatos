import React from "react";
import { Shell } from "../components/kit.jsx";
import { Accordion } from "../components/Disclose.jsx";
import { EmbedCtx } from "../components/kit.jsx";
import Blind from "./Blind.jsx";
import Gate from "./Gate.jsx";
import Doors from "./Doors.jsx";
import Decay from "./Decay.jsx";
import Seal from "./Seal.jsx";
import Replay from "./Replay.jsx";
import Roles from "./Roles.jsx";

const emb = (C) => () => <EmbedCtx.Provider value={true}><C /></EmbedCtx.Provider>;
const ITEMS = [
  { id: "roles", title: "The seven roles", render: () => <Roles /> },
  { id: "blind", title: "Why text detectors miss it", render: emb(Blind) },
  { id: "gate", title: "The fix: ask who said it", render: emb(Gate) },
  { id: "doors", title: "Safe and still useful", render: emb(Doors) },
  { id: "decay", title: "Does it fade along the chain?", render: emb(Decay) },
  { id: "seal", title: "Every run is sealed", render: emb(Seal) },
  { id: "replay", title: "Replay a real run", render: emb(Replay) },
];
export default function How() {
  return (
    <Shell id="how" title="How it works" lede="Open any step to see the evidence.">
      <Accordion items={ITEMS} />
    </Shell>
  );
}
