import React from "react";
import { Alert, Box, Button, Card, CardContent, Container, Stack, Typography } from "@mui/material";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Container maxWidth="sm" sx={{ py: 8 }}>
          <Card>
            <CardContent>
              <Typography variant="h5" color="error" gutterBottom>
                Something went wrong while rendering this page
              </Typography>
              <Alert severity="error" sx={{ mb: 2 }}>
                {this.state.message}
              </Alert>
              <Stack direction="row" spacing={1.5}>
                <Button variant="contained" onClick={() => window.location.reload()}>
                  Reload Page
                </Button>
                <Button
                  variant="outlined"
                  onClick={() => {
                    localStorage.clear();
                    window.location.href = "/login";
                  }}
                >
                  Reset Local Session & Sign In
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Container>
      );
    }
    return <Box sx={{ minHeight: "100%" }}>{this.props.children}</Box>;
  }
}
