import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useAuth } from "@/components/auth/auth-provider";
import { 
  Camera, 
  BarChart3, 
  Check, 
  FileText,
  ArrowRight
} from "lucide-react";

export default function Home() {
  const { isAuthenticated, openLoginModal } = useAuth();

  return (
    <div id="home-page" className="page">
      {/* Hero Section */}
      <div className="bg-primary-600">
        <div className="max-w-7xl mx-auto py-12 px-4 sm:py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">
              <span className="block">Evaluate Your Trade-In Value</span>
              <span className="block text-accent-500">Quick. Accurate. Simple.</span>
            </h1>
            <p className="mt-3 text-xl text-white opacity-90 sm:mt-4">
              Get fair trade-in evaluations in minutes, not days. Capture, upload, and receive accurate valuations backed by real-time market data.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row sm:justify-center sm:space-x-3 space-y-3 sm:space-y-0">
              <Link href="/evaluation">
                <Button 
                  variant="secondary" 
                  className="bg-white text-primary-600 hover:bg-gray-50"
                  size="lg"
                >
                  Start Evaluation
                </Button>
              </Link>
              {!isAuthenticated && (
                <Button 
                  onClick={openLoginModal}
                  className="bg-secondary-600 hover:bg-secondary-700"
                  size="lg"
                >
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="lg:text-center">
            <h2 className="text-base text-primary-600 font-semibold tracking-wide uppercase">How It Works</h2>
            <p className="mt-2 text-3xl leading-8 font-extrabold tracking-tight text-gray-900 sm:text-4xl">
              Simple 4-Step Process
            </p>
            <p className="mt-4 max-w-2xl text-xl text-gray-500 lg:mx-auto">
              Our platform streamlines trade-in evaluations with cutting-edge technology and expert analysis.
            </p>
          </div>

          <div className="mt-10">
            <dl className="space-y-10 md:space-y-0 md:grid md:grid-cols-2 md:gap-x-8 md:gap-y-10">
              <div className="relative">
                <dt>
                  <div className="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-600 text-white">
                    <Camera className="h-6 w-6" />
                  </div>
                  <p className="ml-16 text-lg leading-6 font-medium text-gray-900">Capture or Upload</p>
                </dt>
                <dd className="mt-2 ml-16 text-base text-gray-500">
                  Take photos of your item or upload existing images. Our system processes all relevant details.
                </dd>
              </div>

              <div className="relative">
                <dt>
                  <div className="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-600 text-white">
                    <BarChart3 className="h-6 w-6" />
                  </div>
                  <p className="ml-16 text-lg leading-6 font-medium text-gray-900">Automated Analysis</p>
                </dt>
                <dd className="mt-2 ml-16 text-base text-gray-500">
                  Our AI system extracts key data points and compares with current market values.
                </dd>
              </div>

              <div className="relative">
                <dt>
                  <div className="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-600 text-white">
                    <Check className="h-6 w-6" />
                  </div>
                  <p className="ml-16 text-lg leading-6 font-medium text-gray-900">Confirm Features</p>
                </dt>
                <dd className="mt-2 ml-16 text-base text-gray-500">
                  Verify the item's specifications and condition to ensure accurate valuation.
                </dd>
              </div>

              <div className="relative">
                <dt>
                  <div className="absolute flex items-center justify-center h-12 w-12 rounded-md bg-primary-600 text-white">
                    <FileText className="h-6 w-6" />
                  </div>
                  <p className="ml-16 text-lg leading-6 font-medium text-gray-900">Instant Valuation</p>
                </dt>
                <dd className="mt-2 ml-16 text-base text-gray-500">
                  Receive your trade-in evaluation instantly with a detailed breakdown and official documentation.
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-12 text-center">
            <Link href="/evaluation">
              <Button className="inline-flex items-center">
                Get Started Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
