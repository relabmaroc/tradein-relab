import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Ajout d'un log pour vérifier le chargement correct de l'application
console.log("Application TradeIn chargée correctement");

createRoot(document.getElementById("root")!).render(<App />);
