import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { getClientEnv } from "./config/env";
import "./index.css";

const clientEnv = getClientEnv();
document.title = clientEnv.appTitle;

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("未在 index.html 中找到挂载节点 #root，无法启动应用");
}

createRoot(rootElement).render(
  <StrictMode>
    <App delayMs={clientEnv.defaultDelayMs} />
  </StrictMode>,
);
