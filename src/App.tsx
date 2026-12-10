import { Component, type ReactNode } from "react";
import { Shell } from "./components/Shell";
import { CapturePage } from "./pages/CapturePage";
import { DashboardPage } from "./pages/DashboardPage";
import { DemoPage } from "./pages/DemoPage";
import { LedgerPage } from "./pages/LedgerPage";
import { MenuPage } from "./pages/MenuPage";
import { PlanPage } from "./pages/PlanPage";
import { ProductionPage } from "./pages/ProductionPage";
import { TrayPage } from "./pages/TrayPage";
import { RouterProvider, useRouter } from "./router";
import { StoreProvider } from "./store";

export function App() {
  return (
    <StoreProvider>
      <RouterProvider>
        <Shell>
          <ErrorBoundary>
            <Routes />
          </ErrorBoundary>
        </Shell>
      </RouterProvider>
    </StoreProvider>
  );
}

function Routes() {
  const { path } = useRouter();
  if (path.startsWith("/tray/")) {
    let id: string | null;
    try {
      id = decodeURIComponent(path.slice("/tray/".length));
    } catch {
      id = null;
    }
    return <TrayPage id={id} />;
  }
  if (path === "/demo") return <DemoPage />;
  if (path === "/today") return <DashboardPage />;
  if (path === "/plan") return <PlanPage />;
  if (path === "/production") return <ProductionPage />;
  if (path === "/ledger") return <LedgerPage />;
  if (path === "/menu") return <MenuPage />;
  return <CapturePage />;
}

class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown): { message: string } {
    return { message: error instanceof Error ? error.message : "Something broke on this screen." };
  }

  render() {
    if (this.state.message) {
      return (
        <div className="empty" role="alert">
          <h2>This screen hit an error</h2>
          <p>{this.state.message}</p>
          <button type="button" className="btn primary" onClick={() => this.setState({ message: null })}>
            Try the screen again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
