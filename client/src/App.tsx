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
import SupportSlack from "@/pages/support-slack";
import SupportTawk from "@/pages/support-tawk";
import Credits from "@/pages/credits";
import Profile from "@/pages/profile";
import AdminDashboard from "@/pages/admin/admin-dashboard";
import MidAdminDashboard from "@/pages/admin/mid-admin-dashboard";
import ManagerDashboard from "@/pages/admin/manager-dashboard";
import GlobalAdminDashboard from "@/pages/admin/global-admin-dashboard";
import CreditReport from "@/pages/admin/credit-report";

import PricingManagement from "@/pages/admin/pricing-management";
import PricingParameters from "@/pages/admin/pricing-parameters";
import PricingRules from "@/pages/admin/pricing-rules";
import MarketKpiPage from "@/pages/market-kpi-page";
import PriceConfigPage from "@/pages/price-config-page";
import PromptConfig from "@/pages/admin/prompt-config";
import UsersManagement from "@/pages/admin/users-management";
import BrandsManagement from "@/pages/admin/brands-management";
import ShopsManagement from "@/pages/admin/shops-management";
import BrandManagerDashboard from "@/pages/brand-manager-dashboard";
import ManagerReportingDashboard from "@/pages/manager-reporting-dashboard";
import ComponentsManagement from "@/pages/admin/components-management";
import AdminSettings from "@/pages/admin/admin-settings";
import QuickEstimate from "@/pages/quick-estimate";
import RepairsPage from "@/pages/RepairsPage";
import EstimationList from "@/pages/admin/estimation-list";
import EstimationValidation from "@/pages/admin/estimation-validation";
import ValidationConfig from "@/pages/admin/validation-config";
import CommercialEstimations from "@/pages/commercial-estimations";



import SelectUserRole from "@/pages/select-user-role";
import DemoImages from "@/pages/demo-images";
import CameraGrading from "@/pages/camera-grading";
import CameraGradingSimple from "@/pages/camera-grading-simple";
import CameraPreview from "@/pages/camera-preview";
import CameraSmart from "@/pages/camera-smart";
import UploadTest from "@/pages/upload-test";
import ABTest from "@/pages/ab-test";
import UploadOnly from "@/pages/upload-only";
import UploadOnly2 from "@/pages/upload-only2";
import UploadOnly3 from "@/pages/upload-only3";
import ScreenAnalyzer from "@/pages/screen-analyzer";
import BackAnalyzer from "@/pages/back-analyzer";
import CustomAnalyzer from "@/pages/custom-analyzer";
import ScreenGrade from "@/pages/screen-grade";
import ScoreComparison from "@/pages/score-comparison";
import TestGemini from "@/pages/test-gemini";
import TestGeminiPrompt from "@/pages/test-gemini-prompt";
import TestPricing from "@/pages/test-pricing";

import PricingTest from "@/pages/pricing-test";
import SupportTickets from "@/pages/support/tickets";
import TicketDetail from "@/pages/support/ticketDetail";
import ChatSupport from "@/pages/support/chat";
import TradeInDetail from "@/pages/trade-in-detail";
import Pricing from "@/pages/pricing";
import SelectPlan from "@/pages/select-plan";
import SubscriptionSuccess from "@/pages/subscription-success";
import SubscriptionCancel from "@/pages/subscription-cancel";
import MainLayout from "@/components/layout/main-layout";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { SubscriptionProtectedRoute } from "@/components/auth/subscription-protected-route";
import { RoleProtectedRoute } from "@/components/auth/role-protected-route";
import Auth from "@/pages/auth";
import SetupPassword from "@/pages/setup-password";

function Router() {
  return (
    <Switch>
      {/* Routes publiques */}
      <Route path="/" component={Home} />
      <Route path="/auth" component={Auth} />
      <Route path="/setup-password" component={SetupPassword} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/test-gemini" component={TestGemini} />
      <Route path="/test-gemini-prompt" component={TestGeminiPrompt} />
      <Route path="/custom-analyzer" component={CustomAnalyzer} />
      <Route path="/test-pricing" component={TestPricing} />
      <Route path="/pricing-test" component={PricingTest} />

      {/* Routes d'abonnement */}
      <ProtectedRoute path="/select-plan" component={SelectPlan} />
      <ProtectedRoute path="/subscription/success" component={SubscriptionSuccess} />
      <ProtectedRoute path="/subscription/cancel" component={SubscriptionCancel} />
      
      {/* Route reporting brand_manager */}
      <ProtectedRoute path="/brand-manager/reporting" component={BrandManagerDashboard} />

      {/* Route reporting manager */}
      <ProtectedRoute path="/manager/reporting" component={ManagerReportingDashboard} />

      {/* Routes protégées (utilisateur connecté + abonnement actif) */}
      <SubscriptionProtectedRoute path="/evaluation" component={Evaluation} />
      <SubscriptionProtectedRoute path="/dashboard" component={Dashboard} />
      <SubscriptionProtectedRoute path="/quick-estimate" component={QuickEstimate} />
      <SubscriptionProtectedRoute path="/trade-ins" component={History} />
      <SubscriptionProtectedRoute path="/trade-in/:id" component={TradeInDetail} />
      <SubscriptionProtectedRoute path="/history" component={History} />
      <ProtectedRoute path="/support" component={Support} />
      <ProtectedRoute path="/support/tickets" component={SupportTickets} />
      <ProtectedRoute path="/support/tickets/:id" component={TicketDetail} />
      <ProtectedRoute path="/support/chat" component={ChatSupport} />
      <ProtectedRoute path="/support/slack" component={SupportSlack} />
      <ProtectedRoute path="/support/tawk" component={SupportTawk} />
      <ProtectedRoute path="/credits" component={Credits} />
      <ProtectedRoute path="/select-role" component={SelectUserRole} />
      <ProtectedRoute path="/demo-images" component={DemoImages} />
      <ProtectedRoute path="/camera-grading" component={CameraGrading} />
      <ProtectedRoute path="/camera-grading-simple" component={CameraGradingSimple} />
      <Route path="/camera-simple" component={CameraGradingSimple} />
      <Route path="/camera-preview" component={CameraPreview} />
      <Route path="/camera-smart" component={CameraSmart} />
      <Route path="/upload-test" component={UploadTest} />
      <Route path="/upload-only" component={UploadOnly} />
      <Route path="/upload-only2" component={UploadOnly2} />
      <Route path="/upload-only3" component={UploadOnly3} />
      <Route path="/ab-test" component={ABTest} />
      <Route path="/score-comparison" component={ScoreComparison} />
      <Route path="/screen-analyzer" component={ScreenAnalyzer} />
      <Route path="/back-analyzer" component={BackAnalyzer} />
      <Route path="/screen-grade" component={ScreenGrade} />
      <ProtectedRoute path="/notifications" component={Dashboard} />
      <ProtectedRoute path="/profile" component={Profile} />
      
      {/* Route super admin (global_admin) */}
      <RoleProtectedRoute 
        path="/global-admin" 
        component={GlobalAdminDashboard} 
        roles={["global_admin"]} 
      />
      
      {/* Routes administrateurs (admin complet) */}
      <RoleProtectedRoute 
        path="/admin" 
        component={AdminDashboard} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/boutiques" 
        component={ShopsManagement} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/credit-report" 
        component={CreditReport} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/trade-ins" 
        component={AdminDashboard} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/credits" 
        component={CreditReport} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/pricing" 
        component={PricingManagement} 
        roles={["admin", "mid_admin"]} 
      />

      <RoleProtectedRoute 
        path="/admin/market-kpi" 
        component={MarketKpiPage} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/market-kpi" 
        component={MarketKpiPage} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/price-config" 
        component={PriceConfigPage} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/prompt-config" 
        component={PromptConfig} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/pricing-parameters" 
        component={PricingParameters} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/pricing-rules" 
        component={PricingRules} 
        roles={["admin", "mid_admin"]} 
      />

      <RoleProtectedRoute 
        path="/admin/users-management" 
        component={UsersManagement} 
        roles={["admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/brands" 
        component={BrandsManagement} 
        roles={["admin", "global_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/components" 
        component={ComponentsManagement} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/settings" 
        component={AdminSettings} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/repairs" 
        component={RepairsPage} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/estimations" 
        component={EstimationList} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/estimations/:id" 
        component={EstimationValidation} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/config/validation" 
        component={ValidationConfig} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/admin/reports" 
        component={AdminDashboard} 
        roles={["admin"]} 
      />
      
      {/* Routes administrateurs intermédiaires */}
      <RoleProtectedRoute 
        path="/admin/mid" 
        component={MidAdminDashboard} 
        roles={["admin", "mid_admin"]} 
      />

      
      {/* Routes managers */}
      <RoleProtectedRoute 
        path="/manager" 
        component={ManagerDashboard} 
        roles={["admin", "mid_admin"]} 
      />
      <RoleProtectedRoute 
        path="/manager/pricing" 
        component={PricingManagement} 
        roles={["admin", "mid_admin"]} 
      />
      
      {/* Routes commerciaux */}
      <RoleProtectedRoute 
        path="/commercial/estimations" 
        component={CommercialEstimations} 
        roles={["commercial"]} 
      />
      
      {/* Route par défaut */}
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
