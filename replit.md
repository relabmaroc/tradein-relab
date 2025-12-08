# Trade-In Evaluation Platform

## Overview
This platform is a comprehensive smartphone trade-in evaluation system with **multi-tenant SaaS architecture**. It uses AI-powered image analysis to assess device condition and provides hierarchical user access (Commercial, Manager, Admin, Global Admin) with subscription-based access control. The core purpose is to facilitate accurate device evaluation, dynamic pricing management, and multi-shop operations, leveraging multiple AI services for enhanced accuracy.

## User Preferences
Preferred communication style: Simple, everyday language.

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
- **Authentication**: Session-based with PostgreSQL session store (connect-pg-simple)
- **File Handling**: Multer for image uploads with temporary storage

### AI Services Integration
- **Multi-Model Support**: OpenAI GPT-4 Vision, Google Gemini, and Google Cloud Vision API
- **A/B Testing**: Built-in service for comparing AI model performance

### Key Features & Design Decisions
- **Image Analysis**: Part-specific analysis (screen, back, sides, bottom) for damage detection (scratches, cracks, discoloration, oxidation) and material identification. Includes an A-D grading system with justification.
- **Authentication & Authorization**: Three-tier access (Client, Manager, Admin) with secure cookie-based session management and role-based routing.
- **File Management**: Temporary storage of uploaded images and analysis results, supporting JPEG and PNG formats.
- **Database Schema**: Designed for users, evaluations, dynamic pricing, and AI analysis results.
- **Data Flow**: Streamlined process from image upload to AI analysis, result processing, grade assignment, dynamic price calculation, and comprehensive report generation.
- **Pricing System**: Implements both coefficient-based and dynamic parameter-based pricing, with automatic price updates based on Market KPI recommendations and configurable dynamic discount rules. Includes advanced grade type system for screen and case evaluations.
- **Market KPI System**: Facilitates Excel upload for market data, automatic KPI calculations (Stock Pressure Ratio, Aging Penalty), and AI-driven price recommendations with approval/rejection workflow.
- **Estimation Validation Workflow**: Manual admin approval system where admins review and validate estimations before clients see final prices. Supports three states: pending (awaiting validation), validated (approved), and revision (requires client to resubmit). Includes Slack notifications with admin links and in-app status messages for clients.
- **Contract Generation & Signing**: Dynamic PDF generation with customer and buyer information, device details, pricing, and signatures. Supports complete signing workflow with manual finalization.
- **Test Configuration Persistence**: All device evaluation test configurations (completed tests, skipped tests, results) are automatically saved per user and restored on next session.

## Recent Changes (December 8, 2025)

### Conditional Price System & Contract Blocking
- **Problem**: When users skip cosmetic or functional test steps, the price assumes perfect condition (A+) which may be inaccurate
- **Solution**: Implemented conditional price tracking with contract generation blocking
- **Implementation**:

#### 1. TradeInData Interface Extended
  - **File**: `client/src/pages/evaluation.tsx`
  - Added `skippedCosmeticSteps: string[]` to track skipped photo analysis steps
  - Added `skippedFunctionalTests: string[]` to track skipped functional tests
  - Added `isPriceConditional: boolean` flag computed from skipped steps

#### 2. EvaluationResults Component Enhanced
  - **File**: `client/src/components/evaluation/evaluation-results.tsx`
  - New props: `isPriceConditional`, `skippedCosmeticSteps`, `skippedFunctionalTests`, `onRedoSkippedSteps`
  - Displays amber warning with "Prix conditionnel - Validation requise" when steps are skipped
  - Lists all skipped steps (cosmetic + functional) with icons
  - Button "Valider l'état réel - Obtenir le prix final" redirects to skipped steps

#### 3. ContractGenerationStep Blocking
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx`
  - New props: `isPriceConditional`, `skippedCosmeticSteps`, `skippedFunctionalTests`, `onRedoSkippedSteps`
  - Blocks contract generation if `isPriceConditional` is true
  - Shows card with "Contrat non disponible - Prix conditionnel" and list of steps to validate
  - Button redirects to first skipped step (cosmetic or functional)

#### 4. Redirection Logic
  - When "Valider l'état réel" button is clicked:
    - If cosmetic steps skipped → redirects to Step 3 (Analyse cosmétique)
    - If only functional tests skipped → redirects to Step 4 (Tests fonctionnels)

#### 5. TypeScript Fix
  - Fixed string/number comparison error at line 2227 (batteryCapacity)
  - Added type conversion: `typeof reportData.batteryCapacity === 'string' ? parseInt(...) : ...`

#### 6. Architecture Improvements (Race Condition Prevention)
  - **Memoized Flag**: `isPriceConditional` calculated via `useMemo` instead of state mutation
  - **Double-Guard in Handlers**: Both `handleGenerateContract` and `handleSignature` check arrays directly + prop
  - **No Manual State Updates**: Removed all manual `isPriceConditional` state updates from callbacks
  - **Step Indices Verified**: Step 1 = cosmetic (GuidedPhotoCapture), Step 2 = functional (SequentialFeatureTest)

#### 7. Canonical Photo Preservation System (Revalidation Fix)
  - **Problem**: During revalidation (redo skipped steps), photos lost their `analysisResult` due to state resets
  - **File**: `client/src/components/evaluation/guided-photo-capture.tsx`
  - **Solution**: Implemented canonical useRef as source of truth for photo data
  - **Implementation**:
    - `canonicalPhotosRef`: useRef<Map<string, PhotoData>> that survives all state resets
    - `initialPhotosRef`: Captures initial props at first render only (one-time seeding)
    - `setPhotosWithCanonicalSync`: Centralized helper that updates BOTH state AND canonical ref
    - All photo mutations now use this helper to keep canonical ref in sync
    - Helper supports `clearCanonical: true` option for full resets (new evaluation cycle)
    - Helper automatically removes entries from canonical ref when photos are removed
    - Revalidation useEffect uses setTimeout(0) to restore from canonical after synchronous resets
  - **Flow**:
    1. Mount → initialPhotos seeded into canonicalPhotosRef (once)
    2. AI analysis → state + canonicalRef updated via helper
    3. Normal mode toggle → both cleared via helper with `clearCanonical: true`
    4. Revalidation mode → state preserved, canonical intact
    5. After state resets → setTimeout(0) restores from canonical
    6. User re-analyses step → helper updates both
    7. handleCompleteProcess fuses canonical + state before onContinue
    8. Parent receives complete data → skippedCosmeticSteps cleared → contract enabled

---

## Previous Changes (December 1, 2025)

### Multi-Step Registration with Currency Selection - NEW
- **Problem**: Users needed to select currency at account creation, and it should be immutable
- **Solution**: 
  - Created 2-step registration wizard in `client/src/components/auth/register-modal.tsx`
  - Step 1: Username, Email, Password
  - Step 2: Phone, Currency (with warning that it's immutable)
  - Currency field added to `registerUserInputSchema` in `shared/schema.ts`
  - Backend route `/api/auth/register` now accepts currency parameter
  - Shop created with selected currency during registration
  - PATCH `/api/user/currency` route now returns 403 (currency cannot be changed)

### Multi-Currency Uniformization System
- **Problem**: Inconsistent currencies across app (€ in dashboard vs DHS in contracts)
- **Solution**: Centralized currency configuration per shop
- **Implementation**:

#### 1. Schema Extensions
  - **File**: `shared/schema.ts`
  - Added `currency` field to `shops` table (default: "EUR")
  - Added `currency` field to `buyerProfile` schema
  
#### 2. Backend API Routes  
  - **File**: `server/routes.ts` (lines 3016-3043)
  - `GET /api/user/currency`: Fetch shop's configured currency
  - `PATCH /api/user/currency`: Update shop's currency
  
#### 3. Frontend Hook
  - **File**: `client/src/hooks/use-user-currency.ts`
  - `useUserCurrency()` hook for accessing currency throughout app
  - Defaults to "EUR", loads from shop configuration
  
#### 4. Currency Replacement
  - **pricing-management.tsx**: All DHS hardcoded → `{currency}`
  - **components-management.tsx**: € hardcoded → `{currency}`
  - **pricing-rules.tsx**: € header → generic "Coût"
  - **contract-generation-step.tsx**: € display → `{currency}`
  
#### 5. Admin Settings Page
  - **File**: `client/src/pages/admin/admin-settings.tsx`
  - Dropdown to select: EUR, DHS, USD, GBP
  - Changes apply globally across dashboard, pricing, contracts
  - Route: `/admin/settings` (admin/mid_admin roles)
  
#### 6. Integration
  - **File**: `client/src/App.tsx`
  - New route: `/admin/settings` → AdminSettings component

### Complete Test Configuration Persistence System
- **Problem**: Test configurations were lost after page reload - users had to re-do all tests
- **Solution Implemented**:

#### 1. Added `testConfigs` Field to Users Schema
  - **File**: `shared/schema.ts` (line 90)
  - **Type**: JSONB column in users table
  - **Impact**: Stores test state, results, and preferences per user

#### 2. Created Test Configuration API Routes
  - **File**: `server/routes.ts` (lines 488-528)
  - **GET `/api/user/test-configs`**: Load saved test configurations
  - **PATCH `/api/user/test-configs`**: Save current test state
  - **Impact**: Backend persists all test configs to database

#### 3. Implemented Auto-Persistence in Frontend Component
  - **File**: `client/src/components/evaluation/sequential-feature-test.tsx` (lines 112-156)
  - **Load on Mount**: useEffect fetches saved configs on component load
  - **Auto-Save**: useEffect saves whenever tests/skippedTests/currentTestIndex change
  - **Graceful Fallback**: Falls back to defaults if no saved config
  - **Impact**: Tests automatically saved after each action, restored on reload

#### 4. Contract Workflow Fully Inverted & Finalized
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx`
  - **Flow**: Signature (Step 6) → Generation (Step 7) → Finalize (Step 8)
  - **Manual Finalization**: User must click "Finaliser et terminer" button
  - **No Auto-Completion**: Removed automatic progression after any action
  - **Impact**: Users have full control of contract generation timeline

#### 5. Contract Signing Route Created
  - **File**: `server/routes.ts` (lines 707-750)
  - **POST `/api/trade-ins/:id/contract/sign`**: Save signature + update status to 'signed'
  - **Impact**: Signature persistence in database

### Previous Fixes (Carried Forward)
- Hardcoded company name removed - uses `buyerProfile.companyName` dynamically
- Customer info validation fixed - proper Zod schema validation
- ID number validation flexible - accepts 3-20 alphanumeric characters
- PDF blob parsing corrected - no more "unexpected token %" errors
- Contract summary data properly reloaded - shows real customer data

## External Dependencies

### AI Services
- **OpenAI API**: GPT-4 Vision for primary vision analysis.
- **Google Gemini**: Alternative analysis engine.
- **Google Cloud Vision**: Fallback service.

### Third-Party Integrations
- **Apple Serial Service**: Device information lookup.
- **Stripe**: Payment processing (configured).
- **SendGrid**: Email notifications.
- **Slack**: Team notifications.

### Development Tools
- **Drizzle**: Database ORM and migrations.
- **Sharp**: Image processing and optimization.
- **Axios**: HTTP client for external APIs.
- **connect-pg-simple**: PostgreSQL session store for express-session.
- **PDFKit**: PDF document generation with QR codes.
