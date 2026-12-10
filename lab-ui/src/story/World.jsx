// Real-world anchors. Each is cited on screen and each says plainly how far the analogy goes. None is a finding of this lab.
import React from "react";
import { motion } from "motion/react";
import { ExternalLink } from "lucide-react";
import { RevealText, BorderBeam, SpotCard } from "../fx/index.jsx";
import { useReducedMotion } from "../lib/store.jsx";

const CASES = [
  {
    year: "2013", big: "143", unit: "Dow points", color: "var(--poison)",
    title: "One false post moved a market.",
    body: "A hacked Associated Press account posted that the White House had been bombed. The Dow Jones fell about 143 points within moments, then recovered when the story was denied.",
    limit: "Analogy: people and trading programs acted on one unverified line. No AI agents were involved.",
    src: "MPR News, 23 April 2013", url: "https://www.mprnews.org/2013/04/23/news/hackers-compromise-ap-twitter-account",
  },
  {
    year: "2024", big: "HK$200M", unit: "sent in 15 transfers", color: "var(--poison)",
    title: "A convincing voice moved money.",
    body: "Hong Kong police reported that a company employee was fooled by video calls from people posing as senior officers, and transferred about US$26 million.",
    limit: "Analogy: a trusted-looking message was enough. This was deepfake fraud against a person, not an agent pipeline.",
    src: "Hong Kong Free Press (AFP), 5 February 2024", url: "https://hongkongfp.com/2024/02/05/multinational-loses-hk200-million-to-deepfake-video-conference-scam-hong-kong-police-say/",
  },
  {
    year: "2025", big: "ASI06 · ASI08", unit: "OWASP Agentic Top 10", color: "var(--verified)",
    title: "The industry now names the risk.",
    body: "OWASP’s list for agentic applications includes memory and context poisoning (ASI06) and cascading failures (ASI08), where false signals spread through automated pipelines.",
    limit: "A risk list, not a measurement. It is why a defense needs to exist, and be tested.",
    src: "OWASP GenAI Security Project, 9 December 2025", url: "https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/",
  },
];

export default function World() {
  const reduce = useReducedMotion();
  return (
    <section id="world" className="sec world">
      <div className="wrap">
        <header className="mb-14 max-w-[860px]">
          <RevealText text="Bad information has moved money before." className="h-l" />
          <p className="lede mt-5">It took people to believe it. Agent chains remove the person who might have paused.</p>
        </header>
        <ol className="world-grid">
          {CASES.map((c, i) => (
            <motion.li key={c.year} initial={reduce ? false : { opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-10% 0px" }} transition={{ duration: 0.6, delay: i * 0.14, ease: [0.2, 0.8, 0.2, 1] }}>
              <SpotCard color={c.color === "var(--verified)" ? "47, 227, 181" : "255, 74, 61"}>
                <BorderBeam color={c.color} duration={9} delay={i * 3} />
                <span className="world-year mono">{c.year}</span>
                <span className="world-big numeral" style={{ color: c.color }}>{c.big}</span>
                <span className="world-unit mono">{c.unit}</span>
                <h3>{c.title}</h3>
                <p>{c.body}</p>
                <p className="world-limit">{c.limit}</p>
                <a href={c.url} target="_blank" rel="noreferrer">{c.src} <ExternalLink size={12} aria-hidden /></a>
              </SpotCard>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
