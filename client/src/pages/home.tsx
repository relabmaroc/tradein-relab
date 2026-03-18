import { Button } from "@/components/ui/button";
import { Link, Redirect } from "wouter";
import { useAuth } from "@/components/auth/auth-provider";
import { 
  Camera, 
  BarChart3, 
  Check, 
  FileText,
  ArrowRight,
  Smartphone,
  Laptop,
  Tablet,
  Clock
} from "lucide-react";

export default function Home() {
  const { isAuthenticated, user, openLoginModal } = useAuth();

  if (isAuthenticated && (user?.role === "manager" || user?.role === "store_manager")) {
    return <Redirect to="/manager/reporting" />;
  }

  return (
    <div id="home-page" className="page">
      {/* Hero Section with gradient background */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500 relative overflow-hidden">
        {/* Abstract shapes for visual interest */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10">
          <div className="absolute -top-40 -left-40 w-80 h-80 bg-white rounded-full"></div>
          <div className="absolute top-60 right-20 w-64 h-64 bg-white rounded-full"></div>
          <div className="absolute bottom-10 left-1/3 w-40 h-40 bg-white rounded-full"></div>
        </div>
        
        <div className="max-w-7xl mx-auto py-16 px-4 sm:py-24 sm:px-6 lg:px-8 lg:py-28 relative z-10">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl font-extrabold text-white sm:text-5xl lg:text-6xl">
              <span className="block">Evaluate Your Trade-In Value</span>
              <span className="block mt-2 bg-clip-text text-transparent bg-gradient-to-r from-white to-blue-200">
                <span>Quick.</span>{" "}
                <span>Accurate.</span>{" "}
                <span>Simple.</span>
              </span>
            </h1>
            <p className="mt-6 text-xl text-white opacity-90 sm:text-2xl max-w-3xl mx-auto">
              Get fair trade-in evaluations in minutes, not days. Capture, upload, and receive accurate valuations backed by real-time market data.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row sm:justify-center sm:space-x-4 space-y-4 sm:space-y-0">
              <Link href="/evaluation">
                <Button 
                  variant="secondary" 
                  className="bg-white text-blue-600 hover:bg-gray-50 text-lg font-semibold px-8 py-6 h-auto shadow-lg hover:shadow-xl transition-all"
                  size="lg"
                >
                  Start Evaluation
                </Button>
              </Link>
              {!isAuthenticated && (
                <>
                  <Link href="/pricing">
                    <Button 
                      variant="outline"
                      className="bg-transparent border-2 border-white text-white hover:bg-white hover:text-blue-600 text-lg font-semibold px-8 py-6 h-auto shadow-lg hover:shadow-xl transition-all"
                      size="lg"
                    >
                      Voir les tarifs
                    </Button>
                  </Link>
                  <Link href="/auth?tab=register">
                    <Button 
                      className="bg-blue-800 hover:bg-blue-900 text-white text-lg font-semibold px-8 py-6 h-auto shadow-lg hover:shadow-xl transition-all"
                      size="lg"
                    >
                      Sign In
                    </Button>
                  </Link>
                </>
              )}
              {isAuthenticated && (
                <Link href="/admin/mid?tab=tests">
                  <Button 
                    className="bg-green-600 hover:bg-green-700 text-white text-lg font-semibold px-8 py-6 h-auto shadow-lg hover:shadow-xl transition-all"
                    size="lg"
                  >
                    Configurer les Tests
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Devices Section */}
      <div className="bg-gray-50 py-8 lg:py-16 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-gray-900">Evaluate Any Device</h2>
            <p className="mt-2 text-lg text-gray-600">We support all major devices from leading manufacturers</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-all border border-gray-100">
              <div className="w-14 h-14 bg-blue-100 rounded-lg flex items-center justify-center mb-4 mx-auto">
                <Smartphone className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-center">Smartphones</h3>
              <p className="text-gray-600 text-center mt-2">iPhones, Galaxy, Pixel and more</p>
            </div>
            
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-all border border-gray-100">
              <div className="w-14 h-14 bg-blue-100 rounded-lg flex items-center justify-center mb-4 mx-auto">
                <Laptop className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-center">Laptops</h3>
              <p className="text-gray-600 text-center mt-2">MacBooks, ThinkPads, Dell XPS and more</p>
            </div>
            
            <div className="bg-white rounded-xl p-6 shadow-md hover:shadow-lg transition-all border border-gray-100">
              <div className="w-14 h-14 bg-blue-100 rounded-lg flex items-center justify-center mb-4 mx-auto">
                <Tablet className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold text-center">Tablets</h3>
              <p className="text-gray-600 text-center mt-2">iPads, Galaxy Tabs, Surface and more</p>
            </div>
          </div>
        </div>
      </div>

      {/* Process Section with alternating colors */}
      <div className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:text-center mb-12">
            <h2 className="text-base text-blue-600 font-semibold tracking-wide uppercase">How It Works</h2>
            <p className="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
              Simple 4-Step Process
            </p>
            <p className="mt-4 max-w-2xl text-xl text-gray-500 lg:mx-auto">
              Our platform streamlines trade-in evaluations with cutting-edge technology and expert analysis.
            </p>
          </div>

          <div className="mt-16 space-y-16">
            {/* Step 1 */}
            <div className="flex flex-col lg:flex-row items-center">
              <div className="lg:w-1/2 lg:pr-12 mb-8 lg:mb-0">
                <div className="bg-blue-100 text-blue-600 rounded-full w-12 h-12 flex items-center justify-center mb-4">
                  <span className="font-bold text-lg">1</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Capture or Upload</h3>
                <p className="text-lg text-gray-600">
                  Take clear photos of your device or upload existing images. Our system automatically 
                  processes the images to extract device details like model, serial number, and specifications.
                </p>
              </div>
              <div className="lg:w-1/2 bg-blue-50 p-6 rounded-xl shadow-md">
                <div className="bg-white rounded-lg p-4 shadow-inner flex items-center justify-center">
                  <Camera className="h-24 w-24 text-blue-600" />
                </div>
              </div>
            </div>
            
            {/* Step 2 */}
            <div className="flex flex-col lg:flex-row-reverse items-center">
              <div className="lg:w-1/2 lg:pl-12 mb-8 lg:mb-0">
                <div className="bg-blue-100 text-blue-600 rounded-full w-12 h-12 flex items-center justify-center mb-4">
                  <span className="font-bold text-lg">2</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Automated Analysis</h3>
                <p className="text-lg text-gray-600">
                  Our advanced AI system analyzes the device information and compares it with our extensive 
                  database of current market values to generate an initial valuation range.
                </p>
              </div>
              <div className="lg:w-1/2 bg-blue-50 p-6 rounded-xl shadow-md">
                <div className="bg-white rounded-lg p-4 shadow-inner flex items-center justify-center">
                  <BarChart3 className="h-24 w-24 text-blue-600" />
                </div>
              </div>
            </div>
            
            {/* Step 3 */}
            <div className="flex flex-col lg:flex-row items-center">
              <div className="lg:w-1/2 lg:pr-12 mb-8 lg:mb-0">
                <div className="bg-blue-100 text-blue-600 rounded-full w-12 h-12 flex items-center justify-center mb-4">
                  <span className="font-bold text-lg">3</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Confirm Features</h3>
                <p className="text-lg text-gray-600">
                  Verify your device's specifications and condition through our interactive checklist 
                  to ensure we have all the right information for an accurate valuation.
                </p>
              </div>
              <div className="lg:w-1/2 bg-blue-50 p-6 rounded-xl shadow-md">
                <div className="bg-white rounded-lg p-4 shadow-inner flex items-center justify-center">
                  <Check className="h-24 w-24 text-blue-600" />
                </div>
              </div>
            </div>
            
            {/* Step 4 */}
            <div className="flex flex-col lg:flex-row-reverse items-center">
              <div className="lg:w-1/2 lg:pl-12 mb-8 lg:mb-0">
                <div className="bg-blue-100 text-blue-600 rounded-full w-12 h-12 flex items-center justify-center mb-4">
                  <span className="font-bold text-lg">4</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-3">Instant Valuation</h3>
                <p className="text-lg text-gray-600">
                  Receive your final trade-in offer instantly, complete with a detailed breakdown of 
                  valuation factors and official documentation you can download and print.
                </p>
              </div>
              <div className="lg:w-1/2 bg-blue-50 p-6 rounded-xl shadow-md">
                <div className="bg-white rounded-lg p-4 shadow-inner flex items-center justify-center">
                  <FileText className="h-24 w-24 text-blue-600" />
                </div>
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="mt-20 bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-10 text-center shadow-lg">
            <h3 className="text-2xl font-bold text-white mb-4">Ready to get started?</h3>
            <p className="text-white text-lg opacity-90 mb-8 max-w-3xl mx-auto">
              Getting your trade-in evaluation takes just a few minutes. Start now and find out how much your device is worth!
            </p>
            <Link href="/evaluation">
              <Button 
                className="bg-white text-blue-700 hover:bg-gray-100 text-lg font-semibold px-8 py-6 h-auto inline-flex items-center"
              >
                Start Your Evaluation
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
