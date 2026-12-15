import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("未在 index.html 中找到挂载节点 #root，无法启动应用");
}

createRoot(rootElement).render(
  <StrictMode>
    <App delayMs={80} />
  </StrictMode>,
);
