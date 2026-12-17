import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { App } from "./App";
import { HearingProtectionProvider } from "./components/HearingProtection";
import { SharedBackdrop } from "./components/ui/shared-backdrop";
import { usePlayer } from "./stores/player";
import "./inter-fonts.css";
import "./index.css";
import "./styles.css";

function PowerAwareMotion({ children }: { children: React.ReactNode }) {
  const powerMode = usePlayer((state) => state.powerMode);
  return <MotionConfig reducedMotion={powerMode === "power-saver" ? "always" : "user"}>{children}</MotionConfig>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <PowerAwareMotion>
        <HearingProtectionProvider><SharedBackdrop /><App /></HearingProtectionProvider>
      </PowerAwareMotion>
    </HashRouter>
  </React.StrictMode>,
);
