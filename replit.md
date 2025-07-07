# Trade-In Evaluation Platform

## Overview
This is a comprehensive smartphone trade-in evaluation platform that leverages AI-powered image analysis to assess device condition. The system provides multi-tier user access (Client, Manager, Admin) and integrates multiple AI services for accurate device evaluation and pricing management.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **Build Tool**: Vite
- **State Management**: TanStack Query for server state
- **UI Library**: Radix UI components for accessibility

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Session-based with secure cookies
- **File Handling**: Multer for image uploads with temporary storage

### AI Services Integration
- **Primary**: OpenAI GPT-4 Vision for detailed image analysis
- **Secondary**: Google Gemini for alternative analysis
- **Fallback**: Google Cloud Vision API
- **A/B Testing**: Built-in service for comparing AI model performance

## Key Components

### Image Analysis System
- **Multi-Model Support**: OpenAI, Gemini, and Google Vision APIs
- **Part-Specific Analysis**: Screen, back, sides, bottom evaluation
- **Damage Detection**: Scratches, cracks, discoloration, oxidation
- **Material Identification**: Glass, aluminum, titanium recognition
- **Grading System**: A-D scale with detailed justification

### Authentication & Authorization
- **Three-Tier Access**: Client (basic), Manager (reports), Admin (full access)
- **Session Management**: Secure cookie-based authentication
- **Role-Based Routing**: Frontend route protection by user role

### File Management
- **Upload Handling**: Temporary storage in `/tmp/tradein-uploads/`
- **Image Processing**: Support for JPEG, PNG formats
- **Analysis Caching**: Results stored in `/temp/analysis/` directory

### Database Schema
- **Users**: Authentication and role management
- **Evaluations**: Device assessment records
- **Pricing**: Dynamic pricing based on device condition
- **Analysis Results**: AI model outputs and comparisons

## Data Flow

1. **Image Upload**: Client uploads device photos via multipart form
2. **AI Analysis**: Multiple AI services analyze images in parallel
3. **Result Processing**: Scores normalized and stored with metadata
4. **Grade Assignment**: A-D grades based on damage assessment
5. **Price Calculation**: Dynamic pricing based on condition and market data
6. **Report Generation**: Comprehensive evaluation reports for different user tiers

## External Dependencies

### AI Services
- **OpenAI API**: Primary vision analysis (GPT-4 Vision)
- **Google Gemini**: Alternative analysis engine
- **Google Cloud Vision**: Fallback service for basic detection

### Third-Party Integrations
- **Apple Serial Service**: Device information lookup
- **Stripe**: Payment processing (configured but not active)
- **SendGrid**: Email notifications
- **Slack**: Team notifications

### Development Tools
- **Drizzle**: Database ORM and migrations
- **Sharp**: Image processing and optimization
- **Axios**: HTTP client for external APIs

## Deployment Strategy

### Environment Configuration
- **Development**: Local setup with environment variables
- **Production**: Replit deployment with autoscale target
- **Database**: PostgreSQL 16 with connection pooling

### Build Process
1. **Frontend**: Vite builds React app to `dist/public/`
2. **Backend**: ESBuild bundles server code to `dist/`
3. **Assets**: Static files served from build directory

### Scaling Considerations
- **Stateless Design**: Session data in database for horizontal scaling
- **File Storage**: Temporary files cleaned up after processing
- **API Rate Limits**: Built-in throttling for AI service calls

## Recent Changes
- **July 7, 2025**: Fixed critical pricing update bug in device pricing management
  - RESOLVED: Device pricing modifications not persisting correctly in database
  - CORRECTED: Storage upcharges returning to old values after manual updates
  - FIXED: iPhone 14 128GB pricing now correctly shows 400€ + 120€ = 520€ instead of 400€ + 750€ = 1650€
  - ENHANCED: Added comprehensive logging for pricing update operations
  - VALIDATED: Quick estimate feature now uses accurate pricing data from admin interface
  - INTEGRATION: Complete synchronization between /admin/pricing modifications and estimation calculations
  - STATUS: All pricing operations working correctly with real-time data consistency
- **June 17, 2025**: Implemented selective recommendation creation based on price reductions
  - MODIFIED: generateMarketKpiRecommendations to only create recommendations when there's a significant price decrease
  - LOGIC: Recommendations now only created when price difference is ≥1€ or ≥1% reduction from current price
  - ENHANCED: Detailed price analysis logging to track actual vs recommended prices
  - IMPROVED: More targeted recommendations focusing on actionable price adjustments
  - STATUS: System now generates recommendations only for products requiring price reductions
- **June 17, 2025**: Implemented conditional display for recommendations section
  - MODIFIED: Market KPI page to show recommendations section only when recommendations exist
  - ENHANCED: Cleaner interface without empty recommendation tables
  - IMPROVED: User experience by hiding sections until relevant data is available
- **June 17, 2025**: Implemented recommendation preservation during file uploads
  - MODIFIED: generateMarketKpiRecommendations method to check for existing recommendations before creating new ones
  - LOGIC: System now preserves approved and pending recommendations when uploading new market data files
  - BEHAVIOR: Only rejected recommendations are replaced with new calculations
  - PREVENTS: Loss of user decisions (approved/rejected status) during data updates
  - ENHANCED: Better workflow continuity for users managing pricing recommendations
  - STATUS: Recommendations persist across multiple file uploads while maintaining data freshness
- **June 17, 2025**: Implemented automatic price updates upon KPI recommendation approval
  - CREATED: Automatic price synchronization between Market KPI recommendations and "Gestion Prix Appareils"
  - BACKEND: Enhanced PATCH /api/market-kpi/recommendations/:id route with automatic pricing updates
  - LOGIC: When KPI recommendation is approved, system automatically updates corresponding device price in pricing management
  - FEATURES: Finds existing device pricing by brand/model match or creates new pricing entry if none exists
  - INTEGRATION: Complete workflow from recommendation approval to immediate price application in device management
  - TESTED: iPhone 14 recommendation approval (568.40€) successfully updates device pricing automatically
  - STATUS: Full end-to-end automatic pricing workflow operational
- **June 17, 2025**: Removed automatic margin deduction from KPI-based pricing calculations
  - REMOVED: Automatic 30% profit margin deduction from recommended buyback prices
  - UPDATED: Price calculation now starts from resale price without margin reduction
  - REFINED: System applies only aging penalties (2-20%) and overstock discounts (15% for ratio >4)
  - ENHANCED: More realistic pricing recommendations based purely on stock risk factors
  - TESTED: iPhone 14 now correctly calculates 580€ → 568.40€ (-2% for 35-day aging) instead of 397.88€
- **June 17, 2025**: Resolved Market KPI data display issues and blank page errors
  - FIXED: Critical blank page error when uploading files due to undefined values calling .toFixed()
  - CORRECTED: Market data linking in recommendations table (modèle, capacité, taux de rotation, âge stock)
  - ENHANCED: Added null safety checks for all statistical calculations and display functions
  - UPDATED: PriceRecommendation interface to include marketDataId for proper data relationships
  - IMPLEMENTED: Helper function getMarketDataForRecommendation() to link recommendations with market data
  - RESOLVED: TypeScript errors and JSX syntax issues in table structure
  - TESTED: Complete workflow from data upload to recommendation generation and approval/rejection
- **June 17, 2025**: Restructured Market KPI page with new two-tab layout
  - RESTRUCTURED: Market KPI page with "Upload & Recommandations IA" and "Configuration" tabs
  - CREATED: Dynamic recommendations table with model, capacity, sell-through rate, stock age, current price, recommended price, and justification columns
  - IMPLEMENTED: Approve/Reject buttons for each recommendation with real-time status updates
  - ENHANCED: Recommendations now generate automatically based on uploaded data and configuration rules
  - IMPROVED: User interface with better data visualization and workflow management
- **June 17, 2025**: Removed inventory page and navigation links as requested
  - REMOVED: Inventory page (/admin/inventory) and associated component file
  - REMOVED: Inventory navigation links from header menu (desktop and mobile)
  - REMOVED: Inventory route from App.tsx routing configuration
  - UPDATED: Navigation menu to exclude inventory access for all user roles
  - CLEANED: Codebase to remove all references to inventory management interface
- **June 17, 2025**: Updated UI terminology in Market KPI interface
  - REPLACED: "Pression stock" with "Taux de rotation" throughout the interface
  - REPLACED: "Données de marché" with "Recommandation IA" in all UI elements
  - UPDATED: Tab navigation labels and card titles to reflect new terminology
  - UPDATED: File download template name to "template_recommandations_ia"
  - ENHANCED: User experience with consistent French terminology aligned to business requirements
- **June 17, 2025**: Implemented Dynamic Discount Configuration Interface
  - REPLACED: "Recommandations" tab with "Configuration" tab in market-kpi page
  - CREATED: ConfigurationSection component with dynamic discount tables
  - FEATURES: Two separate configuration tables for sell-through rate and stock aging discounts
  - UI COMPONENTS: Interactive tables with add/remove functionality for discount rules
  - CONFIGURATION: Sell-through rate rules (e.g., below 60% = 5% discount) and stock aging rules (e.g., below 60 days = configurable discount)
  - INTERFACE: Real-time rule addition/removal with input validation and summary display
  - DISPLAY: Visual summary of active discount rules with clear formatting and color coding
  - STATUS: Ready for backend integration to persist configuration changes
- **June 17, 2025**: Completed Dynamic Price Configuration System Implementation
  - CREATED: Complete PriceConfigRule schema and storage methods for dynamic price adjustments
  - BACKEND: Full API implementation with 5 new routes (/api/price-config/*)
  - FRONTEND: New PriceConfigPage with rule management, statistics dashboard, and configuration interface
  - DATABASE: Added PriceConfigRules table with fields for sell_through_rate and days_in_stock conditions
  - NAVIGATION: Added "Config Prix Dynamique" link to admin menu for easy access
  - FEATURES: Create/edit/delete rules, priority-based rule application, automatic price adjustment calculations
  - CALCULATIONS: Rules applied based on sell_through_rate ranges and days_in_stock thresholds with adjustment factors
  - INTEGRATION: Complete end-to-end system from rule configuration to automatic price recommendations
  - STATUS: Ready for production use with real market data and dynamic pricing rules
- **June 17, 2025**: Implemented Market KPI-based Price Recommendation System
  - CREATED: Complete market-kpi-service.ts with automatic KPI calculations (Stock Pressure Ratio, Aging Penalty)
  - BACKEND: Full API implementation with 7 new routes (/api/market-kpi/*)
  - FRONTEND: New MarketKpiPage with Excel upload, statistics dashboard, and recommendation management
  - DATABASE: Added MarketData, KpiConfig, and PriceRecommendations tables with proper schemas
  - NAVIGATION: Added "KPI Marché" link to admin menu for easy access
  - FEATURES: Excel template download, automatic buyback price calculation, approve/reject workflow
  - CALCULATIONS: Stock pressure ratio (quantity/sell_through_rate), aging penalty for devices >30 days
  - INTEGRATION: Complete end-to-end system from Excel data upload to price recommendations
  - STATUS: Ready for testing with real market data
- **June 16, 2025**: Complete restoration of inventory and recommendations system
  - RESTORED: Full inventory management functionality with Excel upload capabilities
  - CREATED: Complete inventory-service.ts with dual pricing recommendation engines
  - BACKEND: All API routes implemented (/api/inventory, /api/recommendations)
  - FRONTEND: Full inventory management interface with data tables and statistics
  - NAVIGATION: Added inventory link to admin menu for easy access
  - FEATURES: Upload Excel files, generate coefficient/dynamic recommendations, approve/reject pricing
  - DUAL SYSTEMS: Both legacy coefficient-based and modern dynamic parameter-based pricing working
  - INTEGRATION: Complete end-to-end functionality from Excel upload to price application
  - STATUS: Ready for testing and production use
- **June 16, 2025**: Successfully implemented dual pricing system (Excel configuration only)
  - Restored coefficient-based pricing system (legacy) from yesterday's working state
  - Created new dynamic pricing service with configurable parameters
  - Implemented clean route architecture to avoid type conflicts
  - Added real-time configuration updates for dynamic pricing
  - Removed all JSON file dependencies - Excel configuration only for dynamic system
  - Both systems now work in parallel: legacy static coefficients and dynamic Excel-based pricing
  - Dynamic system includes: rotation impact (5-20%), condition multipliers, channel adjustments, aging factors, battery health adjustments
  - All API endpoints tested and working: upload inventory, generate recommendations (both types), approve/reject, configure pricing
  - Legacy system now uses hardcoded default coefficients (no JSON files)
- **June 16, 2025**: Implemented advanced grade type system
  - Added "Type de grade" system with two distinct categories: "Grade Écran" and "Grade Coque"
  - Database migration adding type column to grade_discounts table with NOT NULL constraint
  - Created unique index on (type, grade) combination to prevent duplicate grade-type pairs
  - Populated database with complete grade sets for both screen and case evaluations
  - Updated frontend with new "Type de grade" column and Select component for editing
  - Enhanced backend pricing service to handle grade type differentiation
  - All grade operations now support type-specific pricing calculations
- **June 16, 2025**: Fixed manual price editing functionality
  - Resolved "impossible de mettre à jour le prix" error in frontend price editing
  - Corrected frontend-backend price update communication issues
  - Improved updateDevicePricingById method with better error handling and data validation
  - Separated base price from storage upcharges in the UI for clearer pricing structure
  - Updated table headers to show "Prix de base" and storage supplements (+64GB, +128GB, etc.)
  - Manual price editing now works correctly with proper database persistence and UI refresh
- **June 16, 2025**: Fixed data table update issues after file uploads
  - Resolved schema compatibility problems between old and new repair cost formats
  - Implemented page reload strategy for reliable data refresh after uploads
  - Added missing deleteDevicePricing method for complete CRUD operations
  - Updated repair cost seed data to use standardized French categories (Écran, Batterie, Vitre arrière, etc.)
  - Simplified upload process to eliminate cache invalidation complexity
- **June 16, 2025**: Fixed data persistence and UI refresh issues
  - Implemented proper TanStack Query mutations for device pricing updates
  - Added automatic cache invalidation after database operations
  - Corrected manual edit functionality with immediate UI updates
  - Enhanced upload button with loading states and visual feedback
  - All pricing operations now properly persist to database and refresh UI
- **June 16, 2025**: Completed file import functionality fixes
  - Fixed missing pricing service methods (updateDevicePricing, getAllDevicePricing, getAllRepairCosts, getAllGradeDiscounts)
  - Resolved database schema conflicts by storing storage data in storageUpcharges field temporarily
  - Corrected upload route variable references (result → results) 
  - Excel file processing now works correctly for device pricing, repair costs, and grade discounts
  - Maintained 15 French repair categories support (Écran, Batterie, Connecteur de charge, etc.)
- **June 16, 2025**: Fixed duplicate navigation menu issue
  - Identified double MainLayout wrapping in App.tsx and PricingManagement component
  - Removed MainLayout wrapper from individual pages since App.tsx provides global layout
  - Simplified layout architecture to prevent menu duplication
  - Preserved all 15 repair cost management columns in pricing system
- **June 16, 2025**: Initial setup

## User Preferences
Preferred communication style: Simple, everyday language.