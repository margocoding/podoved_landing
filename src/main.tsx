import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { getPageMeta } from "./lib/seo";

const meta = getPageMeta(window.location.pathname);
document.title = meta.title;
document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);

const root = document.getElementById("root")!;
const app = <App path={window.location.pathname} />;
if (root.hasChildNodes()) ReactDOM.hydrateRoot(root, app);
else ReactDOM.createRoot(root).render(app);
