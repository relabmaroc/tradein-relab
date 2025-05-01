import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Evaluation from "@/pages/evaluation";
import Dashboard from "@/pages/dashboard";
import History from "@/pages/history";
import Support from "@/pages/support";
import Credits from "@/pages/credits";
import AdminDashboard from "@/pages/admin/admin-dashboard";
import ManagerDashboard from "@/pages/admin/manager-dashboard";
import CreditReport from "@/pages/admin/credit-report";
import SelectUserRole from "@/pages/select-user-role";
import DemoImages from "@/pages/demo-images";
import MainLayout from "@/components/layout/main-layout";
import { AuthProvider } from "@/components/auth/auth-provider";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/evaluation" component={Evaluation} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/history" component={History} />
      <Route path="/support" component={Support} />
      <Route path="/credits" component={Credits} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/admin/credit-report" component={CreditReport} />
      <Route path="/manager" component={ManagerDashboard} />
      <Route path="/select-role" component={SelectUserRole} />
      <Route path="/demo-images" component={DemoImages} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <MainLayout>
            <Router />
            <Toaster />
          </MainLayout>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
