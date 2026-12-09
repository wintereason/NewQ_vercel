import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "./components/ErrorBoundary";
import SettingsApp from "./settings/SettingsApp";

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary><SettingsApp /></ErrorBoundary>,
);

// The bundled speech model loads automatically when a voice feature is used.
