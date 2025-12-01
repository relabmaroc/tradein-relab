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

## Recent Changes (December 1, 2025)

### Contract Workflow Reordered & Finalization Fixed - CRITICAL
- **Problem**: Automatic completion after signature was causing bugs. User needed manual "Finalize" button. Step order needed: Signature THEN Contract Generation.
- **Solutions Implemented**:

#### 1. Inverted Workflow Order
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 48-51)
  - **Before**: currentState initial = 'generation' → 'signature' → 'completed' (auto)
  - **After**: currentState initial = 'signature' → 'generation' → 'completed' (manual)
  - **Impact**: Step 6 now shows signature first, Step 7 shows contract generation after signature

#### 2. Auto-Completion Bug Fixed
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 183-199)
  - **Before**: signContractMutation.onSuccess() did `setCurrentState('completed')` + `setTimeout(() => onComplete())`
  - **After**: setCurrentState('generation') + toast asking user to generate final contract
  - **Impact**: No more automatic progression. User must click "Generate Final Contract" button

#### 3. Smart State Transitions in Contract Generation
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 155-190)
  - **Before**: generateContractMutation always went to 'signature' state
  - **After**: Checks if signature exists - if yes → 'completed', if no → 'signature'
  - **Impact**: Proper state flow for both initial contract generation and final contract generation after signing

#### 4. Manual "Finalize & Complete" Button
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 558-560)
  - **Before**: Auto-completion with setTimeout
  - **After**: Explicit button "Finaliser et terminer" with `data-testid="button-finalize-process"`
  - **Impact**: Users have full control when to complete the process

#### 5. Updated Progress Badges
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 602-610)
  - **Before**: Showed "1. Generation, 2. Signature, 3. Finalized"
  - **After**: Shows "1. Signature, 2. Generation, 3. Finalized"
  - **Impact**: UI accurately reflects new workflow order

### Hardcoded Company Name Removed
- **File**: `server/pdf-generator.ts` (line 446)
- **Before**: "Refurb Tech décline toute responsabilité..." (hardcoded)
- **After**: Uses `${buyerProfile?.companyName || 'L\'Acquéreur'}` (dynamic)
- **Impact**: PDFs now display actual company name from buyer profile

### Customer Info Validation Fixed
- **File**: `server/routes.ts` (line 840)
- Route now properly validates full `customerInfo` object with Zod schema
- **Impact**: Customer data correctly persisted and displayed in contracts

### ID Number Validation Flexible
- **File**: `client/src/lib/ocr.ts` (line 262)
- Regex now accepts any format 3-20 alphanumeric characters
- **Impact**: Removes restrictive French-only format validation

### Technical Details
- **State Machine**: Properly enforces sequence: signature → generation → completed
- **No Auto-Flow**: Each state transition requires explicit user action or mutation success
- **Fallback Handling**: useEffect initializes correct state based on existing data on page reload

### Workflow Impact
- **Step 6 (Signature)**: Shows contract for signing + signature pad, no auto-progression
- **Step 7 (Contract Generation)**: Only appears after signature, generates final PDF with embedded signature
- **Final Step**: "Finalize & Complete" button is the explicit trigger to move to next section
- **Reload Safety**: Page reload preserves state correctly (signature exists → shows generation, both exist → shows completed)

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
