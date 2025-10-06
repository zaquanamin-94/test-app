import { createRoot } from "react-dom/client";
import { CssVarsProvider } from '@mui/joy/styles';
import { StyledEngineProvider } from '@mui/joy/styles';
import App from "./App";
import theme from "./theme";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StyledEngineProvider injectFirst>
    <CssVarsProvider theme={theme} defaultMode="light">
      <App />
    </CssVarsProvider>
  </StyledEngineProvider>
);
