import React, { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LabProvider, useLab, useReducedMotion } from "./lib/store.jsx";
import { TopBar, RailNav, SimPill, Glossary, CommandPalette, useActiveSection } from "./components/Chrome.jsx";
import Title from "./showcase/Title.jsx";
import Problem from "./sections/Problem.jsx";
import Measured from "./sections/Measured.jsx";
import How from "./sections/How.jsx";
import Limits from "./sections/Limits.jsx";
import DemoSection from "./sections/DemoSection.jsx";
import InsideSection from "./sections/InsideSection.jsx";
import BeyondSection from "./sections/BeyondSection.jsx";
import Why from "./story/Why.jsx";
import Launder from "./story/Launder.jsx";
import World from "./story/World.jsx";
import Close from "./story/Close.jsx";
import Present from "./story/Present.jsx";
import Blind from "./sections/Blind.jsx";
import Gate from "./sections/Gate.jsx";
import { ProfProvider } from "./lib/prof.jsx";
import { ProfessorRail } from "./components/ProfessorRail.jsx";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swarm from "./showcase/Swarm.jsx";
import Field from "./showcase/Field.jsx";
import Proof from "./showcase/Proof.jsx";
import Ablation from "./showcase/Ablation.jsx";
import ConsoleHero from "./showcase/ConsoleHero.jsx";
import Machine from "./showcase/Machine.jsx";
import Outside from "./showcase/Outside.jsx";
import Appendix from "./showcase/Appendix.jsx";
import Cascade from "./showcase/Cascade.jsx";
import Suites from "./showcase/Suites.jsx";
import Registered from "./showcase/Registered.jsx";
import Atmosphere from "./components/Atmosphere.jsx";
import { Mark } from "./brand/Logo.jsx";

gsap.registerPlugin(ScrollTrigger);

function useSmoothScroll() {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    window.__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); lenis.destroy(); delete window.__lenis; };
  }, [reduce]);
}

function Page() {
  const { data, err } = useLab();
  const active = useActiveSection(!!data);
  useSmoothScroll();
  if (err) return <div className="boot"><span className="cap">DATA NOT FOUND. RUN npm run export.</span></div>;
  if (!data) return <div className="boot"><div className="boot-in"><Mark size={44} /><div className="boot-word">THANATOS</div><span className="boot-line">Reading the recorded runs</span></div></div>;
  return (
    <TooltipProvider delayDuration={150}>
      <a className="sr" href="#cascade">Skip to content</a>
      <Atmosphere />
      <TopBar />
      <SimPill />
      <RailNav active={active} />
      <main>
        <Title />
        <Cascade /><Blind /><Launder /><Gate /><Field /><Measured /><Proof /><Ablation /><Outside /><Suites /><Registered /><Swarm /><Machine /><ConsoleHero /><Limits />
        <Appendix><Why /><World /><Problem /><DemoSection /><InsideSection /><BeyondSection /><How /></Appendix>
        <Close />
      </main>
      <ProfessorRail active={active} />
      <Present />
      <Glossary />
      <CommandPalette />
    </TooltipProvider>
  );
}
export default function App() { return <LabProvider><ProfProvider><Page /></ProfProvider></LabProvider>; }
