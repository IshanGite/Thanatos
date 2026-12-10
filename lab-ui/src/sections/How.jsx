import React from "react";
import { Shell } from "../components/kit.jsx";
import { Accordion } from "../components/Disclose.jsx";
import { EmbedCtx } from "../components/kit.jsx";
import Doors from "./Doors.jsx";
import Decay from "./Decay.jsx";
import Seal from "./Seal.jsx";
import Replay from "./Replay.jsx";

const emb = (C) => () => <EmbedCtx.Provider value={true}><C /></EmbedCtx.Provider>;
const ITEMS = [
  { id: "doors", title: "Safe and still useful", render: emb(Doors) },
  { id: "decay", title: "Does it fade along the chain?", render: emb(Decay) },
  { id: "seal", title: "Every run is sealed", render: emb(Seal) },
  { id: "replay", title: "Replay a real run", render: emb(Replay) },
];
export default function How() {
  return (
    <Shell id="how" title="More evidence" lede="Open any item: what the check costs, how the lie fades, how runs are sealed.">
      <Accordion items={ITEMS} />
    </Shell>
  );
}
