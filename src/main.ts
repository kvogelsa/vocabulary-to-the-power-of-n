import "./ui/styles.css";
import { start } from "./ui/app.ts";

const root = document.getElementById("app");
if (!root) throw new Error("#app fehlt");
start(root);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
