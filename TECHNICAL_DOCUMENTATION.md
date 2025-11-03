# Documentation Technique Exhaustive - Trade-In Evaluation Platform

## Rapport technique complet pour réimplémentation sur Google AI Studio

**Date de génération** : 31 Octobre 2025  
**Version analysée** : 1.0.0  
**Type d'application** : SaaS - Plateforme d'évaluation de reprise de smartphones

---

## 1. ANALYSE GLOBALE

### 1.1 Type et but fonctionnel principal

**Type** : SaaS B2B/B2C pour l'évaluation et la gestion de reprise de smartphones

**But fonctionnel** :
- Évaluer automatiquement l'état cosmétique et fonctionnel des smartphones via IA (vision par ordinateur)
- Calculer des prix de reprise dynamiques basés sur l'état, le modèle et les conditions de marché
- Gérer un workflow complet de validation admin avec notifications
- Suivre l'inventaire des appareils collectés et les composants de réparation
- Fournir une interface client/admin avec workflow d'approbation manuel

### 1.2 Modules du projet

```
┌─────────────────────────────────────────────────────────────┐
│                    ARCHITECTURE GLOBALE                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐      ┌──────────────┐    ┌─────────────┐│
│  │   Frontend   │─────▶│   Backend    │───▶│  PostgreSQL ││
│  │  (React/TS)  │      │  (Express)   │    │  (Neon DB)  ││
│  └──────────────┘      └──────────────┘    └─────────────┘│
│         │                      │                            │
│         │                      ├─▶ Gemini API (Vision)     │
│         │                      ├─▶ OpenAI API (GPT-4)      │
│         │                      ├─▶ Google Cloud Vision     │
│         │                      ├─▶ Slack Webhooks          │
│         │                      ├─▶ Stripe API              │
│         │                      └─▶ SendGrid (Email)        │
│         │                                                   │
│  ┌──────▼──────────────────────────────────────────────┐   │
│  │  Session Management (express-session + cookies)     │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

**Modules identifiés** :

1. **Frontend** : React 18 + TypeScript + Vite
2. **Backend** : Node.js + Express.js + TypeScript (ESM)
3. **Base de données** : PostgreSQL (Neon) avec Drizzle ORM
4. **Authentification** : Session-based avec cookies sécurisés
5. **IA & Vision** : Multi-provider (Gemini, OpenAI, Google Vision)
6. **Notifications** : Slack webhooks, notifications in-app
7. **Paiements** : Stripe (configuré, non actif actuellement)
8. **Email** : SendGrid (configuré)
9. **Gestion fichiers** : Multer (upload images) + stockage local temporaire
10. **Module Réparations** : Gestion inventaire composants + workflow réparations

---

## 2. BACKEND - ANALYSE COMPLÈTE

### 2.1 Structure des fichiers serveur

```
server/
├── index.ts                    # Point d'entrée principal
├── routes.ts                   # Routes API principales (1170 lignes)
├── auth.ts                     # Authentification bcrypt + sessions
├── storage.ts                  # Interface de stockage + Drizzle Storage
├── db.ts                       # Configuration Drizzle ORM
│
├── AI & Vision Services
├── gemini-service.ts           # Service Gemini (Google AI)
├── gemini.ts                   # Helper Gemini
├── gemini-analysis-routes.ts  # Routes d'analyse Gemini
├── openai-vision-service.ts   # OpenAI GPT-4 Vision
├── openai.ts                   # OpenAI helpers
├── vision-service.ts           # Google Cloud Vision
├── ab-test-service.ts         # A/B testing des modèles IA
│
├── Pricing & Market
├── pricing-service.ts          # Calcul de prix dynamique
├── dynamic-pricing-service.ts # Pricing avancé
├── market-kpi-service.ts      # KPIs de marché
├── simple-price-service.ts    # Pricing simplifié
│
├── Analysis Services
├── image-analysis-service.ts  # Analyse d'images
├── screen-analysis-service.ts # Analyse écran
├── flexible-analysis-service.ts
├── report-analysis-service.ts # Génération de rapports
│
├── Notifications & External
├── notifySlack.ts             # Notifications Slack webhook
├── slack-service.ts           # Service Slack avancé
├── slack-routes.ts            # Routes Slack
├── notification-service.ts    # Notifications in-app
│
├── Repair Management
├── repair-routes.ts           # Routes module réparations
├── repair-state-machine.ts    # Machine d'états réparations
├── repair-compat-routes.ts    # Compatibilité composants
│
├── Documents & OCR
├── pdf-generator.ts           # Génération PDF/contrats
├── ocr.ts                     # Extraction OCR (Tesseract)
│
├── Utils & Support
├── credit-service.ts          # Gestion crédits utilisateurs
├── inventory-service.ts       # Inventaire devices/composants
├── upload-service.ts          # Upload fichiers
├── device-diagnostics.ts      # Tests diagnostics
├── support-routes.ts          # Support tickets
│
└── vite.ts                    # Serveur Vite dev/prod
```

### 2.2 Routes exposées (endpoints principaux)

#### 2.2.1 Authentification (`auth.ts` + `routes.ts`)

| Méthode | Endpoint | Description | Auth requise |
|---------|----------|-------------|--------------|
| POST | `/api/auth/register` | Inscription utilisateur | Non |
| POST | `/api/auth/login` | Connexion utilisateur | Non |
| POST | `/api/auth/logout` | Déconnexion | Oui |
| GET | `/api/auth/me` | Récupérer utilisateur courant | Oui |

**Logique** :
- Hachage bcrypt (salt rounds: 12)
- Session stockée dans PostgreSQL (connect-pg-simple)
- Cookie sécurisé avec `httpOnly` et `sameSite`
- Rôles : `client`, `mid_admin`, `admin`

#### 2.2.2 Trade-Ins (Estimations) (`routes.ts`)

| Méthode | Endpoint | Description | Auth | Rôle |
|---------|----------|-------------|------|------|
| POST | `/api/trade-ins` | Créer estimation | Oui | Tous |
| GET | `/api/trade-ins` | Lister estimations | Oui | Client=own, Admin=all |
| GET | `/api/trade-ins/:id` | Détail estimation | Oui | Tous |
| PATCH | `/api/trade-ins/:id` | Mettre à jour | Oui | Admin |
| PATCH | `/api/trade-ins/:id/validate` | **Valider estimation** | Oui | **Admin** |
| PATCH | `/api/trade-ins/:id/request-revision` | **Demander révision** | Oui | **Admin** |
| PATCH | `/api/trade-ins/:id/signature` | Ajouter signature | Oui | Client |
| POST | `/api/trade-ins/:id/contract` | Générer contrat | Oui | Client |

**Workflow d'estimation** (validation manuelle) :
```
1. Client soumet estimation → evaluationStatus = "pending"
2. Notification Slack envoyée à admin avec lien direct
3. Admin valide → evaluationStatus = "validated" (prix visible client)
   OU demande révision → evaluationStatus = "revision" (client doit refaire)
4. Notification in-app au client
```

**Notification Slack** (ligne 437-455 de `routes.ts`) :
```typescript
if (newTradeIn.evaluationValue && newTradeIn.evaluationStatus === 'pending') {
  const appUrl = process.env.REPLIT_DOMAINS 
    ? `https://${process.env.REPLIT_DOMAINS}`
    : 'http://localhost:5000';
  
  const msg = 
    `🔎 Nouvelle estimation à valider\n` +
    `Partner: User #${userId} | Appareil: ${deviceModel}\n` +
    `Prix estimé: ${evaluationValue} ${currency}\n` +
    `➡️ Vérifier : ${appUrl}/admin/estimations/${newTradeIn.id}`;
  
  notifySlackMinimal(msg);
}
```

#### 2.2.3 Upload & Analyse (`routes.ts`, `gemini-analysis-routes.ts`)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | `/api/upload` | Upload image device (OCR + detection) |
| POST | `/api/upload-part` | Upload image partie spécifique |
| POST | `/api/analyze-gemini` | Analyse Gemini complète |
| POST | `/api/analyze-screen` | Analyse écran (Gemini/OpenAI) |
| POST | `/api/analyze-multiple-parts` | Analyse multi-parties |

**Flux d'analyse** :
```
1. Client upload photo → Multer → /tmp/tradein-uploads/
2. OCR (Tesseract.js) → Extraction specs (modèle, storage, S/N)
3. IA Vision (Gemini/OpenAI) → Grade écran/dos (A+, A, B, C, D)
4. Calcul prix dynamique → base_price * grade_coefficient * market_factors
5. Retour JSON → Frontend affiche résultat
```

#### 2.2.4 Pricing & KPI (`routes.ts`)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/pricing/devices` | Prix par device |
| POST | `/api/pricing/devices` | Ajouter prix device |
| PATCH | `/api/pricing/devices/:id` | Modifier prix |
| POST | `/api/pricing/upload-market-data` | Upload Excel KPIs |
| GET | `/api/price-recommendations` | Recommandations prix |
| POST | `/api/price-recommendations/:id/approve` | Approuver recommandation |

#### 2.2.5 Notifications (`routes.ts`)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/notifications` | Lister notifications utilisateur |
| GET | `/api/notifications/unread` | Compter non lues |
| PATCH | `/api/notifications/:id/read` | Marquer comme lue |
| POST | `/api/notifications/read-all` | Marquer toutes lues |

#### 2.2.6 Réparations (Feature V1) (`repair-routes.ts`)

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/repairs/warehouses` | Liste entrepôts |
| POST | `/api/repairs/warehouses` | Créer entrepôt |
| GET | `/api/repairs/suppliers` | Liste fournisseurs |
| POST | `/api/repairs/repair-orders` | Créer ordre réparation |
| GET | `/api/repairs/components/:tradeInId` | Composants pour device |

### 2.3 Middlewares utilisés

```typescript
// Authentification (auth.ts)
authenticate(req, res, next) // Vérifie session userId
authorize(roles: string[]) // Vérifie rôle utilisateur

// Session (routes.ts)
session({
  store: new (require('connect-pg-simple')(session))({ pool: db }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 jours
  }
})

// CORS (index.ts)
cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  credentials: true
})

// Upload fichiers (routes.ts)
multer({ storage: diskStorage, limits: { fileSize: 10MB } })
```

### 2.4 Variables d'environnement

```bash
# Base de données
DATABASE_URL=postgresql://...         # Neon PostgreSQL

# Authentification
SESSION_SECRET=...                    # Secret pour cookies

# IA Services
GEMINI_API_KEY=...                   # Google Gemini (gemini-2.5-pro)
GOOGLE_API_KEY=...                   # Alias pour Gemini
OPENAI_API_KEY=...                   # OpenAI GPT-4 Vision

# Notifications
SLACK_WEBHOOK_URL=...                # Webhook Slack
NOTIFY_SLACK=1                       # Active/désactive Slack
SLACK_BOT_TOKEN=...                  # Token bot Slack (optionnel)

# Paiements & Email
STRIPE_SECRET_KEY=...                # Stripe (configuré, non actif)
SENDGRID_API_KEY=...                 # SendGrid email
SENDGRID_FROM_EMAIL=...              # Email expéditeur

# Environnement
NODE_ENV=development|production
REPLIT_DOMAINS=...                   # Domaine Replit pour liens Slack
```

### 2.5 Fonctions clés backend

#### 2.5.1 Service Gemini (`gemini-service.ts`)

```typescript
class GeminiService {
  private genAI: GoogleGenerativeAI;
  
  // Modèle utilisé : gemini-2.5-pro (le plus précis)
  MODEL_NAME = 'gemini-2.5-pro';
  
  async analyzeImage(filePath: string, customPrompt?: string): Promise<any> {
    // 1. Lire image en base64
    const imageData = fs.readFileSync(filePath).toString('base64');
    
    // 2. Récupérer prompt actif depuis DB ou utiliser défaut
    const prompt = customPrompt || await getActivePromptConfig();
    
    // 3. Appel Gemini avec safety settings
    const model = this.genAI.getGenerativeModel({
      model: MODEL_NAME,
      generationConfig: {
        temperature: 0.1,      // Très déterministe
        maxOutputTokens: 4096,
        topP: 0.95,
        topK: 40
      },
      safetySettings: [/* BLOCK_NONE */]
    });
    
    // 4. Génération et parsing JSON
    const result = await model.generateContent([
      prompt,
      { inlineData: { data: imageData, mimeType: 'image/jpeg' } }
    ]);
    
    const text = result.response.text();
    
    // 5. Extraction JSON (nettoyage markdown)
    const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
    return JSON.parse(jsonMatch ? jsonMatch[1] : text);
  }
}
```

**Prompt Gemini** (détection grade écran) :
```
Barème officiel :
- A+ : Aucune rayure visible
- A  : Micro-rayures uniquement
- B  : 1-4 rayures profondes
- C  : Nombreuses rayures, pas de fissure
- D  : Au moins une fissure/éclat

Règles strictes :
- Rayure distincte = >5mm de longueur
- Ignorer reflets lumineux
- Fissure = grade D automatique

Réponse attendue (JSON) :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "...",
  "screen_cracks_present": boolean,
  "screen_scratch_count": number,
  "prominent_scratches": [...]
}
```

**Temps d'analyse moyen** : 15-20 secondes (Gemini 2.5 Pro)

#### 2.5.2 Calcul de prix dynamique (`pricing-service.ts`)

```typescript
async calculateDynamicPrice(tradeIn: TradeIn): Promise<number> {
  // 1. Prix de base du modèle
  const basePrice = await getDeviceBasePrice(tradeIn.deviceModel);
  
  // 2. Récupérer grades écran et dos
  const screenGrade = extractGradeFromAnalysis(tradeIn, 'screen');
  const backGrade = extractGradeFromAnalysis(tradeIn, 'back');
  
  // 3. Coefficients de décote
  const screenDiscount = await getDiscountForGrade(screenGrade, 'screen');
  const backDiscount = await getDiscountForGrade(backGrade, 'back');
  
  // 4. Facteurs KPI marché
  const marketFactors = await getMarketFactors(tradeIn.deviceModel);
  const agingPenalty = marketFactors.agingPenalty || 0;
  
  // 5. Calcul final
  const priceAfterScreen = basePrice * (1 - screenDiscount / 100);
  const priceAfterBack = priceAfterScreen * (1 - backDiscount / 100);
  const finalPrice = priceAfterBack * (1 - agingPenalty / 100);
  
  return Math.round(finalPrice * 100) / 100;
}
```

**Exemple de décotes** :
```typescript
// Table grade_discounts
{ type: 'screen', grade: 'A+', discountPercentage: 0 },
{ type: 'screen', grade: 'A',  discountPercentage: 5 },
{ type: 'screen', grade: 'B',  discountPercentage: 15 },
{ type: 'screen', grade: 'C',  discountPercentage: 30 },
{ type: 'screen', grade: 'D',  discountPercentage: 50 },

{ type: 'back', grade: 'A+', discountPercentage: 0 },
{ type: 'back', grade: 'A',  discountPercentage: 3 },
{ type: 'back', grade: 'B',  discountPercentage: 10 },
{ type: 'back', grade: 'C',  discountPercentage: 20 },
{ type: 'back', grade: 'D',  discountPercentage: 35 }
```

#### 2.5.3 Notification Slack (`notifySlack.ts`)

```typescript
function notifySlackMinimal(text: string) {
  if (process.env.NOTIFY_SLACK !== "1") return;
  
  const url = process.env.SLACK_WEBHOOK_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  
  fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: controller.signal
  })
  .then(res => console.log('[Slack] ✓ Envoyé'))
  .catch(err => console.error('[Slack] ✗ Erreur:', err))
  .finally(() => clearTimeout(timeout));
}
```

**Format message Slack** :
```
🔎 Nouvelle estimation à valider
Partner: User #12 | Appareil: iPhone 13 Pro
Prix estimé: 420 MAD
➡️ Vérifier : https://[domain]/admin/estimations/18
```

---

## 3. BASE DE DONNÉES

### 3.1 Type et ORM

- **Type** : PostgreSQL 16+ (hébergé sur Neon)
- **ORM** : Drizzle ORM v0.39.1
- **Migrations** : `npm run db:push` (Drizzle Kit)
- **Driver** : `@neondatabase/serverless` (edge-compatible)

### 3.2 Tables principales

#### 3.2.1 `users` - Utilisateurs

```typescript
users {
  id: serial PRIMARY KEY,
  username: text UNIQUE NOT NULL,
  password: text NOT NULL,           // bcrypt hash
  email: text UNIQUE NOT NULL,
  emailVerified: boolean DEFAULT false,
  phone: text,
  role: text DEFAULT 'user',         // 'client', 'mid_admin', 'admin'
  credits: integer DEFAULT 0,
  stripeCustomerId: text,
  buyerProfile: jsonb,               // Info entreprise pour contrats
  createdAt: timestamp DEFAULT NOW()
}
```

**Index** : `username`, `email`

#### 3.2.2 `trade_ins` - Estimations de reprise

```typescript
trade_ins {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  status: text DEFAULT 'pending',            // workflow général
  evaluationStatus: text DEFAULT 'pending',  // 'pending', 'validated', 'revision'
  
  // Informations device
  deviceType: text NOT NULL,
  deviceModel: text NOT NULL,
  deviceStorage: text,
  deviceCondition: text,
  serialNumber: text,
  
  // Analyse et évaluation
  photoUrl: text,
  ocrResults: json,                  // { text, specifications, condition }
  featureChecklist: json,            // Tests fonctionnels
  evaluationValue: real,             // Prix calculé
  evaluationNotes: text,
  currency: text DEFAULT 'MAD',
  
  // Documents
  documentUrl: text,
  contractUrl: text,
  signature: text,                   // Base64 signature client
  
  // Validation admin
  processingMode: text DEFAULT 'admin_validation',
  adminComment: text,
  adminValidationComment: text,      // Commentaire validation/révision
  
  // Diagnostic
  diagnosticVideoUrl: text,
  diagnosticScore: integer,
  diagnosticCode: text,              // Code pour connecter device
  diagnosticCodeExpiry: timestamp,
  
  // Inventaire et réparations
  inventoryLocation: text,
  inventoryStatus: text DEFAULT 'received',
  needsRepair: boolean DEFAULT false,
  repairDetails: text,
  repairCost: real,
  repairComponents: jsonb,
  repairStatus: text DEFAULT 'pending',
  repairProvider: text DEFAULT 'internal',
  externalProviderName: text,
  repairActions: jsonb,
  partsAvailability: jsonb,
  
  // Orchestration avancée
  businessFlow: text DEFAULT 'internal',
  businessStep: text DEFAULT 'pending',
  businessMeta: jsonb,
  
  // Client info (après acceptation)
  customerInfo: jsonb,               // { firstName, lastName, address, idNumber }
  
  createdAt: timestamp DEFAULT NOW(),
  updatedAt: timestamp DEFAULT NOW()
}
```

**Contraintes** :
- `evaluationStatus` : Contrôle visibilité prix côté client
- `status` : Workflow global (pending, approved, signed, completed)

#### 3.2.3 `notifications` - Notifications in-app

```typescript
notifications {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  tradeInId: integer,
  type: text,                        // 'info', 'warning', 'success', 'error'
  title: text,
  message: text NOT NULL,
  iconName: text,
  priority: text,                    // 'low', 'medium', 'high'
  read: boolean DEFAULT false,
  createdAt: timestamp DEFAULT NOW()
}
```

#### 3.2.4 `device_pricing` - Prix de base devices

```typescript
device_pricing {
  id: serial PRIMARY KEY,
  deviceType: text NOT NULL,
  brand: text NOT NULL,
  model: text NOT NULL,
  basePrice: real NOT NULL,
  storageUpcharges: jsonb DEFAULT {},  // { "128GB": 50, "256GB": 100 }
  colorUpcharges: jsonb DEFAULT {},
  createdAt: timestamp DEFAULT NOW(),
  updatedAt: timestamp DEFAULT NOW()
}
```

#### 3.2.5 `grade_discounts` - Décotes par grade

```typescript
grade_discounts {
  id: serial PRIMARY KEY,
  type: text NOT NULL,               // 'screen' ou 'back'
  grade: text NOT NULL,              // 'A+', 'A', 'B', 'C', 'D'
  discountPercentage: real NOT NULL,
  description: text,
  createdAt: timestamp,
  updatedAt: timestamp
}

UNIQUE INDEX ON (type, grade)
```

#### 3.2.6 `market_data` - Données marché KPI

```typescript
market_data {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  deviceModel: text NOT NULL,
  storage: text NOT NULL,
  quantityInStock: integer NOT NULL,
  resalePrice: real NOT NULL,
  sellThroughRate: text NOT NULL,    // "12/semaine"
  daysInStock: integer NOT NULL,
  
  // Calculés automatiquement
  stockPressureRatio: real,
  agingPenalty: real DEFAULT 0,
  recommendedBuybackPrice: real,
  
  createdAt: timestamp DEFAULT NOW(),
  updatedAt: timestamp DEFAULT NOW()
}
```

**Calcul KPI** :
```typescript
stockPressureRatio = quantityInStock / (sellThroughRate * 4);
agingPenalty = daysInStock > 30 ? (daysInStock - 30) * 0.5 : 0;
recommendedBuybackPrice = resalePrice * 0.6 - agingPenalty;
```

#### 3.2.7 `component_inventory` - Inventaire pièces réparation

```typescript
component_inventory {
  id: serial PRIMARY KEY,
  componentType: text NOT NULL,      // 'battery', 'screen', 'camera'
  componentName: text NOT NULL,
  compatibleModels: jsonb DEFAULT [],
  category: text DEFAULT 'repair',
  quantity: integer DEFAULT 0,
  quantityAvailable: integer DEFAULT 0,
  unitCost: real NOT NULL,
  sellingPrice: real,
  supplier: text,
  minStock: integer DEFAULT 5,
  location: text,
  carbonFootprint: real DEFAULT 0,
  isRecycled: boolean DEFAULT false,
  qualityGrade: text DEFAULT 'A',
  warranty: integer DEFAULT 90,
  isActive: boolean DEFAULT true,
  createdAt: timestamp,
  updatedAt: timestamp
}
```

#### 3.2.8 `prompt_configs` - Configuration prompts IA

```typescript
prompt_configs {
  id: serial PRIMARY KEY,
  name: text NOT NULL,
  prompt: text NOT NULL,             // Prompt complet Gemini/OpenAI
  isActive: boolean DEFAULT false,
  pricingConditions: jsonb DEFAULT [],
  gradeMapping: jsonb DEFAULT {},
  createdAt: timestamp,
  updatedAt: timestamp
}
```

### 3.3 Relations

```
users (1) ──< (N) trade_ins
users (1) ──< (N) notifications
users (1) ──< (N) market_data
users (1) ──< (N) credit_transactions

trade_ins (1) ──< (N) notifications
trade_ins (1) ──< (N) trade_in_events
trade_ins (1) ──< (N) trade_in_logistics

market_data (1) ──< (N) price_recommendations
```

### 3.4 Triggers et initialisation

**Initialisation automatique** (`storage.ts`) :

```typescript
// Lors du démarrage serveur
async initializeDefaultData() {
  // 1. Créer users par défaut
  await createUser({ username: 'admin', role: 'admin' });
  await createUser({ username: 'client', role: 'client' });
  
  // 2. Initialiser pricing
  await initializePricingData();
  
  // 3. Charger KPI config
  await initializeKPIConfig();
  
  // 4. Créer prompts par défaut
  await initializePromptConfigs();
  
  // 5. Ajouter composants réparation
  await initializeComponentInventory();
}
```

**Pas de triggers SQL** : Toute logique métier est dans l'application Node.js.

---

## 4. FRONTEND / UI

### 4.1 Framework et technologies

- **Framework** : React 18.3.1 + TypeScript
- **Build** : Vite 5.4.14
- **Routing** : Wouter 3.3.5 (léger, ~2KB)
- **State Management** : TanStack Query v5 (React Query)
- **UI Library** : shadcn/ui (Radix UI + Tailwind)
- **Styling** : Tailwind CSS 3.4.17
- **Forms** : react-hook-form + zod (validation)
- **Icons** : lucide-react + react-icons

### 4.2 Pages principales

#### Structure de routing (`client/src/App.tsx`)

```typescript
<Switch>
  {/* Public */}
  <Route path="/" component={Home} />
  <Route path="/login" component={Auth} />
  
  {/* Protected - Client */}
  <ProtectedRoute path="/dashboard" component={Dashboard} />
  <ProtectedRoute path="/evaluation" component={Evaluation} />
  <ProtectedRoute path="/trade-ins" component={History} />
  <ProtectedRoute path="/trade-ins/:id" component={TradeInDetail} />
  
  {/* Protected - Admin */}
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
    path="/admin/users" 
    component={UserManagement} 
    roles={["admin"]} 
  />
</Switch>
```

### 4.3 Flux utilisateur complet

#### 4.3.1 Flux Client (Soumission estimation)

```
┌─────────────────────────────────────────────────────────────┐
│                    FLUX CLIENT                               │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Connexion (/login)                                       │
│     │                                                        │
│     ▼                                                        │
│  2. Dashboard (/dashboard)                                   │
│     - Voir historique estimations                           │
│     - Bouton "Nouvelle estimation"                          │
│     │                                                        │
│     ▼                                                        │
│  3. Page Évaluation (/evaluation)                           │
│     │                                                        │
│     ├─▶ Étape 1: Capture photos guidée                      │
│     │   - Photo écran (front)                               │
│     │   - Photo dos (back)                                  │
│     │   - Photos côtés (left, right, bottom)                │
│     │   → Upload → OCR extraction (modèle, storage, S/N)   │
│     │                                                        │
│     ├─▶ Étape 2: Vérification informations                  │
│     │   - Modèle détecté automatiquement                    │
│     │   - Correction manuelle possible                      │
│     │                                                        │
│     ├─▶ Étape 3: Tests fonctionnels                         │
│     │   - Écran tactile ✓                                   │
│     │   - Caméras ✓                                         │
│     │   - Haut-parleurs ✓                                   │
│     │   - Face ID / Touch ID ✓                              │
│     │   - Batterie >80% ✓                                   │
│     │   - iCloud déconnecté ✓                               │
│     │                                                        │
│     ├─▶ Étape 4: Résumé tests                               │
│     │   - X tests réussis                                   │
│     │   - Y tests échoués                                   │
│     │   - ⚠️ Prix masqué (€XXX flouté)                     │
│     │                                                        │
│     ├─▶ Étape 5: Résultats estimation                       │
│     │   - Grade écran: B (justification IA)                 │
│     │   - Grade dos: A                                      │
│     │   - ⚠️ Prix toujours masqué ($XXX.XX flouté)         │
│     │   - Message: "Cliquez Soumettre pour validation"     │
│     │                                                        │
│     └─▶ Bouton "Soumettre pour validation"                  │
│         │                                                    │
│         ├─▶ POST /api/trade-ins                             │
│         │   { evaluationValue: 420, evaluationStatus: 'pending' }
│         │                                                    │
│         └─▶ Redirection → /trade-ins (Historique)           │
│             - Statut: "En attente de validation"            │
│             - Prix masqué jusqu'à validation admin          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

#### 4.3.2 Flux Admin (Validation)

```
┌─────────────────────────────────────────────────────────────┐
│                    FLUX ADMIN                                │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Notification Slack reçue                                 │
│     🔎 Nouvelle estimation à valider                         │
│     Partner: User #12 | Appareil: iPhone 13 Pro            │
│     Prix estimé: 420 MAD                                    │
│     ➡️ Vérifier : https://[domain]/admin/estimations/18     │
│     │                                                        │
│     ▼                                                        │
│  2. Clic lien Slack → Page Validation (/admin/estimations/18)│
│     │                                                        │
│     ├─▶ Affichage complet :                                 │
│     │   - Informations device (modèle, storage, S/N)        │
│     │   - Photos (écran, dos, côtés)                        │
│     │   - Grades IA (écran B, dos A)                        │
│     │   - Tests fonctionnels (résultats)                    │
│     │   - Prix calculé : 420 MAD                            │
│     │                                                        │
│     └─▶ Actions admin :                                     │
│         │                                                    │
│         ├─▶ Option A: "Valider l'estimation"                │
│         │   → PATCH /api/trade-ins/18/validate              │
│         │   → evaluationStatus = "validated"                │
│         │   → Notification in-app au client                 │
│         │   → Client voit maintenant le prix réel           │
│         │                                                    │
│         └─▶ Option B: "Demander révision"                   │
│             → PATCH /api/trade-ins/18/request-revision       │
│             → evaluationStatus = "revision"                  │
│             → adminValidationComment = "Photos floues..."    │
│             → Notification client: "Révision demandée"       │
│             → Client doit refaire l'estimation              │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

#### 4.3.3 Après validation

```
Client reçoit notification in-app :
  ✅ "Votre estimation a été validée !"
  → Prix maintenant visible : 420 MAD
  → Bouton "Accepter l'offre"

Client accepte :
  1. Remplir infos client (nom, adresse, CIN)
  2. Générer contrat PDF
  3. Signer électroniquement (canvas)
  4. POST /api/trade-ins/:id/signature
  5. Appareil ajouté à inventaire automatiquement
```

### 4.4 Composants majeurs

#### 4.4.1 `EvaluationResults` (`client/src/components/evaluation/evaluation-results.tsx`)

**Props** :
```typescript
{
  deviceInfo: DeviceInfo,
  evaluationValue: number,
  evaluationStatus: 'pending' | 'validated' | 'revision',
  valuationFactors: PricingFactors,
  tradeInId?: number,
  onSubmit: () => void,
  onAcceptOffer: () => void
}
```

**Logique d'affichage prix** :
```typescript
// Prix masqué SI :
// - Pas encore soumis (tradeInId null)
// - OU statut = 'pending' (en attente validation)

const isPriceHidden = !tradeInId || evaluationStatus === 'pending';

if (isPriceHidden) {
  return <span className="blur-sm select-none">$XXX.XX</span>;
}

// Prix visible SI validé
if (evaluationStatus === 'validated') {
  return <span>{evaluationValue.toFixed(2)} {currency}</span>;
}
```

#### 4.4.2 `GuidedPhotoCapture` (`client/src/components/evaluation/guided-photo-capture.tsx`)

Capture séquentielle guidée des photos :

```typescript
const partSequence = [
  { label: 'screen', instruction: 'Écran allumé face caméra' },
  { label: 'back', instruction: 'Dos du téléphone' },
  { label: 'sideLeft', instruction: 'Côté gauche' },
  { label: 'sideRight', instruction: 'Côté droit' },
  { label: 'bottom', instruction: 'Bas du téléphone' }
];

// Capture via MediaDevices API
navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });

// Stockage temporaire
const photos = partSequence.map(part => ({
  label: part.label,
  file: capturedFile,
  preview: URL.createObjectURL(capturedFile)
}));

onComplete(photos);
```

#### 4.4.3 `EstimationValidation` (`client/src/pages/admin/estimation-validation.tsx`)

Page admin de validation :

```typescript
const EstimationValidation = ({ params }: { params: { id: string } }) => {
  const { data: tradeIn } = useQuery({
    queryKey: ['/api/trade-ins', params.id],
    queryFn: () => fetch(`/api/trade-ins/${params.id}`).then(r => r.json())
  });
  
  const validateMutation = useMutation({
    mutationFn: () => apiRequest('PATCH', `/api/trade-ins/${params.id}/validate`),
    onSuccess: () => {
      toast({ title: "Estimation validée !" });
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
    }
  });
  
  const revisionMutation = useMutation({
    mutationFn: (comment: string) => 
      apiRequest('PATCH', `/api/trade-ins/${params.id}/request-revision`, { comment }),
    onSuccess: () => {
      toast({ title: "Révision demandée" });
    }
  });
  
  return (
    <div>
      <h1>Validation Estimation #{tradeIn.id}</h1>
      
      {/* Photos device */}
      <img src={tradeIn.photoUrl} alt="Device" />
      
      {/* Infos et grades */}
      <div>Modèle: {tradeIn.deviceModel}</div>
      <div>Grade écran: {extractGrade(tradeIn, 'screen')}</div>
      <div>Prix: {tradeIn.evaluationValue} MAD</div>
      
      {/* Actions */}
      <Button onClick={() => validateMutation.mutate()}>
        Valider
      </Button>
      <Button onClick={() => revisionMutation.mutate("Revoir photos")}>
        Demander révision
      </Button>
    </div>
  );
};
```

### 4.5 Design system

#### Couleurs (`client/src/index.css`)

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 221.2 83.2% 53.3%;
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96.1%;
  --accent: 210 40% 96.1%;
  --destructive: 0 84.2% 60.2%;
  --success: 142.1 76.2% 36.3%;
  --warning: 38 92% 50%;
  --muted: 210 40% 96.1%;
  --border: 214.3 31.8% 91.4%;
}

.dark {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
  --primary: 217.2 91.2% 59.8%;
  /* ... */
}
```

#### Composants shadcn utilisés

```
Button, Card, Dialog, Form, Input, Select, Textarea,
Table, Badge, Alert, Toast, Tabs, Sheet, Dropdown,
Skeleton, Progress, Avatar, Tooltip, Popover
```

#### Icônes

```typescript
import { 
  Check, X, AlertCircle, Upload, Camera, 
  ChevronLeft, ChevronRight, Smartphone, Settings 
} from 'lucide-react';

import { SiApple, SiSamsung, SiGoogle } from 'react-icons/si';
```

---

## 5. INTÉGRATIONS EXTERNES

### 5.1 Liste complète

| Service | Type | Fichier | Usage |
|---------|------|---------|-------|
| **Slack** | Notification | `notifySlack.ts`, `slack-service.ts` | Notifications admin (webhook) |
| **Google Gemini** | IA Vision | `gemini-service.ts` | Analyse images (gemini-2.5-pro) |
| **OpenAI** | IA Vision/Text | `openai-vision-service.ts`, `openai.ts` | GPT-4 Vision alternative |
| **Google Cloud Vision** | OCR/Vision | `vision-service.ts` | Fallback analyse |
| **Stripe** | Paiement | Routes configurées | Paiements (non actif) |
| **SendGrid** | Email | Configuré | Emails (non actif) |
| **Tesseract.js** | OCR | `ocr.ts` | Extraction texte images |

### 5.2 Slack Webhooks

**Configuration** :
```bash
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/T.../B.../...
NOTIFY_SLACK=1
```

**Payload envoyé** :
```json
{
  "text": "🔎 Nouvelle estimation à valider\nPartner: User #12 | Appareil: iPhone 13 Pro\nPrix estimé: 420 MAD\n➡️ Vérifier : https://[domain]/admin/estimations/18"
}
```

**Réponse attendue** : 200 OK

**Timeout** : 1.5 secondes (abort si dépassé)

### 5.3 Google Gemini API

**Configuration** :
```bash
GEMINI_API_KEY=AIzaSy...
```

**Endpoint** : `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent`

**Payload** (analyzeImage) :
```json
{
  "contents": [
    {
      "parts": [
        { "text": "Analysez cette image selon le barème A+/A/B/C/D..." },
        {
          "inlineData": {
            "mimeType": "image/jpeg",
            "data": "<base64_image_data>"
          }
        }
      ]
    }
  ],
  "generationConfig": {
    "temperature": 0.1,
    "maxOutputTokens": 4096,
    "topP": 0.95,
    "topK": 40
  },
  "safetySettings": [
    {
      "category": "HARM_CATEGORY_HATE_SPEECH",
      "threshold": "BLOCK_NONE"
    }
  ]
}
```

**Réponse attendue** :
```json
{
  "candidates": [
    {
      "content": {
        "parts": [
          {
            "text": "```json\n{\n  \"overall_grade\": \"B\",\n  \"grade_justification\": \"3 rayures distinctes visibles\",\n  \"screen_cracks_present\": false,\n  \"screen_scratch_count\": 3,\n  ...\n}\n```"
          }
        ]
      }
    }
  ]
}
```

**Post-traitement** :
```typescript
const text = response.candidates[0].content.parts[0].text;
const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
const data = JSON.parse(jsonMatch[1]);
return data;
```

### 5.4 OpenAI GPT-4 Vision

**Configuration** :
```bash
OPENAI_API_KEY=sk-proj-...
```

**Endpoint** : `https://api.openai.com/v1/chat/completions`

**Payload** :
```json
{
  "model": "gpt-4-vision-preview",
  "messages": [
    {
      "role": "user",
      "content": [
        { "type": "text", "text": "Analysez l'écran de ce smartphone..." },
        {
          "type": "image_url",
          "image_url": {
            "url": "data:image/jpeg;base64,<base64_data>"
          }
        }
      ]
    }
  ],
  "max_tokens": 1000,
  "temperature": 0.1
}
```

### 5.5 Stripe (configuré, non actif)

**Configuration** :
```bash
STRIPE_SECRET_KEY=sk_test_...
```

**Utilisation prévue** :
- Achat de crédits utilisateurs
- Paiements de rachats (future fonctionnalité)

**Routes préparées** (non implémentées) :
```typescript
POST /api/stripe/create-payment-intent
POST /api/stripe/create-checkout-session
POST /api/webhooks/stripe
```

---

## 6. NOTIFICATIONS & FLUX AUTOMATISÉS

### 6.1 Types de notifications

#### 6.1.1 Notifications Slack (Admin)

**Événements déclencheurs** :

| Événement | Message Slack | Lien |
|-----------|---------------|------|
| Nouvelle estimation soumise | "🔎 Nouvelle estimation à valider" | `/admin/estimations/:id` |
| Trade-in sans évaluation | "🆕 Trade-In #X créé" | N/A |

**Mécanisme** :
- Appel synchrone à `notifySlackMinimal(message)`
- Fetch POST vers webhook Slack
- Timeout 1.5s (non-bloquant)
- Log succès/échec dans console

#### 6.1.2 Notifications In-App (Client)

**Événements déclencheurs** :

| Événement | Notification | Icône |
|-----------|--------------|-------|
| Estimation validée | "Votre estimation a été validée !" | ✅ CheckCircle |
| Révision demandée | "Révision demandée pour votre estimation" | ⚠️ AlertCircle |
| Contrat généré | "Votre contrat est prêt" | 📄 FileText |

**Mécanisme** :
```typescript
// Serveur (routes.ts)
await notificationService.createNotification({
  userId: tradeIn.userId,
  tradeInId: tradeIn.id,
  type: 'success',
  title: 'Estimation validée',
  message: 'Votre estimation a été validée par nos experts',
  iconName: 'CheckCircle',
  priority: 'high'
});

// Client (polling ou fetch)
const { data: notifications } = useQuery({
  queryKey: ['/api/notifications'],
  refetchInterval: 30000 // Toutes les 30s
});
```

**Affichage** :
```typescript
<NotificationBell count={unreadCount} />
<NotificationList notifications={notifications} onMarkRead={handleMarkRead} />
```

### 6.2 Flux automatisés

#### 6.2.1 Workflow validation estimation

```
CLIENT SOUMET
  ↓
POST /api/trade-ins { evaluationValue: 420, evaluationStatus: 'pending' }
  ↓
SERVEUR
  ├─▶ Créer trade-in en DB
  ├─▶ Envoyer notification Slack (webhook)
  │   "🔎 Nouvelle estimation à valider | Vérifier: [lien]"
  └─▶ Retourner trade-in au client
  ↓
ADMIN REÇOIT SLACK
  ↓
ADMIN CLIQUE LIEN
  ↓
Page /admin/estimations/18
  ├─▶ Affiche photos, grades, prix
  └─▶ Actions: [Valider] [Révision]
  ↓
ADMIN VALIDE
  ↓
PATCH /api/trade-ins/18/validate
  ↓
SERVEUR
  ├─▶ Update evaluationStatus = 'validated'
  ├─▶ Créer notification in-app pour client
  │   { type: 'success', message: 'Estimation validée !' }
  └─▶ Invalider cache React Query
  ↓
CLIENT VOIT NOTIFICATION
  ├─▶ Badge notification (+1)
  ├─▶ Message: "Estimation validée !"
  └─▶ Prix maintenant visible sur page /trade-ins
```

#### 6.2.2 Ajout automatique à l'inventaire

```
CLIENT SIGNE CONTRAT
  ↓
POST /api/trade-ins/:id/signature { signature: base64 }
  ↓
SERVEUR
  ├─▶ Update status = 'signed'
  ├─▶ Sauvegarder signature
  ├─▶ Appeler addToInventoryAfterSignature()
  │   └─▶ Créer entrée dans partner_inventory
  │       { brand, model, condition, quantity: 1, price: evaluationValue }
  └─▶ Update inventoryStatus = 'in_inventory'
```

---

## 7. IA / AUTOMATISATION

### 7.1 Modèles d'IA utilisés

| Modèle | Provider | Usage | Temps moyen |
|--------|----------|-------|-------------|
| **gemini-2.5-pro** | Google | Analyse cosmétique écran/dos | 15-20s |
| **gpt-4-vision-preview** | OpenAI | Analyse alternative | 10-15s |
| **Google Cloud Vision** | Google | OCR + détection labels | 2-5s |
| **Tesseract.js** | Local | OCR extraction texte | 3-8s |

### 7.2 Analyse Gemini (principal)

**Prompt système** (résumé) :
```
Vous êtes un évaluateur expert d'écrans de smartphone.
Analysez l'image selon le barème officiel :

A+ : Aucune rayure visible
A  : Quelques micro-rayures fines
B  : 1-4 rayures profondes et distinctes
C  : Nombreuses rayures, pas de fissure
D  : Au moins une fissure/éclat

RÈGLES STRICTES :
- Rayure distincte = profonde + >5mm longueur
- Fissure = D automatique
- Ignorer reflets lumineux
- Basez-vous uniquement sur preuves visuelles claires

Retournez JSON avec structure :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "...",
  "screen_cracks_present": boolean,
  "screen_scratch_count": number,
  "prominent_scratches": [{ "location": "...", "description": "..." }]
}
```

**Paramètres génération** :
```typescript
{
  temperature: 0.1,      // Déterministe
  maxOutputTokens: 4096,
  topP: 0.95,
  topK: 40
}
```

**Post-traitement** :
```typescript
// 1. Extraction JSON depuis markdown
const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
const cleanJson = jsonMatch ? jsonMatch[1] : text;

// 2. Parsing
const analysis = JSON.parse(cleanJson);

// 3. Validation
if (!['A+', 'A', 'B', 'C', 'D'].includes(analysis.overall_grade)) {
  throw new Error('Grade invalide');
}

// 4. Stockage dans DB
await storage.saveAnalysisResult(tradeInId, analysis);

// 5. Calcul prix avec grade
const price = await calculatePriceFromGrade(
  basePrice,
  analysis.overall_grade,
  partType: 'screen'
);
```

### 7.3 OCR (Tesseract.js)

**Extraction informations device** :

```typescript
import Tesseract from 'tesseract.js';

async function extractDeviceInfo(imageUrl: string) {
  // 1. OCR
  const result = await Tesseract.recognize(imageUrl, 'eng', {
    logger: m => console.log(m.progress)
  });
  
  const text = result.data.text;
  
  // 2. Extraction patterns
  const modelPattern = /iPhone\s+\d+\s+(Pro|Plus|Max)?/i;
  const storagePattern = /(\d+)\s*(GB|TB)/i;
  const serialPattern = /[A-Z0-9]{10,}/;
  
  const model = text.match(modelPattern)?.[0];
  const storage = text.match(storagePattern)?.[0];
  const serial = text.match(serialPattern)?.[0];
  
  // 3. Détection marque
  let brand = 'Unknown';
  if (/iPhone|iPad/i.test(text)) brand = 'Apple';
  else if (/Samsung|Galaxy/i.test(text)) brand = 'Samsung';
  else if (/Pixel/i.test(text)) brand = 'Google';
  
  return {
    deviceModel: model || 'Unknown',
    deviceType: 'smartphone',
    brand,
    storage,
    serialNumber: serial,
    rawText: text
  };
}
```

### 7.4 A/B Testing des modèles

**Service** (`ab-test-service.ts`) :

```typescript
class ABTestService {
  async compareModels(imagePath: string) {
    const [geminiResult, openaiResult, visionResult] = await Promise.all([
      geminiService.analyzeImage(imagePath),
      openaiVisionService.analyzeImage(imagePath),
      visionService.analyzeImage(imagePath)
    ]);
    
    return {
      gemini: { grade: geminiResult.overall_grade, time: geminiResult.time },
      openai: { grade: openaiResult.overall_grade, time: openaiResult.time },
      vision: { grade: visionResult.overall_grade, time: visionResult.time }
    };
  }
  
  async logComparison(results: any) {
    await storage.saveABTest({
      geminiGrade: results.gemini.grade,
      openaiGrade: results.openai.grade,
      agreement: results.gemini.grade === results.openai.grade,
      timestamp: new Date()
    });
  }
}
```

---

## 8. SÉCURITÉ & PERFORMANCES

### 8.1 Authentification & Autorisation

**Session** :
```typescript
// Stockage en DB (PostgreSQL via connect-pg-simple)
store: new (require('connect-pg-simple')(session))({ 
  pool: db,
  tableName: 'session'
})

// Cookie sécurisé
cookie: {
  httpOnly: true,                    // Anti XSS
  secure: process.env.NODE_ENV === 'production', // HTTPS uniquement
  sameSite: 'lax',                   // Anti CSRF
  maxAge: 7 * 24 * 60 * 60 * 1000   // 7 jours
}
```

**Middleware authentification** :
```typescript
function authenticate(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  req.user = req.session.user;
  next();
}

function authorize(roles: string[]) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Unauthorized" });
    }
    next();
  };
}
```

**Rôles** :
- `client` : Soumettre estimations, voir ses propres trade-ins
- `mid_admin` : Valider estimations, gérer pricing
- `admin` : Accès complet (users, prompts, config)

### 8.2 Protection données

**Hachage mots de passe** :
```typescript
import bcrypt from 'bcryptjs';

// Inscription
const hashedPassword = bcrypt.hashSync(password, 12); // 12 salt rounds

// Connexion
const isValid = bcrypt.compareSync(inputPassword, storedHash);
```

**Validation données** :
```typescript
import { z } from 'zod';

// Toutes les entrées validées avec Zod
const tradeInData = insertTradeInSchema.parse(req.body);
```

**Pas de secrets côté client** :
- Toutes les clés API (Gemini, OpenAI, Slack) sont côté serveur
- Variables d'environnement jamais exposées au frontend

### 8.3 CORS & Headers

```typescript
app.use(cors({
  origin: "*",  // En prod: limiter aux domaines autorisés
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));
```

**Headers sécurité** (à ajouter pour prod) :
```typescript
// Helmet.js recommandé
helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"]
    }
  }
})
```

### 8.4 Performances

**Cache React Query** :
```typescript
// Configuration globale
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,      // 5 min
      cacheTime: 10 * 60 * 1000,     // 10 min
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});
```

**Invalidation ciblée** :
```typescript
// Après mutation
queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
```

**Optimisations images** :
- Compression côté client avant upload (limite 10MB)
- Stockage temporaire (nettoyage automatique après traitement)
- Pas de stockage permanent des photos (seulement 1 URL par trade-in)

**Pagination** (à implémenter) :
```typescript
// Actuellement : pas de pagination
// Recommandation pour migration :
GET /api/trade-ins?page=1&limit=20
```

**Compression** :
```typescript
// À ajouter pour prod
import compression from 'compression';
app.use(compression());
```

### 8.5 Logs & Erreurs

**Logs backend** :
```typescript
// Middleware logging (index.ts)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (req.path.startsWith("/api")) {
      console.log(`${req.method} ${req.path} ${res.statusCode} in ${duration}ms`);
    }
  });
  next();
});
```

**Gestion erreurs** :
```typescript
// Middleware global (index.ts)
app.use((err, req, res, next) => {
  console.error('Erreur capturée:', err);
  const status = err.status || 500;
  const message = err.message || "Internal Server Error";
  res.status(status).json({ message });
});

// Try/catch dans routes
try {
  const result = await storage.getTradeIn(id);
  res.json(result);
} catch (error) {
  console.error('Erreur route:', error);
  res.status(500).json({ message: 'Failed to fetch trade-in' });
}
```

**Logs Gemini** :
```typescript
console.log(`DIAGNOSTIC GEMINI - Demande d'analyse`);
console.log(`DIAGNOSTIC GEMINI - Modèle: ${MODEL_NAME}`);
console.log(`DIAGNOSTIC GEMINI - Durée: ${Date.now() - startTime}ms`);
```

---

## 9. RÉSUMÉ EXÉCUTIF

### 9.1 Fonctionnement général (Vue haute altitude)

L'application **Trade-In Evaluation Platform** est une solution SaaS complète pour l'évaluation automatisée de smartphones en reprise. Voici le parcours complet :

**Flux de A à Z** :

1. **Soumission Client** :
   - Le client se connecte et accède à `/evaluation`
   - Il capture 5 photos guidées (écran, dos, côtés) via MediaDevices API
   - Upload des photos → Serveur extrait automatiquement le modèle et le numéro de série via OCR (Tesseract.js)
   - Le client complète des tests fonctionnels (checklist : tactile, caméra, batterie, Face ID, iCloud)
   - Les photos sont analysées par **Gemini 2.5 Pro** qui attribue des grades cosmétiques (A+, A, B, C, D) pour l'écran et le dos
   - Le système calcule automatiquement un prix de reprise basé sur : `Prix de base × Coefficient écran × Coefficient dos × Facteurs marché`
   - **IMPORTANT** : Le prix reste **masqué et flouté** ($XXX.XX) jusqu'à validation admin
   - Le client clique sur "Soumettre pour validation" → `POST /api/trade-ins` avec `evaluationStatus = "pending"`

2. **Notification Admin** :
   - Le serveur envoie immédiatement une notification **Slack webhook** à l'équipe admin
   - Format : "🔎 Nouvelle estimation à valider | User #12 | iPhone 13 Pro | 420 MAD | Vérifier: [lien direct]"
   - Le lien pointe directement vers `/admin/estimations/18` avec toutes les photos et détails

3. **Validation Admin** :
   - L'admin clique sur le lien Slack et accède à la page de validation
   - Il voit : photos HD, grades IA, tests fonctionnels, prix calculé (420 MAD)
   - **Option A** : Admin valide → `PATCH /api/trade-ins/18/validate` → `evaluationStatus = "validated"`
   - **Option B** : Admin demande révision → `evaluationStatus = "revision"` + commentaire → client doit refaire
   - Une notification in-app est créée pour le client

4. **Après Validation** :
   - Le client reçoit une notification : "✅ Votre estimation a été validée !"
   - Le prix devient maintenant **visible** (420 MAD)
   - Le client peut accepter l'offre, remplir ses informations (nom, adresse, CIN), signer électroniquement
   - Génération automatique d'un contrat PDF avec signature
   - L'appareil est ajouté automatiquement à l'inventaire interne (`partner_inventory`)

5. **Gestion Post-Validation** :
   - L'admin peut suivre l'inventaire, gérer les composants de réparation, consulter les KPIs marché
   - Le système propose des recommandations de prix dynamiques basées sur : stock, rotation, aging penalty
   - Les données de marché (Excel upload) permettent d'ajuster les prix de reprise automatiquement

### 9.2 Migration vers Google AI Studio

**Architecture cible pour réimplémentation** :

```
┌─────────────────────────────────────────────────────────────┐
│              MIGRATION GOOGLE AI STUDIO                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  BACKEND (Google Cloud Run / App Engine)                     │
│  ├─▶ Node.js + Express.js (conservé)                        │
│  ├─▶ PostgreSQL (Cloud SQL ou Supabase)                     │
│  └─▶ Session → Cloud Firestore ou Redis (Memorystore)       │
│                                                              │
│  AI SERVICES                                                 │
│  ├─▶ Google AI Studio API (Gemini 2.5 Pro)                  │
│  ├─▶ Vertex AI (pour Gemini en production)                  │
│  ├─▶ Cloud Vision API (OCR + labels)                        │
│  └─▶ Document AI (OCR avancé)                               │
│                                                              │
│  STORAGE                                                     │
│  ├─▶ Cloud Storage (images temporaires)                     │
│  └─▶ Cloud CDN (cache images)                               │
│                                                              │
│  NOTIFICATIONS                                               │
│  ├─▶ Cloud Pub/Sub (événements asynchrones)                 │
│  ├─▶ Slack Webhooks (conservé)                              │
│  └─▶ Firebase Cloud Messaging (notifications push)          │
│                                                              │
│  FRONTEND (Firebase Hosting ou Cloud Run)                    │
│  ├─▶ React + Vite (conservé)                                │
│  └─▶ Authentification : Firebase Auth ou Identity Platform  │
│                                                              │
│  PAYMENTS                                                    │
│  └─▶ Stripe (conservé) ou Google Pay                        │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Étapes de migration** :

1. **Base de données** :
   - Migrer PostgreSQL vers **Cloud SQL** (PostgreSQL managé)
   - OU utiliser **Supabase** (PostgreSQL + auth + realtime)
   - Conserver Drizzle ORM (compatible)

2. **Backend** :
   - Déployer sur **Cloud Run** (conteneurisation via Dockerfile)
   - Variables d'environnement → **Secret Manager**
   - Sessions → **Cloud Memorystore (Redis)** ou **Firestore**

3. **IA** :
   - Remplacer appels Gemini par **Vertex AI API** (plus stable en prod)
   - Endpoint : `https://[REGION]-aiplatform.googleapis.com/v1/projects/[PROJECT]/locations/[REGION]/publishers/google/models/gemini-2.5-pro:predict`
   - Conserver même structure de prompt
   - Alternative : **Google AI Studio** pour prototypage rapide

4. **Stockage fichiers** :
   - Images uploadées → **Cloud Storage bucket**
   - CDN → **Cloud CDN** pour cache
   - Nettoyage automatique via **Lifecycle policies**

5. **Notifications** :
   - Slack webhooks (conservé identique)
   - Notifications in-app → **Firebase Cloud Messaging**
   - Événements → **Cloud Pub/Sub** (architecture événementielle)

6. **Frontend** :
   - Build production : `npm run build`
   - Déployer sur **Firebase Hosting** (CDN global gratuit)
   - OU Cloud Run (si SSR nécessaire)

7. **Authentification** :
   - Option A : Conserver sessions Express (compatible Cloud Run)
   - Option B : Migrer vers **Firebase Auth** (Google, email/password)
   - Option C : **Identity Platform** (version entreprise Firebase Auth)

8. **Monitoring** :
   - **Cloud Logging** (logs centralisés)
   - **Cloud Monitoring** (métriques, alertes)
   - **Cloud Trace** (performance)
   - **Error Reporting** (bugs en prod)

**Coûts estimés Google Cloud** (usage modéré) :
- Cloud Run : ~5-20$/mois (auto-scale)
- Cloud SQL (PostgreSQL) : ~25-50$/mois (db-f1-micro)
- Cloud Storage : ~0.02$/GB/mois
- Vertex AI (Gemini) : ~0.00025$/1K chars input, ~0.0005$/1K chars output
- Cloud Vision API : ~1.50$/1000 images
- Firebase Hosting : Gratuit (10 GB/mois)

**Total estimé** : 40-80$/mois pour <1000 estimations/mois

---

## 10. DIAGRAMME ASCII - ARCHITECTURE

```
┌──────────────────────────────────────────────────────────────────┐
│                     ARCHITECTURE COMPLÈTE                         │
│                  Trade-In Evaluation Platform                     │
└──────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT (Browser)                         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  React 18 + TypeScript + Vite                             │  │
│  │  - Pages: /evaluation, /trade-ins, /admin/estimations    │  │
│  │  - State: TanStack Query (cache + mutations)              │  │
│  │  - UI: shadcn/ui (Radix + Tailwind)                       │  │
│  │  - Forms: react-hook-form + zod                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              ▲                                   │
│                              │ HTTPS (fetch)                     │
│                              ▼                                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Session Cookie (httpOnly, secure, sameSite: lax)        │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     BACKEND (Node.js + Express)                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  index.ts → registerRoutes(app) → routes.ts              │  │
│  │                                                            │  │
│  │  Middlewares:                                              │  │
│  │  - express.json()                                          │  │
│  │  - cors({ origin: "*", credentials: true })                │  │
│  │  - session({ store: PostgreSQL, cookie: secure })          │  │
│  │  - authenticate (vérif session)                            │  │
│  │  - authorize(roles) (vérif admin/client)                   │  │
│  │                                                            │  │
│  │  Routes principales:                                       │  │
│  │  - POST   /api/auth/register                               │  │
│  │  - POST   /api/auth/login                                  │  │
│  │  - POST   /api/trade-ins                                   │  │
│  │  - PATCH  /api/trade-ins/:id/validate                      │  │
│  │  - POST   /api/upload (Multer)                             │  │
│  │  - POST   /api/analyze-gemini                              │  │
│  │  - GET    /api/notifications                               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                    ┌─────────┴─────────┐                        │
│                    ▼                   ▼                        │
│  ┌─────────────────────┐   ┌──────────────────────┐            │
│  │  Services Backend    │   │  External APIs       │            │
│  │  - gemini-service    │   │  - Slack Webhook     │            │
│  │  - pricing-service   │   │  - Gemini API        │            │
│  │  - notification      │   │  - OpenAI API        │            │
│  │  - inventory         │   │  - Stripe API        │            │
│  │  - ocr (Tesseract)   │   │  - SendGrid          │            │
│  └─────────────────────┘   └──────────────────────┘            │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                DATABASE (PostgreSQL - Neon)                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Drizzle ORM                                              │  │
│  │                                                            │  │
│  │  Tables principales:                                       │  │
│  │  - users (id, username, password, role, credits)          │  │
│  │  - trade_ins (id, userId, evaluationValue, status)        │  │
│  │  - notifications (id, userId, message, read)              │  │
│  │  - device_pricing (model, basePrice, upcharges)           │  │
│  │  - grade_discounts (type, grade, discountPercentage)      │  │
│  │  - market_data (model, stock, sellThrough, agingPenalty)  │  │
│  │  - component_inventory (type, quantity, cost)             │  │
│  │  - prompt_configs (name, prompt, isActive)                │  │
│  │                                                            │  │
│  │  Session Store (connect-pg-simple):                        │  │
│  │  - session (sid, sess, expire)                            │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘

FLUX DE DONNÉES - Soumission Estimation
========================================

[1] CLIENT                                 [2] SERVEUR
    │                                          │
    ├─▶ Capture 5 photos                      │
    │   (screen, back, sides)                 │
    │                                          │
    ├─▶ POST /api/upload                      │
    │   { file: image, partType: 'screen' }   │
    │                                          ├─▶ Multer save to /tmp
    │                                          ├─▶ OCR (Tesseract.js)
    │                                          │   Extract: model, storage, S/N
    │   ◀────────────────────────────────────┤
    │   { deviceModel, serialNumber }         │
    │                                          │
    ├─▶ Checklist tests fonctionnels          │
    │   { touchscreen: true, camera: true }   │
    │                                          │
    ├─▶ POST /api/analyze-gemini              │
    │   { imagePaths: [...] }                 │
    │                                          ├─▶ Gemini API
    │                                          │   (15-20s)
    │   ◀────────────────────────────────────┤   Grade: B
    │   { screenGrade: 'B', backGrade: 'A' }  │
    │                                          │
    ├─▶ Affichage résultat                    │
    │   Prix: €XXX (FLOUTÉ)                   │
    │                                          │
    ├─▶ Clic "Soumettre"                      │
    │   POST /api/trade-ins                   │
    │   { evaluationValue: 420,               │
    │     evaluationStatus: 'pending' }       │
    │                                          ├─▶ Save to DB
    │                                          ├─▶ Slack Webhook
    │                                          │   "Nouvelle estimation #18"
    │   ◀────────────────────────────────────┤
    │   { id: 18, status: 'pending' }         │
    │                                          │
    └─▶ Redirect /trade-ins                   │
        Prix toujours masqué                  │


[3] ADMIN                                  [4] SERVEUR
    │                                          │
    ├─▶ Reçoit Slack notification              │
    │   "Vérifier: [lien]"                     │
    │                                          │
    ├─▶ GET /admin/estimations/18             │
    │                                          ├─▶ Fetch from DB
    │   ◀────────────────────────────────────┤
    │   { photos, grades, price: 420 MAD }    │
    │                                          │
    ├─▶ Valide estimation                      │
    │   PATCH /api/trade-ins/18/validate      │
    │                                          ├─▶ Update evaluationStatus = 'validated'
    │                                          ├─▶ Create notification
    │                                          │   { userId, message: "Validée !" }
    │   ◀────────────────────────────────────┤
    │   { success: true }                     │


[5] CLIENT (après validation)
    │
    ├─▶ GET /api/notifications
    │   ◀── [{ message: "Estimation validée !" }]
    │
    ├─▶ GET /api/trade-ins
    │   ◀── [{ id: 18, evaluationStatus: 'validated',
    │           evaluationValue: 420 }]   ← PRIX VISIBLE
    │
    └─▶ Accepte offre → Signature → Inventaire
```

---

## 11. CHECKLIST DE RÉIMPLÉMENTATION

Pour réimplémenter cette application sur Google AI Studio (ou autre plateforme) :

### 11.1 Backend

- [ ] Configurer PostgreSQL (Cloud SQL ou Supabase)
- [ ] Installer Drizzle ORM et configurer connexion
- [ ] Créer schéma DB (13 tables principales)
- [ ] Implémenter authentification bcrypt + sessions
- [ ] Créer middleware authenticate/authorize
- [ ] Implémenter routes API (25+ endpoints)
- [ ] Configurer Gemini API (gemini-2.5-pro)
- [ ] Créer service d'analyse d'images
- [ ] Implémenter calcul de prix dynamique
- [ ] Configurer Slack webhook
- [ ] Implémenter service de notifications
- [ ] Configurer upload fichiers (Multer ou Cloud Storage)
- [ ] Implémenter OCR (Tesseract.js ou Cloud Vision)
- [ ] Créer génération PDF/contrats

### 11.2 Frontend

- [ ] Configurer React + Vite + TypeScript
- [ ] Installer TanStack Query + Wouter + shadcn/ui
- [ ] Créer pages principales (10+ pages)
- [ ] Implémenter capture photos guidée
- [ ] Créer formulaires validation (react-hook-form + zod)
- [ ] Implémenter affichage grades IA
- [ ] Créer logique masquage prix (flou jusqu'à validation)
- [ ] Implémenter notifications in-app
- [ ] Créer page validation admin
- [ ] Implémenter signature électronique

### 11.3 Intégrations

- [ ] Configurer Slack webhook
- [ ] Obtenir clé API Gemini/Vertex AI
- [ ] (Optionnel) Configurer OpenAI API
- [ ] (Optionnel) Configurer Stripe
- [ ] (Optionnel) Configurer SendGrid

### 11.4 Déploiement

- [ ] Créer Dockerfile pour backend
- [ ] Déployer sur Cloud Run ou App Engine
- [ ] Configurer variables d'environnement (Secret Manager)
- [ ] Build frontend (`npm run build`)
- [ ] Déployer sur Firebase Hosting ou Cloud Run
- [ ] Configurer domaine personnalisé
- [ ] Activer HTTPS/SSL
- [ ] Configurer monitoring (Cloud Logging)

---

## CONCLUSION

Cette application est une plateforme SaaS complète et fonctionnelle pour l'évaluation automatisée de smartphones en reprise. Elle combine :

- **Vision par IA** (Gemini 2.5 Pro) pour notation cosmétique précise
- **Workflow de validation manuelle** avec notifications Slack temps réel
- **Masquage de prix** jusqu'à validation admin (sécurité business)
- **Calcul de prix dynamique** basé sur grades, marché et KPIs
- **Architecture moderne** (React + Express + PostgreSQL + Drizzle)
- **Prête pour production** avec authentification sécurisée et gestion inventaire

La migration vers Google AI Studio/Cloud nécessiterait principalement :
1. Remplacer Gemini API par Vertex AI (stabilité prod)
2. Migrer PostgreSQL vers Cloud SQL
3. Déployer backend sur Cloud Run
4. Héberger frontend sur Firebase Hosting

Le code est bien structuré, modulaire et documenté, facilitant toute réimplémentation ou extension future.
