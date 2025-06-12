# Trade-In Evaluation Platform - Comprehensive Wireframe

## Application Overview
AI-powered smartphone trade-in evaluation platform with multi-level user access, device assessment, pricing management, and inventory tracking.

---

## 1. AUTHENTICATION SYSTEM

### Login/Registration Page (`/auth`)
```
┌─────────────────────────────────────────────────────┐
│                 TRADE-IN PLATFORM                  │
├─────────────────────────────────────────────────────┤
│  [Login Tab]  [Register Tab]                       │
│                                                     │
│  Username: [________________]                       │
│  Password: [________________]                       │
│                                                     │
│  [ Login Button ]                                   │
│                                                     │
│  Don't have an account? Register here              │
└─────────────────────────────────────────────────────┘
```

### User Roles Selection (`/select-user-role`)
```
┌─────────────────────────────────────────────────────┐
│              SELECT USER ROLE (DEMO)               │
├─────────────────────────────────────────────────────┤
│  Choose your role for demonstration:               │
│                                                     │
│  [👤 Client]     [⚙️ Manager]     [🔧 Admin]       │
│                                                     │
│  • Basic access   • Mid-level     • Full access    │
│  • Evaluations    • Reports       • All features   │
│  • History        • Inventory     • User mgmt      │
└─────────────────────────────────────────────────────┘
```

---

## 2. MAIN NAVIGATION

### Header Navigation (All Users)
```
┌─────────────────────────────────────────────────────┐
│  📱 Trade-In Platform    [Notifications] [Profile] │
├─────────────────────────────────────────────────────┤
│  Home | Evaluation | History | Support | Credits   │
│  [Role-specific tabs appear based on permissions]  │
└─────────────────────────────────────────────────────┘
```

---

## 3. CLIENT INTERFACE

### Home Page (`/`)
```
┌─────────────────────────────────────────────────────┐
│                   WELCOME HOME                      │
├─────────────────────────────────────────────────────┤
│  Quick Stats:                                       │
│  📊 Evaluations: 12  💰 Credits: 50  📈 Value: €250│
│                                                     │
│  Recent Activity:                                   │
│  ┌─────────────────────────────────────────────────┐│
│  │ iPhone 13 - Evaluation Complete - €180         ││
│  │ Samsung S21 - In Progress                      ││
│  │ iPhone 12 - Completed - €150                   ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [ Start New Evaluation ]                          │
└─────────────────────────────────────────────────────┘
```

### Device Evaluation (`/evaluation`)
```
┌─────────────────────────────────────────────────────┐
│              DEVICE EVALUATION                      │
├─────────────────────────────────────────────────────┤
│  Step 1: Device Information                         │
│  Device Type: [iPhone ▼]                           │
│  Model: [iPhone 13 ▼]                              │
│  Storage: [128GB ▼]                                │
│  Serial Number: [________________]                  │
│                                                     │
│  Step 2: Photo Analysis                            │
│  ┌─────────────────────────────────────────────────┐│
│  │ 📸 Screen (OFF)    [Take Photo] [✓ Complete]   ││
│  │ 📸 Back/Coque      [Take Photo] [ Pending ]    ││
│  │ 📸 Top Edge        [Take Photo] [ Pending ]    ││
│  │ 📸 Right Edge      [Take Photo] [ Pending ]    ││
│  │ 📸 Left Edge       [Take Photo] [ Pending ]    ││
│  │ 📸 Bottom Edge     [Take Photo] [ Pending ]    ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  AI Analysis Results:                              │
│  ┌─────────────────────────────────────────────────┐│
│  │ Overall Grade: B                               ││
│  │ Screen Condition: Minor scratches detected     ││
│  │ Estimated Value: €180 - €200                   ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [ Complete Evaluation ] [ Save Draft ]           │
└─────────────────────────────────────────────────────┘
```

### Photo Capture Interface
```
┌─────────────────────────────────────────────────────┐
│            📸 SCREEN ANALYSIS                       │
├─────────────────────────────────────────────────────┤
│  Instructions:                                      │
│  • Turn OFF the screen completely                  │
│  • Clean surface with soft cloth                   │
│  • Ensure good lighting, avoid reflections         │
│  • Hold camera steady                              │
│                                                     │
│  ┌─────────────────────────────────────────────────┐│
│  │                                                 ││
│  │           📷 CAMERA PREVIEW                     ││
│  │                                                 ││
│  │                                                 ││
│  │                                                 ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [📷 Capture] [🔄 Retake] [📁 Upload] [✓ Accept]  │
│                                                     │
│  Progress: ████████░░ 80% Complete                 │
└─────────────────────────────────────────────────────┘
```

### Evaluation History (`/history`)
```
┌─────────────────────────────────────────────────────┐
│               EVALUATION HISTORY                    │
├─────────────────────────────────────────────────────┤
│  Filter: [All Status ▼] [Date Range] [Search...]   │
│                                                     │
│  ┌─────────────────────────────────────────────────┐│
│  │ iPhone 13 Pro | 256GB | Serial: ABC123         ││
│  │ Status: ✅ Completed | Grade: A- | €220        ││
│  │ Date: Dec 12, 2025 | [View] [Download PDF]     ││
│  ├─────────────────────────────────────────────────┤│
│  │ Samsung Galaxy S21 | 128GB | Serial: XYZ456    ││
│  │ Status: 🔄 In Progress | Grade: - | €-         ││
│  │ Date: Dec 11, 2025 | [Continue] [View]         ││
│  ├─────────────────────────────────────────────────┤│
│  │ iPhone 12 | 64GB | Serial: DEF789              ││
│  │ Status: ✅ Completed | Grade: B+ | €150        ││
│  │ Date: Dec 10, 2025 | [View] [Download PDF]     ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [ Export All ] [ New Evaluation ]                │
└─────────────────────────────────────────────────────┘
```

### Credits Management (`/credits`)
```
┌─────────────────────────────────────────────────────┐
│                CREDITS MANAGEMENT                   │
├─────────────────────────────────────────────────────┤
│  Current Balance: 🪙 50 Credits                     │
│                                                     │
│  Credit Packages:                                   │
│  ┌─────────────────────────────────────────────────┐│
│  │ [  50 Credits - €10  ] [  Buy Now  ]           ││
│  │ [ 100 Credits - €18  ] [  Buy Now  ] (Save 10%)││
│  │ [ 250 Credits - €40  ] [  Buy Now  ] (Save 20%)││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Transaction History:                              │
│  ┌─────────────────────────────────────────────────┐│
│  │ Dec 12: -2 credits (iPhone evaluation)         ││
│  │ Dec 10: +50 credits (Purchase)                 ││
│  │ Dec 08: -1 credit (Samsung evaluation)         ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Cost per evaluation: 1-2 credits depending on AI  │
└─────────────────────────────────────────────────────┘
```

---

## 4. SUPPORT SYSTEM

### Support Hub (`/support`)
```
┌─────────────────────────────────────────────────────┐
│                 SUPPORT CENTER                      │
├─────────────────────────────────────────────────────┤
│  How can we help you today?                        │
│                                                     │
│  ┌─────────────────────────────────────────────────┐│
│  │ 💬 Live Chat Support                           ││
│  │ Get instant help from our team                 ││
│  │ [ Start Chat ]                                 ││
│  ├─────────────────────────────────────────────────┤│
│  │ 🎫 Support Tickets                             ││
│  │ Create and track support requests              ││
│  │ [ View Tickets ] [ New Ticket ]               ││
│  ├─────────────────────────────────────────────────┤│
│  │ 📚 Knowledge Base                              ││
│  │ Find answers to common questions               ││
│  │ [ Browse FAQ ]                                 ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Recent Tickets:                                   │
│  • Ticket #1234: Camera not working (Resolved)    │
│  • Ticket #1235: Pricing question (Open)          │
└─────────────────────────────────────────────────────┘
```

### Live Chat Support (`/support/chat`)
```
┌─────────────────────────────────────────────────────┐
│            💬 LIVE CHAT SUPPORT                     │
├─────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────┐│
│  │ Support Agent: Hi! How can I help you today?   ││
│  │ [10:30 AM]                                     ││
│  │                                                ││
│  │                          You: I'm having issues││
│  │                         with photo uploading   ││
│  │                                    [10:31 AM]  ││
│  │                                                ││
│  │ Support Agent: I can help with that. Which     ││
│  │ device are you trying to evaluate?             ││
│  │ [10:31 AM]                                     ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [Type your message...] [ Send ] [📎 Attach]      │
│                                                     │
│  [ End Chat ] [ Rate Experience ]                 │
└─────────────────────────────────────────────────────┘
```

---

## 5. ADMIN INTERFACES

### Admin Dashboard (`/admin/dashboard`)
```
┌─────────────────────────────────────────────────────┐
│                ADMIN DASHBOARD                      │
├─────────────────────────────────────────────────────┤
│  📊 System Overview                                │
│  ┌─────────────────────────────────────────────────┐│
│  │ Users: 1,245    Evaluations: 8,932             ││
│  │ Credits Used: 15,678    Revenue: €2,890        ││
│  │ Active Sessions: 89    System Health: 98%      ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Quick Actions:                                    │
│  [ User Management ] [ Pricing Config ]           │
│  [ System Reports ] [ Inventory Tracking ]        │
│                                                     │
│  Recent Activity:                                  │
│  • New user registration: john@example.com        │
│  • Pricing update: iPhone 15 series               │
│  • System maintenance completed                   │
│                                                     │
│  Navigation:                                       │
│  🏠 Dashboard | 👥 Users | 💰 Pricing | 📊 Reports│
│  📦 Inventory | ⚙️ Settings                       │
└─────────────────────────────────────────────────────┘
```

### Pricing Management (`/admin/pricing-management`)
```
┌─────────────────────────────────────────────────────┐
│              PRICING MANAGEMENT                     │
├─────────────────────────────────────────────────────┤
│  📋 Device Pricing | 🔧 Repair Costs | 📈 Grades  │
│                                                     │
│  Device Pricing Table:                            │
│  ┌─────────────────────────────────────────────────┐│
│  │Device Type│Model      │64GB │128GB│256GB│512GB│1TB││
│  ├─────────────────────────────────────────────────┤│
│  │iPhone     │iPhone 13  │600€ │600€ │700€ │800€ │950││
│  │iPhone     │iPhone 14  │700€ │700€ │800€ │900€ │105││
│  │Samsung    │Galaxy S21 │500€ │500€ │580€ │650€ │780││
│  │Samsung    │Galaxy S22 │600€ │600€ │700€ │780€ │920││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [ Add Device ] [ Import Excel ] [ Export ]       │
│                                                     │
│  Upload Pricing Data:                             │
│  [📁 Choose File] [ Upload ] [📄 Download Template]│
│                                                     │
│  Recent Changes:                                   │
│  • iPhone 15 pricing updated - 2 hours ago        │
│  • Samsung S23 series added - 1 day ago           │
└─────────────────────────────────────────────────────┘
```

### Inventory Tracking (`/admin/inventory-tracking`)
```
┌─────────────────────────────────────────────────────┐
│              INVENTORY TRACKING                     │
├─────────────────────────────────────────────────────┤
│  📊 Partner Inventory | 💡 Recommendations        │
│                                                     │
│  Current Inventory:                                │
│  ┌─────────────────────────────────────────────────┐│
│  │Device Model    │Storage│Condition│Stock│Price   ││
│  ├─────────────────────────────────────────────────┤│
│  │iPhone 13 Pro   │256GB  │A-       │15   │€220   ││
│  │Samsung S21     │128GB  │B+       │8    │€180   ││
│  │iPhone 12       │64GB   │A        │22   │€170   ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Smart Recommendations:                           │
│  ┌─────────────────────────────────────────────────┐│
│  │ 🔥 High Demand: iPhone 13 Pro 128GB            ││
│  │ 📉 Reduce Price: Samsung S20 (slow turnover)   ││
│  │ ⚠️ Low Stock: iPhone 14 series                 ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  [ Import Inventory ] [ Generate Report ]         │
└─────────────────────────────────────────────────────┘
```

### User Management
```
┌─────────────────────────────────────────────────────┐
│                USER MANAGEMENT                      │
├─────────────────────────────────────────────────────┤
│  [Search users...] [Filter by role ▼] [Add User]  │
│                                                     │
│  ┌─────────────────────────────────────────────────┐│
│  │User           │Role    │Status │Last Login │Actions││
│  ├─────────────────────────────────────────────────┤│
│  │john@email.com │Client  │Active │2h ago     │[Edit]││
│  │admin@demo.com │Admin   │Active │5m ago     │[Edit]││
│  │mgr@company.com│Manager │Active │1d ago     │[Edit]││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  Role Permissions:                                 │
│  • Client: Evaluations, History, Support          │
│  • Manager: + Reports, Mid-level inventory        │
│  • Admin: Full system access                      │
└─────────────────────────────────────────────────────┘
```

---

## 6. ADVANCED FEATURES

### AI Analysis Engine
```
┌─────────────────────────────────────────────────────┐
│                AI ANALYSIS RESULTS                  │
├─────────────────────────────────────────────────────┤
│  Device: iPhone 13 Pro (256GB)                    │
│                                                     │
│  🔍 Screen Analysis:                               │
│  ┌─────────────────────────────────────────────────┐│
│  │ Grade: B+ (Minor scratches detected)           ││
│  │ Micro-scratches: 3-5 visible under light      ││
│  │ No cracks detected                             ││
│  │ Screen protector: Not present                  ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  🔍 Body Analysis:                                 │
│  ┌─────────────────────────────────────────────────┐│
│  │ Grade: A- (Excellent condition)               ││
│  │ Corner wear: Minimal                          ││
│  │ Camera lenses: Clean, no scratches            ││
│  │ Material: Premium feel maintained             ││
│  └─────────────────────────────────────────────────┘│
│                                                     │
│  💰 Estimated Value: €195 - €215                  │
│  🎯 Confidence: 94%                               │
│                                                     │
│  [ Accept Valuation ] [ Request Human Review ]    │
└─────────────────────────────────────────────────────┘
```

### Test/Debug Interface (`/test-*` routes)
```
┌─────────────────────────────────────────────────────┐
│                TESTING INTERFACE                    │
├─────────────────────────────────────────────────────┤
│  🧪 AI Model Testing:                              │
│  [ Gemini Vision Test ] [ OpenAI Comparison ]     │
│  [ A/B Testing ] [ Prompt Engineering ]           │
│                                                     │
│  📊 Score Comparison:                              │
│  [ Manual vs AI Grading ] [ Consistency Testing ] │
│                                                     │
│  📁 Upload Testing:                                │
│  [ Direct Upload ] [ Camera Integration ]         │
│  [ Batch Processing ] [ Error Handling ]          │
│                                                     │
│  💰 Pricing Validation:                           │
│  [ Price Calculations ] [ Market Comparison ]     │
│  [ Recommendation Engine ] [ Profit Analysis ]    │
└─────────────────────────────────────────────────────┘
```

---

## 7. TECHNICAL ARCHITECTURE

### Data Flow
```
User Input → Photo Capture → AI Analysis → Grade Assignment → Price Calculation → Report Generation
     ↓              ↓              ↓             ↓                ↓               ↓
   Device Info → Image Upload → Gemini/OpenAI → Grade Logic → Pricing DB → PDF Export
```

### Key Components
- **Frontend**: React + TypeScript + Vite
- **Backend**: Express.js + Node.js
- **Database**: PostgreSQL with Drizzle ORM
- **AI Services**: Google Gemini, OpenAI GPT-4o
- **Authentication**: Session-based with role management
- **File Storage**: Local uploads with image processing
- **Real-time**: WebSocket notifications
- **Integration**: Slack support, Stripe payments

### Security Features
- Role-based access control (Client/Manager/Admin)
- Session management with secure cookies
- API authentication middleware
- File upload validation
- Rate limiting on AI API calls
- Audit logging for admin actions

---

## 8. MOBILE RESPONSIVENESS

All interfaces adapt to mobile screens with:
- Collapsible navigation
- Touch-optimized photo capture
- Swipe gestures for image review
- Mobile-first table layouts
- Progressive web app capabilities

---

## 9. INTEGRATION POINTS

### External Services
- **Stripe**: Payment processing for credits
- **Slack**: Live support integration
- **Tawk.to**: Chat widget alternative
- **Google Vision**: OCR and analysis backup
- **Apple**: Serial number verification

### File Formats
- **Import**: Excel (.xlsx), CSV for pricing/inventory
- **Export**: PDF reports, Excel data exports
- **Images**: JPEG, PNG with automatic compression

---

This wireframe represents the complete Trade-In Evaluation Platform with all major features, user roles, and technical capabilities implemented in the current codebase.