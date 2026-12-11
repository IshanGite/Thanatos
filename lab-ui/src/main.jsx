import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/martian-mono";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/jetbrains-mono";
import "./styles.css";
import "./story/story.css";
import "./showcase/showcase.css";
import "./design.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);
