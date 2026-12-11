// The door to the live console.
import React from "react";
import { ArrowUpRight } from "lucide-react";
import { Head } from "../components/Head.jsx";

export default function ConsoleHero() {
  return (
    <section id="console" className="sec console-band" aria-label="The live console">
      <div className="wrap">
        <Head id="console" meta={<>live console<br />runs offline from the recorded data</>} title="Attack it yourself." lede="Plant a value. Watch it travel. Watch the check decide." />
        <a className="btn-solid big" href="./demo.html">Open the live console <ArrowUpRight size={18} /></a>
      </div>
    </section>
  );
}
