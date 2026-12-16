import { createTheme } from "@mui/material/styles";

export function createGovAssistTheme(accessibleMode = false) {
  return createTheme({
    palette: {
      mode: "light",
      primary: {
        main: accessibleMode ? "#062D5E" : "#0B4F9C",
        light: "#1976D2",
        dark: "#041E42",
        contrastText: "#FFFFFF",
      },
      secondary: {
        main: accessibleMode ? "#065F46" : "#0D7C66",
        light: "#16A085",
        dark: "#085748",
        contrastText: "#FFFFFF",
      },
      background: {
        default: accessibleMode ? "#FFFFFF" : "#F4F7FB",
        paper: "#FFFFFF",
      },
      text: {
        primary: accessibleMode ? "#000000" : "#0F172A",
        secondary: accessibleMode ? "#1E293B" : "#475569",
      },
    },
    typography: {
      fontSize: accessibleMode ? 17 : 14,
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      h1: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 800 },
      h2: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700 },
      h3: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700 },
      h4: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700 },
      h5: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700 },
      h6: { fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 700 },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            boxShadow: accessibleMode ? "none" : "0 2px 12px rgba(11, 79, 156, 0.06)",
            border: accessibleMode ? "2px solid #0F172A" : "1px solid #E2E8F0",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingLeft: 18,
            paddingRight: 18,
            minHeight: accessibleMode ? 48 : 38,
          },
        },
      },
    },
  });
}

export const govAssistTheme = createGovAssistTheme(false);
