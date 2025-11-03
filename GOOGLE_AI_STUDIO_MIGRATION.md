# Migration Google AI Studio - Architecture Agents IA

## Traduction fonctionnelle complète pour réimplémentation en architecture d'agents autonomes

**Version** : 1.0  
**Date** : 31 Octobre 2025  
**Application** : Trade-In Evaluation Platform  
**Cible** : Google AI Studio (Gemini / Vertex AI)

---

## 🧩 1. VUE D'ENSEMBLE

### 1.1 Type et objectif

**Type** : SaaS B2B/B2C - Plateforme de reprise automatisée de smartphones  
**Objectif** : Évaluation IA multi-critères (cosmétique + fonctionnelle) avec validation humaine dans la boucle

### 1.2 Architecture générale actuelle

```
┌─────────────────────────────────────────────────────────────────┐
│                    ARCHITECTURE ACTUELLE                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  FRONTEND (React + Vite)                                         │
│  ├─ Pages : /evaluation, /dashboard, /admin/estimations/:id     │
│  ├─ State : TanStack Query (cache API)                          │
│  └─ UI : shadcn/ui + Tailwind CSS                               │
│                                                                  │
│  BACKEND (Express.js + TypeScript)                               │
│  ├─ Routes : 25+ endpoints REST                                 │
│  ├─ Auth : bcrypt + sessions PostgreSQL                         │
│  ├─ Storage : Drizzle ORM                                       │
│  └─ Files : Multer (upload temporaire)                          │
│                                                                  │
│  DATABASE (PostgreSQL - Neon)                                    │
│  ├─ 13 tables principales                                       │
│  ├─ Relations : users ↔ trade_ins ↔ notifications               │
│  └─ Session store                                               │
│                                                                  │
│  INTÉGRATIONS EXTERNES                                           │
│  ├─ IA : Gemini 2.5 Pro (vision), OpenAI GPT-4 Vision           │
│  ├─ Notifications : Slack webhooks                              │
│  ├─ OCR : Tesseract.js (extraction texte)                       │
│  ├─ Paiements : Stripe (configuré)                              │
│  └─ Email : SendGrid (configuré)                                │
│                                                                  │
│  AUTOMATIONS                                                     │
│  ├─ Analyse cosmétique IA (grades A+ → D)                       │
│  ├─ Calcul prix dynamique (base × coefficients × marché)        │
│  ├─ Notification admin temps réel (Slack)                       │
│  └─ Workflow validation 3 états (pending → validated/revision)  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 1.3 Flux utilisateur complet (diagramme logique)

```
┌──────────────────────────────────────────────────────────────────────┐
│                      FLUX UTILISATEUR COMPLET                         │
└──────────────────────────────────────────────────────────────────────┘

┌────────────┐
│   CLIENT   │
└─────┬──────┘
      │
      │ [1] Connexion
      ├──────────────────▶ POST /api/auth/login
      │                   { username, password }
      │                   ◀─── { user, sessionId }
      │
      │ [2] Nouvelle estimation
      ├──────────────────▶ GET /evaluation
      │
      │ [3] Capture photos guidée (5 parties)
      │    ┌──────────────────────────────────────┐
      │    │ • Écran (front) : OCR + analyse      │
      │    │ • Dos (back) : matériau + rayures    │
      │    │ • Côtés (left/right/bottom)          │
      │    └──────────────────────────────────────┘
      │
      │ [4] Upload + OCR
      ├──────────────────▶ POST /api/upload
      │                   { file: image, partType: 'screen' }
      │                   │
      │                   ├─▶ Tesseract.js OCR
      │                   │   Extract: modèle, storage, S/N
      │                   │
      │                   ◀─── { deviceModel: "iPhone 13 Pro",
      │                          storage: "256GB",
      │                          serialNumber: "FXXXX" }
      │
      │ [5] Tests fonctionnels (checklist)
      │    ┌──────────────────────────────────────┐
      │    │ ✓ Écran tactile OK                   │
      │    │ ✓ Caméras avant/arrière OK           │
      │    │ ✓ Face ID / Touch ID OK              │
      │    │ ✓ Batterie >80%                      │
      │    │ ✗ iCloud déconnecté                  │
      │    └──────────────────────────────────────┘
      │
      │ [6] Analyse IA cosmétique
      ├──────────────────▶ POST /api/analyze-gemini
      │                   { imagePaths: [screen.jpg, back.jpg, ...] }
      │                   │
      │                   ├─▶ GEMINI 2.5 PRO (Vision API)
      │                   │   Prompt: "Analyse selon barème A+/A/B/C/D..."
      │                   │   Temps: ~15-20 secondes
      │                   │
      │                   │   Analyse:
      │                   │   • Détection fissures (D automatique)
      │                   │   • Comptage rayures distinctes (>5mm)
      │                   │   • Identification matériau (verre, titane, alu)
      │                   │   • Justification textuelle
      │                   │
      │                   ◀─── {
      │                     "screen": {
      │                       "overall_grade": "B",
      │                       "grade_justification": "3 rayures distinctes",
      │                       "screen_cracks_present": false,
      │                       "screen_scratch_count": 3
      │                     },
      │                     "back": {
      │                       "overall_grade": "A",
      │                       "material": "glass",
      │                       "scratches": []
      │                     }
      │                   }
      │
      │ [7] Calcul prix dynamique
      │     │
      │     ├─▶ Serveur : calculateDynamicPrice()
      │     │   • Prix base : 600 MAD (iPhone 13 Pro 256GB)
      │     │   • Grade écran B : -15% = 510 MAD
      │     │   • Grade dos A : -3% = 494.70 MAD
      │     │   • Aging penalty (30j stock) : -5% = 470 MAD
      │     │   • Arrondi : 470 MAD
      │     │
      │     ◀─── { evaluationValue: 470 }
      │
      │ [8] Affichage résultat (PRIX MASQUÉ)
      │    ┌──────────────────────────────────────┐
      │    │ Appareil : iPhone 13 Pro 256GB       │
      │    │ Grade écran : B                      │
      │    │ Grade dos : A                        │
      │    │ Estimation : €XXX (flouté) ◀─────────┼─ MASQUÉ
      │    │                                       │
      │    │ [Soumettre pour validation]          │
      │    └──────────────────────────────────────┘
      │
      │ [9] Soumission
      ├──────────────────▶ POST /api/trade-ins
      │                   {
      │                     deviceModel: "iPhone 13 Pro",
      │                     evaluationValue: 470,
      │                     evaluationStatus: "pending",  ◀─── ÉTAT INITIAL
      │                     ocrResults: {...},
      │                     featureChecklist: {...}
      │                   }
      │                   │
      │                   ├─▶ Save to DB
      │                   │
      │                   ├─▶ NOTIFICATION SLACK ★
      │                   │   POST https://hooks.slack.com/services/...
      │                   │   {
      │                   │     "text": "🔎 Nouvelle estimation à valider\n
      │                   │              Partner: User #12\n
      │                   │              Appareil: iPhone 13 Pro\n
      │                   │              Prix estimé: 470 MAD\n
      │                   │              ➡️ Vérifier: https://[domain]/admin/estimations/18"
      │                   │   }
      │                   │
      │                   ◀─── { id: 18, evaluationStatus: "pending" }
      │
      │ [10] Redirect historique
      └──────────────────▶ GET /trade-ins
                          ◀─── Liste estimations (prix masqué si pending)


┌────────────┐
│   ADMIN    │
└─────┬──────┘
      │
      │ [11] Notification Slack reçue
      │      "🔎 Nouvelle estimation à valider | Vérifier: [lien]"
      │
      │ [12] Clic lien Slack
      ├──────────────────▶ GET /admin/estimations/18
      │                   │
      │                   ├─▶ Fetch trade-in + photos
      │                   │
      │                   ◀─── {
      │                     id: 18,
      │                     deviceModel: "iPhone 13 Pro",
      │                     evaluationValue: 470,
      │                     evaluationStatus: "pending",
      │                     photoUrl: "https://...",
      │                     ocrResults: {...},
      │                     grades: { screen: "B", back: "A" }
      │                   }
      │
      │ [13] Page validation affiche:
      │    ┌──────────────────────────────────────────────────┐
      │    │ Estimation #18 - iPhone 13 Pro 256GB            │
      │    │                                                  │
      │    │ 📸 Photos:                                       │
      │    │ [img écran] [img dos] [img côtés]              │
      │    │                                                  │
      │    │ 🎯 Grades IA:                                    │
      │    │ • Écran: B (3 rayures distinctes)              │
      │    │ • Dos: A (excellent état)                       │
      │    │                                                  │
      │    │ ✓ Tests: 4/5 réussis (iCloud non déconnecté)   │
      │    │                                                  │
      │    │ 💰 Prix estimé: 470 MAD                         │
      │    │                                                  │
      │    │ [✅ Valider l'estimation]                        │
      │    │ [🔄 Demander révision]                          │
      │    └──────────────────────────────────────────────────┘
      │
      │ [14] Admin valide
      ├──────────────────▶ PATCH /api/trade-ins/18/validate
      │                   │
      │                   ├─▶ Update evaluationStatus = "validated"
      │                   │
      │                   ├─▶ NOTIFICATION IN-APP CLIENT ★
      │                   │   POST /api/notifications
      │                   │   {
      │                   │     userId: 12,
      │                   │     type: "success",
      │                   │     title: "Estimation validée !",
      │                   │     message: "Votre estimation a été validée par nos experts",
      │                   │     iconName: "CheckCircle",
      │                   │     priority: "high"
      │                   │   }
      │                   │
      │                   ◀─── { success: true }
      │
      │     OU
      │
      │ [14bis] Admin demande révision
      ├──────────────────▶ PATCH /api/trade-ins/18/request-revision
      │                   { comment: "Photos floues, refaire" }
      │                   │
      │                   ├─▶ Update evaluationStatus = "revision"
      │                   │   adminValidationComment = "Photos floues..."
      │                   │
      │                   ├─▶ NOTIFICATION IN-APP CLIENT ★
      │                   │   {
      │                   │     type: "warning",
      │                   │     title: "Révision demandée",
      │                   │     message: "Photos floues, refaire"
      │                   │   }
      │                   │
      │                   ◀─── { success: true }


┌────────────┐
│   CLIENT   │
└─────┬──────┘
      │
      │ [15] Notification reçue (polling)
      ├──────────────────▶ GET /api/notifications
      │                   ◀─── [{
      │                     id: 42,
      │                     type: "success",
      │                     title: "Estimation validée !",
      │                     read: false
      │                   }]
      │
      │ [16] Consultation historique
      ├──────────────────▶ GET /api/trade-ins/18
      │                   ◀─── {
      │                     evaluationStatus: "validated",  ◀─── VALIDÉ
      │                     evaluationValue: 470            ◀─── PRIX VISIBLE
      │                   }
      │
      │ [17] Affichage prix réel
      │    ┌──────────────────────────────────────┐
      │    │ Estimation : 470 MAD ✅              │  ◀─ Prix démasqué
      │    │                                       │
      │    │ [Accepter l'offre]                   │
      │    └──────────────────────────────────────┘
      │
      │ [18] Acceptation offre
      ├──────────────────▶ Formulaire infos client
      │                   (nom, adresse, CIN, photo ID)
      │
      │ [19] Génération contrat
      ├──────────────────▶ POST /api/trade-ins/18/contract
      │                   │
      │                   ├─▶ generateContractDocument()
      │                   │   • PDF avec infos client/device
      │                   │   • QR code
      │                   │   • Clauses légales
      │                   │
      │                   ◀─── { contractUrl: "https://.../contract.pdf" }
      │
      │ [20] Signature électronique
      ├──────────────────▶ Canvas signature → base64
      │
      │ [21] Finalisation
      ├──────────────────▶ PATCH /api/trade-ins/18/signature
      │                   { signature: "data:image/png;base64,..." }
      │                   │
      │                   ├─▶ Update status = "signed"
      │                   │
      │                   ├─▶ AJOUT INVENTAIRE AUTOMATIQUE ★
      │                   │   INSERT INTO partner_inventory
      │                   │   {
      │                   │     deviceType: "smartphone",
      │                   │     brand: "Apple",
      │                   │     model: "iPhone 13 Pro",
      │                   │     storage: "256GB",
      │                   │     condition: "B",
      │                   │     quantity: 1,
      │                   │     currentPrice: 470,
      │                   │     location: "warehouse"
      │                   │   }
      │                   │
      │                   ◀─── { success: true }
      │
      └──────────────────▶ Confirmation finale
                          "✅ Votre appareil a été ajouté à l'inventaire !"
```

---

## ⚙️ 2. BACKEND ET LOGIQUE APPLICATIVE

### 2.1 Liste complète des endpoints API

| Méthode | Endpoint | But | Paramètres | Réponse | Auth |
|---------|----------|-----|------------|---------|------|
| **AUTH** |
| POST | `/api/auth/register` | Inscription | `{ username, email, password, phone? }` | `{ user }` | Non |
| POST | `/api/auth/login` | Connexion | `{ username, password }` | `{ user, sessionId }` | Non |
| POST | `/api/auth/logout` | Déconnexion | - | `{ success: true }` | Oui |
| GET | `/api/auth/me` | User courant | - | `{ user }` | Oui |
| **TRADE-INS** |
| POST | `/api/trade-ins` | Créer estimation | `{ deviceModel, evaluationValue, ocrResults, featureChecklist }` | `{ id, evaluationStatus: "pending" }` | Oui |
| GET | `/api/trade-ins` | Lister estimations | `?userId=12` (admin only) | `[{ id, deviceModel, evaluationValue, status }]` | Oui |
| GET | `/api/trade-ins/:id` | Détail estimation | - | `{ trade-in complet }` | Oui |
| PATCH | `/api/trade-ins/:id` | Modifier estimation | `{ deviceCondition?, evaluationNotes? }` | `{ updated }` | Admin |
| PATCH | `/api/trade-ins/:id/validate` | **Valider** | - | `{ success: true }` | Admin |
| PATCH | `/api/trade-ins/:id/request-revision` | **Demander révision** | `{ comment }` | `{ success: true }` | Admin |
| PATCH | `/api/trade-ins/:id/signature` | Ajouter signature | `{ signature: base64, customerInfo }` | `{ success: true }` | Client |
| POST | `/api/trade-ins/:id/contract` | Générer contrat | - | `{ contractUrl }` | Client |
| **UPLOAD & ANALYSE** |
| POST | `/api/upload` | Upload image | `FormData { file, partType }` | `{ url, ocrResults }` | Oui |
| POST | `/api/upload-part` | Upload partie spécifique | `FormData { file, part }` | `{ url }` | Oui |
| POST | `/api/analyze-gemini` | Analyse Gemini | `{ imagePaths: [] }` | `{ grades: { screen, back } }` | Oui |
| POST | `/api/analyze-screen` | Analyse écran seul | `{ imagePath }` | `{ grade, justification }` | Oui |
| POST | `/api/analyze-multiple-parts` | Analyse multi-parties | `{ parts: { screen, back, left, right } }` | `{ results: {...} }` | Oui |
| **PRICING** |
| GET | `/api/pricing/devices` | Liste prix devices | - | `[{ brand, model, basePrice }]` | Admin |
| POST | `/api/pricing/devices` | Ajouter prix | `{ deviceType, brand, model, basePrice, storageUpcharges }` | `{ created }` | Admin |
| PATCH | `/api/pricing/devices/:id` | Modifier prix | `{ basePrice?, storageUpcharges? }` | `{ updated }` | Admin |
| DELETE | `/api/pricing/devices/:id` | Supprimer prix | - | `{ success: true }` | Admin |
| GET | `/api/pricing/repair-costs` | Coûts réparations | - | `[{ model, repairs }]` | Admin |
| POST | `/api/pricing/repair-costs` | Ajouter coûts | `{ deviceType, brand, model, repairs }` | `{ created }` | Admin |
| GET | `/api/pricing/grade-discounts` | Décotes par grade | - | `[{ type, grade, discountPercentage }]` | Admin |
| POST | `/api/pricing/grade-discounts` | Ajouter décote | `{ type, grade, discountPercentage }` | `{ created }` | Admin |
| PATCH | `/api/pricing/grade-discounts/:id` | Modifier décote | `{ discountPercentage }` | `{ updated }` | Admin |
| **MARKET KPI** |
| POST | `/api/pricing/upload-market-data` | Upload Excel KPI | `FormData { file }` | `{ imported: count }` | Admin |
| GET | `/api/market-data` | Liste données marché | - | `[{ deviceModel, stockPressure, agingPenalty }]` | Admin |
| GET | `/api/price-recommendations` | Recommandations | - | `[{ id, currentPrice, recommendedPrice, reasoning }]` | Admin |
| POST | `/api/price-recommendations/:id/approve` | Approuver | - | `{ success: true }` | Admin |
| POST | `/api/price-recommendations/:id/reject` | Rejeter | `{ reason }` | `{ success: true }` | Admin |
| **NOTIFICATIONS** |
| GET | `/api/notifications` | Lister notifications | - | `[{ id, type, title, message, read }]` | Oui |
| GET | `/api/notifications/unread` | Compter non lues | - | `{ count }` | Oui |
| PATCH | `/api/notifications/:id/read` | Marquer lue | - | `{ success: true }` | Oui |
| POST | `/api/notifications/read-all` | Tout marquer lu | - | `{ success: true }` | Oui |
| **INVENTAIRE & RÉPARATIONS** |
| GET | `/api/inventory` | Inventaire partner | - | `[{ deviceType, brand, model, quantity }]` | Admin |
| POST | `/api/inventory/upload` | Upload inventaire | `FormData { file }` | `{ imported: count }` | Admin |
| GET | `/api/components` | Composants réparation | - | `[{ componentType, quantity, unitCost }]` | Admin |
| POST | `/api/components` | Ajouter composant | `{ componentType, componentName, quantity, unitCost }` | `{ created }` | Admin |
| PATCH | `/api/components/:id` | Modifier composant | `{ quantity?, unitCost? }` | `{ updated }` | Admin |
| **ADMIN CONFIG** |
| GET | `/api/prompts` | Liste prompts IA | - | `[{ id, name, prompt, isActive }]` | Admin |
| POST | `/api/prompts` | Créer prompt | `{ name, prompt, pricingConditions }` | `{ created }` | Admin |
| PATCH | `/api/prompts/:id/activate` | Activer prompt | - | `{ success: true }` | Admin |
| GET | `/api/users` | Liste utilisateurs | - | `[{ id, username, role, credits }]` | Admin |
| PATCH | `/api/users/:id` | Modifier user | `{ role?, credits? }` | `{ updated }` | Admin |

### 2.2 Fonctions internes clés

#### 2.2.1 `calculateDynamicPrice(tradeIn)` - Pricing

```typescript
Entrée: TradeIn { deviceModel, ocrResults, grades }
Sortie: number (prix final en MAD)

Logique:
1. Récupérer prix de base du modèle
   basePrice = getDeviceBasePrice("iPhone 13 Pro", "256GB")
   → 600 MAD

2. Extraire grades des analyses IA
   screenGrade = extractGrade(tradeIn.ocrResults, 'screen')
   backGrade = extractGrade(tradeIn.ocrResults, 'back')
   → screenGrade = "B", backGrade = "A"

3. Récupérer coefficients de décote
   screenDiscount = getDiscountForGrade("B", "screen")
   backDiscount = getDiscountForGrade("A", "back")
   → 15%, 3%

4. Appliquer décotes séquentiellement
   priceAfterScreen = basePrice * (1 - 0.15) = 510 MAD
   priceAfterBack = priceAfterScreen * (1 - 0.03) = 494.70 MAD

5. Facteurs marché (KPI)
   marketFactors = getMarketFactors("iPhone 13 Pro")
   agingPenalty = marketFactors.agingPenalty || 0
   → 5% (30 jours en stock)

6. Calcul final
   finalPrice = priceAfterBack * (1 - 0.05) = 470 MAD
   return Math.round(finalPrice)
```

#### 2.2.2 `notifySlackWebhook(message)` - Notifications

```typescript
Entrée: string (message formaté)
Sortie: Promise<void>

Logique:
1. Vérifier si notifications activées
   if (process.env.NOTIFY_SLACK !== "1") return;

2. Construire URL webhook
   url = process.env.SLACK_WEBHOOK_URL

3. Fetch POST avec timeout
   controller = new AbortController()
   timeout = setTimeout(() => controller.abort(), 1500)
   
   fetch(url, {
     method: "POST",
     body: JSON.stringify({ text: message }),
     signal: controller.signal
   })

4. Log résultat
   .then(() => console.log('[Slack] ✓'))
   .catch(err => console.error('[Slack] ✗', err))
```

#### 2.2.3 `updateEstimationStatus(id, newStatus, comment?)` - Workflow

```typescript
Entrée: 
  - id: number
  - newStatus: 'pending' | 'validated' | 'revision'
  - comment?: string

Sortie: Promise<TradeIn>

Logique:
1. Récupérer trade-in
   tradeIn = await storage.getTradeIn(id)

2. Vérifier autorisation admin

3. Mettre à jour statut
   await storage.updateTradeIn(id, {
     evaluationStatus: newStatus,
     adminValidationComment: comment
   })

4. Créer notification client
   if (newStatus === 'validated') {
     await notificationService.create({
       userId: tradeIn.userId,
       type: 'success',
       title: 'Estimation validée !',
       message: 'Votre estimation a été validée'
     })
   } else if (newStatus === 'revision') {
     await notificationService.create({
       userId: tradeIn.userId,
       type: 'warning',
       title: 'Révision demandée',
       message: comment
     })
   }

5. Invalider cache React Query
   (géré côté frontend)

6. Retourner trade-in mis à jour
```

### 2.3 Dépendances clés

```json
{
  "dependencies": {
    "express": "^4.21.2",
    "drizzle-orm": "^0.39.1",
    "@neondatabase/serverless": "^0.10.4",
    "bcryptjs": "^3.0.2",
    "express-session": "^1.18.1",
    "connect-pg-simple": "^10.0.0",
    "multer": "^1.4.5",
    "cors": "^2.8.5",
    
    "@google/generative-ai": "^0.3.1",
    "openai": "^4.96.0",
    "@google-cloud/vision": "^5.1.0",
    "tesseract.js": "^6.0.1",
    
    "stripe": "^18.1.0",
    "@sendgrid/mail": "^8.1.5",
    "@slack/web-api": "^7.9.1",
    
    "pdfkit": "^0.17.0",
    "qrcode": "^1.5.4",
    "xlsx": "^0.18.5",
    "zod": "^3.24.2",
    
    "react": "^18.3.1",
    "@tanstack/react-query": "^5.60.5",
    "wouter": "^3.3.5",
    "tailwindcss": "^3.4.17"
  }
}
```

### 2.4 Points d'intégration IA

| Point d'intégration | Service IA | Utilisation | Fichier |
|---------------------|------------|-------------|---------|
| **Analyse cosmétique écran** | Gemini 2.5 Pro | Vision multimodale → Grade A+ à D | `gemini-service.ts` |
| **Analyse dos/côtés** | Gemini 2.5 Pro | Détection matériau + rayures | `gemini-service.ts` |
| **OCR extraction texte** | Tesseract.js | Lire modèle/storage/S/N depuis photo | `ocr.ts` |
| **Backup analyse** | OpenAI GPT-4 Vision | Alternative si Gemini fail | `openai-vision-service.ts` |
| **Détection labels** | Google Cloud Vision | Identification device type | `vision-service.ts` |
| **A/B Testing** | Multi-provider | Comparaison précision modèles | `ab-test-service.ts` |

---

## 🗄️ 3. BASE DE DONNÉES ET STATUTS MÉTIERS

### 3.1 Tables avec colonnes et relations

#### 3.1.1 `users` - Utilisateurs

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,           -- bcrypt hash
  email TEXT UNIQUE NOT NULL,
  email_verified BOOLEAN DEFAULT FALSE,
  phone TEXT,
  role TEXT DEFAULT 'client',       -- 'client', 'mid_admin', 'admin'
  credits INTEGER DEFAULT 0,
  stripe_customer_id TEXT,
  buyer_profile JSONB,              -- { companyName, address, ice }
  created_at TIMESTAMP DEFAULT NOW()
);

-- Index
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- Relations
-- users.id → trade_ins.user_id (1:N)
-- users.id → notifications.user_id (1:N)
-- users.id → market_data.user_id (1:N)
```

#### 3.1.2 `trade_ins` - Estimations (table centrale)

```sql
CREATE TABLE trade_ins (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  
  -- Statuts workflow
  status TEXT DEFAULT 'pending',                    -- pending, approved, signed, completed
  evaluation_status TEXT DEFAULT 'pending',         -- pending, validated, revision ★
  
  -- Device info
  device_type TEXT NOT NULL,
  device_model TEXT NOT NULL,
  device_storage TEXT,
  serial_number TEXT,
  
  -- Analyse & évaluation
  photo_url TEXT,
  ocr_results JSON,                                 -- OCR Tesseract
  feature_checklist JSON,                           -- Tests fonctionnels
  evaluation_value REAL,                            -- Prix calculé ★
  evaluation_notes TEXT,
  currency TEXT DEFAULT 'MAD',
  
  -- Documents
  document_url TEXT,
  contract_url TEXT,
  signature TEXT,                                   -- Base64 signature client
  
  -- Validation admin ★
  processing_mode TEXT DEFAULT 'admin_validation',
  admin_comment TEXT,
  admin_validation_comment TEXT,                    -- Pour révision
  
  -- Inventaire
  inventory_location TEXT,
  inventory_status TEXT DEFAULT 'received',
  needs_repair BOOLEAN DEFAULT FALSE,
  
  -- Métadonnées
  customer_info JSONB,                              -- Info client après acceptation
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Index
CREATE INDEX idx_trade_ins_user_id ON trade_ins(user_id);
CREATE INDEX idx_trade_ins_status ON trade_ins(status);
CREATE INDEX idx_trade_ins_evaluation_status ON trade_ins(evaluation_status);
CREATE INDEX idx_trade_ins_created_at ON trade_ins(created_at DESC);

-- Relations
-- trade_ins.user_id → users.id (N:1)
-- trade_ins.id → notifications.trade_in_id (1:N)
```

#### 3.1.3 `notifications` - Notifications in-app

```sql
CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  trade_in_id INTEGER REFERENCES trade_ins(id),
  type TEXT,                                        -- 'info', 'warning', 'success', 'error'
  title TEXT,
  message TEXT NOT NULL,
  icon_name TEXT,
  priority TEXT,                                    -- 'low', 'medium', 'high'
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Index
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);
```

#### 3.1.4 `device_pricing` - Prix de base devices

```sql
CREATE TABLE device_pricing (
  id SERIAL PRIMARY KEY,
  device_type TEXT NOT NULL,
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  base_price REAL NOT NULL,
  storage_upcharges JSONB DEFAULT '{}',             -- { "128GB": 50, "256GB": 100 }
  color_upcharges JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(device_type, brand, model)
);
```

#### 3.1.5 `grade_discounts` - Décotes par grade

```sql
CREATE TABLE grade_discounts (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,                               -- 'screen' ou 'back'
  grade TEXT NOT NULL,                              -- 'A+', 'A', 'B', 'C', 'D'
  discount_percentage REAL NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(type, grade)
);

-- Données initiales
INSERT INTO grade_discounts (type, grade, discount_percentage) VALUES
  ('screen', 'A+', 0),
  ('screen', 'A', 5),
  ('screen', 'B', 15),
  ('screen', 'C', 30),
  ('screen', 'D', 50),
  ('back', 'A+', 0),
  ('back', 'A', 3),
  ('back', 'B', 10),
  ('back', 'C', 20),
  ('back', 'D', 35);
```

### 3.2 Machine d'états - Trade-In

```
┌─────────────────────────────────────────────────────────────────┐
│              MACHINE D'ÉTATS - TRADE-IN                          │
└─────────────────────────────────────────────────────────────────┘

                    [Création par client]
                            │
                            ▼
                    ┌───────────────┐
                    │   PENDING     │  ◀─── evaluationStatus = 'pending'
                    │ (en attente)  │       Prix masqué côté client
                    └───────┬───────┘       Notification Slack envoyée
                            │
                ┌───────────┴───────────┐
                │                       │
                ▼                       ▼
        ┌───────────────┐       ┌───────────────┐
        │   VALIDATED   │       │   REVISION    │
        │  (validé ✅)  │       │ (à refaire 🔄)│
        └───────┬───────┘       └───────┬───────┘
                │                       │
                │                       ├─▶ Client notifié
                │                       │   "Révision demandée"
                │                       │
                │                       └─▶ Client doit refaire
                │                           nouvelle estimation
                │
                ├─▶ Client notifié
                │   "Estimation validée !"
                │
                ├─▶ Prix démasqué
                │   (visible pour client)
                │
                ▼
        [Client accepte offre]
                │
                ├─▶ Remplit infos (nom, adresse, CIN)
                │
                ▼
        [Génération contrat PDF]
                │
                ▼
        [Signature électronique]
                │
                ▼
        ┌───────────────┐
        │    SIGNED     │
        │  (signé ✍️)   │
        └───────┬───────┘
                │
                ├─▶ status = 'signed'
                ├─▶ Ajout automatique à inventaire
                │
                ▼
        ┌───────────────┐
        │  IN_INVENTORY │
        │ (inventorié)  │
        └───────────────┘
```

### 3.3 Règles métiers

| Condition | Action | Notification | Accès prix |
|-----------|--------|--------------|------------|
| **Client soumet estimation** | `evaluationStatus = 'pending'` | Slack → Admin | ❌ Masqué ($XXX) |
| **Admin valide** | `evaluationStatus = 'validated'` | In-app → Client "✅ Validé" | ✅ Visible (420 MAD) |
| **Admin demande révision** | `evaluationStatus = 'revision'` + `comment` | In-app → Client "🔄 Révision" | ❌ Masqué |
| **Client refait après révision** | Nouvelle estimation `pending` | Slack → Admin | ❌ Masqué |
| **Client accepte offre validée** | Remplissage `customerInfo` | - | ✅ Visible |
| **Client signe contrat** | `status = 'signed'` | - | ✅ Visible |
| **Ajout automatique inventaire** | `inventory_status = 'in_inventory'` | - | - |

**Règle critique** : Le prix (`evaluationValue`) n'est jamais visible côté client tant que `evaluationStatus !== 'validated'`.

---

## 🎨 4. FRONTEND ET EXPÉRIENCE UTILISATEUR

### 4.1 Structure des pages

```
client/src/pages/
├── home.tsx                    # Landing page
├── auth.tsx                    # Login/Register
│
├── CLIENT PAGES
├── dashboard.tsx               # Dashboard client (historique, stats)
├── evaluation.tsx              # ★ Flux évaluation complet (5 étapes)
├── history.tsx                 # Liste estimations client
├── trade-in-detail.tsx         # Détail estimation (+ actions)
│
├── ADMIN PAGES
├── admin/
│   ├── admin-dashboard.tsx     # Dashboard admin (KPIs)
│   ├── estimation-list.tsx     # Liste toutes estimations
│   ├── estimation-validation.tsx  # ★ Page validation (Valider/Révision)
│   ├── pricing-management.tsx  # Gestion prix devices
│   ├── market-kpi-page.tsx     # Upload Excel KPIs
│   ├── user-management.tsx     # Gestion users/rôles
│   └── prompt-config.tsx       # Config prompts IA
│
└── support/
    └── tickets.tsx             # Support client
```

### 4.2 Flux utilisateur détaillé - Page `/evaluation`

**Composant** : `client/src/pages/evaluation.tsx`

#### Étapes de l'évaluation

```typescript
const EVALUATION_STEPS = [
  { id: 1, title: "Capture photos", component: GuidedPhotoCapture },
  { id: 2, title: "Vérification infos", component: DeviceInfoForm },
  { id: 3, title: "Tests fonctionnels", component: FeatureChecklist },
  { id: 4, title: "Résumé tests", component: TestsSummary },
  { id: 5, title: "Résultats", component: EvaluationResults }
];
```

#### Étape 1 : Capture photos guidée

```typescript
<GuidedPhotoCapture
  onComplete={(photos) => {
    // photos = [
    //   { label: 'screen', file: File, preview: 'blob:...' },
    //   { label: 'back', file: File, preview: 'blob:...' },
    //   { label: 'sideLeft', file: File, preview: 'blob:...' },
    //   { label: 'sideRight', file: File, preview: 'blob:...' },
    //   { label: 'bottom', file: File, preview: 'blob:...' }
    // ]
    
    // Upload chaque photo
    const uploadPromises = photos.map(photo => 
      uploadPhoto(photo.file, photo.label)
    );
    
    const uploadedPhotos = await Promise.all(uploadPromises);
    
    // OCR sur photo écran
    const ocrResults = await extractDeviceInfo(uploadedPhotos.screen);
    
    setDeviceInfo({
      model: ocrResults.deviceModel,
      storage: ocrResults.storage,
      serialNumber: ocrResults.serialNumber
    });
    
    nextStep();
  }}
/>
```

**Instructions affichées** :
```
📸 Photo 1/5 : Écran
→ Allumez l'écran
→ Placez le téléphone face à la caméra
→ Assurez bon éclairage
→ [Capturer]

📸 Photo 2/5 : Dos
→ Retournez le téléphone
→ Centrez l'appareil photo arrière
→ [Capturer]

...
```

#### Étape 2 : Vérification infos

```tsx
<DeviceInfoForm
  initialData={deviceInfo}  // OCR automatique
  onSubmit={(confirmedInfo) => {
    setDeviceInfo(confirmedInfo);
    nextStep();
  }}
/>

// Affichage
<Form>
  <FormField name="deviceModel">
    <Label>Modèle détecté</Label>
    <Input 
      value="iPhone 13 Pro"  ← Pré-rempli OCR
      onChange={...}          ← Modifiable si erreur
    />
  </FormField>
  
  <FormField name="storage">
    <Label>Capacité</Label>
    <Select value="256GB">
      <SelectItem value="128GB">128 GB</SelectItem>
      <SelectItem value="256GB">256 GB</SelectItem>
      <SelectItem value="512GB">512 GB</SelectItem>
    </Select>
  </FormField>
  
  <Button type="submit">Confirmer →</Button>
</Form>
```

#### Étape 3 : Tests fonctionnels

```tsx
<FeatureChecklist
  onComplete={(results) => {
    // results = {
    //   touchscreen: true,
    //   frontCamera: true,
    //   backCamera: true,
    //   faceId: true,
    //   battery: false,  ← Échoué
    //   icloudDisconnected: true
    // }
    
    setTestResults(results);
    
    // Lancer analyse IA cosmétique
    analyzeDevicePhotos();
    
    nextStep();
  }}
/>

// Affichage
<Checklist>
  <ChecklistItem 
    label="Écran tactile fonctionne" 
    checked={true}
    onChange={...}
  />
  <ChecklistItem 
    label="Caméra avant OK" 
    checked={true}
  />
  <ChecklistItem 
    label="Caméra arrière OK" 
    checked={true}
  />
  <ChecklistItem 
    label="Face ID / Touch ID OK" 
    checked={true}
  />
  <ChecklistItem 
    label="Batterie > 80%" 
    checked={false}  ← En rouge
    warning="⚠️ Peut affecter le prix"
  />
  <ChecklistItem 
    label="iCloud déconnecté" 
    checked={true}
  />
</Checklist>
```

#### Étape 4 : Résumé tests

```tsx
<TestsSummary
  testResults={testResults}
  isAnalyzing={true}  ← Analyse IA en cours
  onContinue={() => nextStep()}
/>

// Affichage pendant analyse
<div className="text-center py-8">
  <Loader2 className="animate-spin h-12 w-12 mx-auto" />
  <p className="mt-4">Analyse cosmétique en cours...</p>
  <p className="text-sm text-muted">
    Notre IA examine vos photos (15-20 secondes)
  </p>
  
  <div className="mt-6">
    <h3>Tests fonctionnels :</h3>
    <Badge variant="success">5/6 réussis ✅</Badge>
    <Badge variant="warning">Batterie < 80% ⚠️</Badge>
  </div>
  
  <div className="mt-4 p-4 bg-yellow-50 rounded">
    <AlertCircle className="inline mr-2" />
    <span className="font-medium">
      Prix en cours de calcul
    </span>
    <p className="text-sm mt-2 blur-sm select-none">
      €XXX.XX
    </p>
  </div>
</div>
```

#### Étape 5 : Résultats (PRIX MASQUÉ)

```tsx
<EvaluationResults
  deviceInfo={deviceInfo}
  evaluationValue={470}          ← Calculé par IA
  evaluationStatus="pending"     ← Pas encore soumis
  grades={{
    screen: { grade: "B", justification: "3 rayures distinctes" },
    back: { grade: "A", justification: "Excellent état" }
  }}
  onSubmit={async () => {
    // Soumettre pour validation admin
    const tradeIn = await submitTradeIn({
      deviceModel: deviceInfo.model,
      evaluationValue: 470,
      evaluationStatus: "pending",
      ocrResults: { ... },
      featureChecklist: testResults
    });
    
    // Redirect historique
    navigate(`/trade-ins/${tradeIn.id}`);
  }}
/>

// Affichage résultats
<Card>
  <CardHeader>
    <CardTitle>Résultats de l'évaluation</CardTitle>
  </CardHeader>
  
  <CardContent>
    <div className="space-y-4">
      {/* Device info */}
      <div>
        <Label>Appareil</Label>
        <p className="font-medium">iPhone 13 Pro 256GB</p>
      </div>
      
      {/* Grades IA */}
      <div>
        <Label>Grade écran</Label>
        <Badge variant="warning">B</Badge>
        <p className="text-sm text-muted">
          3 rayures distinctes visibles
        </p>
      </div>
      
      <div>
        <Label>Grade dos</Label>
        <Badge variant="success">A</Badge>
        <p className="text-sm text-muted">
          Excellent état, quelques micro-rayures
        </p>
      </div>
      
      {/* Tests */}
      <div>
        <Label>Tests fonctionnels</Label>
        <p>5/6 réussis ✅</p>
        <p className="text-sm text-amber-600">
          ⚠️ Batterie < 80% (peut affecter le prix)
        </p>
      </div>
      
      {/* PRIX MASQUÉ ★ */}
      <div className="p-4 bg-muted rounded-lg">
        <Label>Estimation actuelle</Label>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-3xl font-bold blur-sm select-none">
            €XXX.XX
          </span>
          <Lock className="h-5 w-5 text-muted-foreground" />
        </div>
        <Alert className="mt-3">
          <Info className="h-4 w-4" />
          <AlertDescription>
            Le prix sera visible après validation par notre équipe
          </AlertDescription>
        </Alert>
      </div>
    </div>
  </CardContent>
  
  <CardFooter>
    <Button 
      onClick={onSubmit}
      size="lg"
      className="w-full"
    >
      Soumettre pour validation →
    </Button>
  </CardFooter>
</Card>
```

### 4.3 Flux admin - Page `/admin/estimations/:id`

**Composant** : `client/src/pages/admin/estimation-validation.tsx`

```tsx
const EstimationValidation = ({ params }: { params: { id: string } }) => {
  const { data: tradeIn, isLoading } = useQuery({
    queryKey: ['/api/trade-ins', params.id]
  });
  
  const validateMutation = useMutation({
    mutationFn: () => 
      apiRequest('PATCH', `/api/trade-ins/${params.id}/validate`),
    onSuccess: () => {
      toast({ title: "✅ Estimation validée !" });
      queryClient.invalidateQueries({ queryKey: ['/api/trade-ins'] });
      navigate('/admin/estimations');
    }
  });
  
  const revisionMutation = useMutation({
    mutationFn: (comment: string) =>
      apiRequest('PATCH', `/api/trade-ins/${params.id}/request-revision`, { comment }),
    onSuccess: () => {
      toast({ title: "🔄 Révision demandée" });
      navigate('/admin/estimations');
    }
  });
  
  if (isLoading) return <Skeleton />;
  
  return (
    <div className="container py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">
          Validation Estimation #{tradeIn.id}
        </h1>
        <Badge variant={
          tradeIn.evaluationStatus === 'pending' ? 'warning' :
          tradeIn.evaluationStatus === 'validated' ? 'success' :
          'destructive'
        }>
          {tradeIn.evaluationStatus}
        </Badge>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Colonne gauche : Photos */}
        <Card>
          <CardHeader>
            <CardTitle>📸 Photos de l'appareil</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <img 
                src={tradeIn.photoUrl} 
                alt="Écran"
                className="rounded-lg border"
              />
              {/* Autres photos si disponibles */}
            </div>
          </CardContent>
        </Card>
        
        {/* Colonne droite : Infos et actions */}
        <div className="space-y-6">
          {/* Infos device */}
          <Card>
            <CardHeader>
              <CardTitle>📱 Informations appareil</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Modèle</Label>
                <p className="font-medium">{tradeIn.deviceModel}</p>
              </div>
              <div>
                <Label>Capacité</Label>
                <p>{tradeIn.deviceStorage}</p>
              </div>
              <div>
                <Label>N° Série</Label>
                <p className="font-mono text-sm">{tradeIn.serialNumber}</p>
              </div>
            </CardContent>
          </Card>
          
          {/* Grades IA */}
          <Card>
            <CardHeader>
              <CardTitle>🎯 Analyse IA</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Grade écran</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="warning" className="text-lg">B</Badge>
                  <span className="text-sm text-muted">
                    3 rayures distinctes visibles
                  </span>
                </div>
              </div>
              <div>
                <Label>Grade dos</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="success" className="text-lg">A</Badge>
                  <span className="text-sm text-muted">
                    Excellent état
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Tests fonctionnels */}
          <Card>
            <CardHeader>
              <CardTitle>✓ Tests fonctionnels</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600" />
                  <span>Écran tactile OK</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600" />
                  <span>Caméras OK</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600" />
                  <span>Face ID OK</span>
                </div>
                <div className="flex items-center gap-2">
                  <X className="h-4 w-4 text-amber-600" />
                  <span className="text-amber-600">Batterie < 80%</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600" />
                  <span>iCloud déconnecté</span>
                </div>
              </div>
              <p className="mt-3 text-sm font-medium">
                Résultat : 5/6 tests réussis
              </p>
            </CardContent>
          </Card>
          
          {/* Prix calculé */}
          <Card className="border-primary">
            <CardHeader>
              <CardTitle>💰 Prix estimé</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-primary">
                {tradeIn.evaluationValue} {tradeIn.currency}
              </div>
              <p className="text-sm text-muted mt-2">
                Basé sur : Prix de base (600 MAD) × Grade écran (-15%) × Grade dos (-3%)
              </p>
            </CardContent>
          </Card>
          
          {/* Actions admin ★ */}
          <Card>
            <CardHeader>
              <CardTitle>⚡ Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                onClick={() => validateMutation.mutate()}
                disabled={validateMutation.isPending}
                className="w-full"
                size="lg"
                variant="default"
              >
                {validateMutation.isPending ? (
                  <><Loader2 className="animate-spin mr-2" /> Validation...</>
                ) : (
                  <><CheckCircle className="mr-2" /> Valider l'estimation</>
                )}
              </Button>
              
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full"
                    size="lg"
                  >
                    <XCircle className="mr-2" />
                    Demander une révision
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Demander une révision</DialogTitle>
                  </DialogHeader>
                  <Form onSubmit={(data) => revisionMutation.mutate(data.comment)}>
                    <FormField name="comment">
                      <Label>Commentaire pour le client</Label>
                      <Textarea 
                        placeholder="Ex: Les photos sont trop floues, merci de reprendre..."
                      />
                    </FormField>
                    <Button type="submit" disabled={revisionMutation.isPending}>
                      Envoyer demande de révision
                    </Button>
                  </Form>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
```

### 4.4 Design system

#### Couleurs (Tailwind config)

```css
:root {
  --primary: 221.2 83.2% 53.3%;        /* Bleu #3B82F6 */
  --success: 142.1 76.2% 36.3%;        /* Vert #10B981 */
  --warning: 38 92% 50%;                /* Orange #F59E0B */
  --destructive: 0 84.2% 60.2%;        /* Rouge #EF4444 */
  --muted: 210 40% 96.1%;              /* Gris clair */
  --border: 214.3 31.8% 91.4%;
}
```

#### Composants principaux

```
✅ Button : variants (default, outline, ghost, destructive)
📦 Card : conteneur avec header/content/footer
📝 Form : react-hook-form + zod validation
🔔 Badge : statuts (success, warning, destructive)
⚠️ Alert : messages info/warning/error
🎉 Toast : notifications temporaires
📋 Table : tableaux données
🖼️ Dialog : modales
🎚️ Select, Input, Textarea : formulaires
```

#### Typographie

```css
.font-heading {
  font-family: 'Inter', sans-serif;
  font-weight: 700;
}

.font-body {
  font-family: 'Inter', sans-serif;
  font-weight: 400;
}

h1 { @apply text-3xl font-bold; }
h2 { @apply text-2xl font-semibold; }
h3 { @apply text-xl font-medium; }
```

---

## 🧠 5. TRADUCTION IA - ARCHITECTURE D'AGENTS GOOGLE AI STUDIO

### 5.1 Vue d'ensemble des agents

```
┌─────────────────────────────────────────────────────────────────┐
│          ARCHITECTURE D'AGENTS AUTONOMES (Google AI Studio)      │
└─────────────────────────────────────────────────────────────────┘

┌───────────────────┐
│   AGENT 1         │    Analyse multimodale (Vision + Text)
│   DIAGNOSTIC &    │    Entrée : Photos + Infos device
│   ÉVALUATION      │    Sortie : Grades cosmétiques + Prix
└─────────┬─────────┘    Modèle : Gemini 2.5 Pro
          │
          │ JSON { grades, price, justifications }
          │
          ▼
┌───────────────────┐
│   AGENT 2         │    Validation humaine (Human-in-the-loop)
│   VALIDATION      │    Entrée : Estimation calculée
│   EXPERT          │    Actions : Valider / Révision / Ajuster
└─────────┬─────────┘    Interface : Admin UI
          │
          │ Décision { action, comment? }
          │
          ▼
┌───────────────────┐
│   AGENT 3         │    Orchestration notifications
│   NOTIFICATION &  │    Triggers : estimation.created, validated, revision
│   COMMUNICATION   │    Canaux : Slack, In-app, Email
└─────────┬─────────┘    APIs : Webhooks, Cloud Pub/Sub
          │
          │ Events stream
          │
          ▼
┌───────────────────┐
│   AGENT 4         │    Interface utilisateur dynamique
│   INTERFACE       │    Technologie : React + TanStack Query
│   UTILISATEUR     │    États : Sync avec backend via API
└─────────┬─────────┘    Design : shadcn/ui + Tailwind
          │
          │ API REST calls
          │
          ▼
┌───────────────────┐
│   AGENT 5         │    Persistance et historisation
│   MÉMOIRE &       │    DB : Cloud SQL PostgreSQL
│   SUIVI           │    ORM : Drizzle
└───────────────────┘    Backup : Cloud Storage
```

### 5.2 AGENT 1 - Diagnostic & Évaluation (IA)

#### Configuration

```yaml
agent_id: diagnostic_evaluator
type: multimodal_vision
model: gemini-2.5-pro
runtime: Vertex AI Endpoint
```

#### Entrées

```json
{
  "deviceInfo": {
    "model": "iPhone 13 Pro",
    "storage": "256GB",
    "serialNumber": "FXXXX12345"
  },
  "photos": {
    "screen": "gs://bucket/images/screen_12345.jpg",
    "back": "gs://bucket/images/back_12345.jpg",
    "sideLeft": "gs://bucket/images/left_12345.jpg",
    "sideRight": "gs://bucket/images/right_12345.jpg",
    "bottom": "gs://bucket/images/bottom_12345.jpg"
  },
  "functionalTests": {
    "touchscreen": true,
    "frontCamera": true,
    "backCamera": true,
    "faceId": true,
    "battery": false,
    "icloudDisconnected": true
  }
}
```

#### Prompt système (Gemini)

```
Tu es un expert en évaluation cosmétique de smartphones pour le marché de la reprise.

MISSION :
Analyse les photos fournies d'un smartphone et attribue des grades cosmétiques selon le barème officiel.

BARÈME DE NOTATION (ÉCRAN) :
- A+ : État parfait, aucune rayure visible
- A  : Quelques micro-rayures très fines (< 5mm), à peine visibles
- B  : 1 à 4 rayures profondes et distinctes (> 5mm chacune)
- C  : Nombreuses rayures profondes (5+), clairement visibles, SANS fissure
- D  : Au moins UNE fissure ou éclat sur le verre

RÈGLES STRICTES :
1. Fissure visible = Grade D automatique (priorité absolue)
2. Rayure distincte = profonde + longueur >5mm
3. Ignorer reflets lumineux et ombres
4. Ne comptabiliser que les défauts clairement identifiables
5. Attention aux bords : souvent des reflets, pas des rayures

BARÈME DE NOTATION (DOS & CÔTÉS) :
- A+ : État parfait
- A  : Micro-rayures superficielles uniquement
- B  : Quelques rayures visibles ou usure légère
- C  : Rayures nombreuses ou usure modérée
- D  : Dommages importants (fissures, éclats, déformation)

ANALYSE MATÉRIAU :
Identifie le matériau du dos :
- "glass" : Verre (iPhone 8+, Samsung S/Note)
- "titanium" : Titane (iPhone 15 Pro)
- "aluminum" : Aluminium (iPhone SE, 12 mini)
- "ceramic" : Céramique (iPhone 12 Ceramic Shield)
- "plastic" : Plastique (modèles budget)

SORTIE ATTENDUE (JSON strict) :
{
  "screen": {
    "overall_grade": "A+|A|B|C|D",
    "grade_justification": "Explication courte (1-2 phrases)",
    "cracks_present": boolean,
    "cracks_description": "Description ou 'Aucun'",
    "scratch_count_distinct": number,  // Uniquement rayures >5mm
    "prominent_scratches": [
      { "location": "haut gauche", "description": "8mm horizontale" }
    ],
    "notes": "Observations supplémentaires"
  },
  "back": {
    "overall_grade": "A+|A|B|C|D",
    "grade_justification": "Explication",
    "material": "glass|titanium|aluminum|ceramic|plastic",
    "cracks_present": boolean,
    "scratch_count": number,
    "wear_level": "none|minimal|moderate|heavy",
    "notes": "Observations"
  },
  "sides": {
    "overall_condition": "excellent|good|fair|poor",
    "left": { "grade": "A-D", "notes": "..." },
    "right": { "grade": "A-D", "notes": "..." },
    "bottom": { "grade": "A-D", "notes": "..." },
    "dents_present": boolean,
    "oxidation_present": boolean
  },
  "confidence": 0.85,  // 0-1
  "analysis_timestamp": "2025-10-31T14:30:00Z"
}

ANALYSE MAINTENANT LES PHOTOS FOURNIES.
```

#### Sortie

```json
{
  "screen": {
    "overall_grade": "B",
    "grade_justification": "3 rayures profondes et distinctes visibles au centre de l'écran, pas de fissure",
    "cracks_present": false,
    "cracks_description": "Aucun",
    "scratch_count_distinct": 3,
    "prominent_scratches": [
      { "location": "centre", "description": "7mm diagonale" },
      { "location": "haut gauche", "description": "6mm horizontale" },
      { "location": "bas droit", "description": "8mm verticale" }
    ],
    "notes": "Écran fonctionnel, rayures visibles mais superficielles"
  },
  "back": {
    "overall_grade": "A",
    "grade_justification": "Quelques micro-rayures sur le verre, excellent état général",
    "material": "glass",
    "cracks_present": false,
    "scratch_count": 5,
    "wear_level": "minimal",
    "notes": "Verre arrière intact, légère patine"
  },
  "sides": {
    "overall_condition": "good",
    "left": { "grade": "A", "notes": "Excellente condition" },
    "right": { "grade": "B", "notes": "Petite rayure sur bouton volume" },
    "bottom": { "grade": "A", "notes": "Port Lightning propre" },
    "dents_present": false,
    "oxidation_present": false
  },
  "confidence": 0.88,
  "analysis_timestamp": "2025-10-31T14:32:15Z"
}
```

#### Post-processing (Calcul prix)

```python
def calculate_dynamic_price(analysis, device_info, market_factors):
    """
    Calcule le prix final après analyse IA
    """
    # 1. Prix de base du modèle
    base_price = get_base_price(device_info['model'], device_info['storage'])
    # iPhone 13 Pro 256GB → 600 MAD
    
    # 2. Récupérer coefficients de décote
    screen_discount = get_discount_for_grade(analysis['screen']['overall_grade'], 'screen')
    back_discount = get_discount_for_grade(analysis['back']['overall_grade'], 'back')
    # Grade B écran → 15%, Grade A dos → 3%
    
    # 3. Appliquer décotes séquentiellement
    price_after_screen = base_price * (1 - screen_discount / 100)
    # 600 * 0.85 = 510 MAD
    
    price_after_back = price_after_screen * (1 - back_discount / 100)
    # 510 * 0.97 = 494.70 MAD
    
    # 4. Facteurs marché
    aging_penalty = market_factors.get('aging_penalty', 0)
    # 30 jours en stock → 5% penalty
    
    final_price = price_after_back * (1 - aging_penalty / 100)
    # 494.70 * 0.95 = 470 MAD
    
    # 5. Arrondir
    return round(final_price)
```

#### Déploiement Vertex AI

```bash
# 1. Créer endpoint Vertex AI
gcloud ai endpoints create \
  --region=europe-west1 \
  --display-name="diagnostic-evaluator"

# 2. Déployer modèle Gemini
gcloud ai endpoints deploy-model ENDPOINT_ID \
  --region=europe-west1 \
  --model=gemini-2.5-pro \
  --display-name="diagnostic-v1"

# 3. Appeler l'endpoint
curl -X POST \
  https://europe-west1-aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/europe-west1/endpoints/ENDPOINT_ID:predict \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d '{
    "instances": [{
      "prompt": "...",
      "images": ["gs://bucket/screen.jpg", "gs://bucket/back.jpg"]
    }]
  }'
```

---

### 5.3 AGENT 2 - Validation Expert (Human-in-the-loop)

#### Configuration

```yaml
agent_id: expert_validator
type: human_approval
interface: web_ui
role: admin
```

#### Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│                  AGENT 2 - VALIDATION WORKFLOW                   │
└─────────────────────────────────────────────────────────────────┘

[Trigger] estimation.created avec evaluationStatus = "pending"
    │
    ▼
[Notification Slack] → Admin reçoit lien direct
    │
    ▼
[Admin ouvre page validation] /admin/estimations/:id
    │
    ├─▶ Affichage:
    │   • Photos HD (5 angles)
    │   • Grades IA (écran B, dos A)
    │   • Tests fonctionnels (5/6 réussis)
    │   • Prix calculé (470 MAD)
    │   • Justifications IA
    │
    ▼
[Admin prend décision]
    │
    ├───────────┬───────────┐
    │           │           │
    ▼           ▼           ▼
[VALIDER]  [RÉVISION]  [AJUSTER]
    │           │           │
    │           │           └─▶ Modifier prix manuellement
    │           │               (override IA)
    │           │
    │           └─▶ evaluationStatus = "revision"
    │               + adminValidationComment
    │               → Notification client
    │
    └─▶ evaluationStatus = "validated"
        → Notification client
        → Prix visible pour client
```

#### Interface (Pseudo-code UI)

```tsx
<ValidationInterface tradeInId={18}>
  {/* Section 1 : Photos */}
  <PhotoGallery photos={[screen, back, left, right, bottom]} />
  
  {/* Section 2 : Analyse IA */}
  <AIAnalysisCard>
    <GradeDisplay 
      part="screen" 
      grade="B" 
      confidence={0.88}
      justification="3 rayures distinctes visibles"
    />
    <GradeDisplay 
      part="back" 
      grade="A"
      confidence={0.92}
      justification="Excellent état, micro-rayures uniquement"
    />
  </AIAnalysisCard>
  
  {/* Section 3 : Tests */}
  <FunctionalTestsCard>
    <TestResult test="touchscreen" status="pass" />
    <TestResult test="cameras" status="pass" />
    <TestResult test="battery" status="fail" warning="< 80%" />
  </FunctionalTestsCard>
  
  {/* Section 4 : Prix */}
  <PriceCard>
    <h3>Prix calculé : 470 MAD</h3>
    <PriceBreakdown>
      Base: 600 MAD
      Grade écran B (-15%): -90 MAD
      Grade dos A (-3%): -15.30 MAD
      Aging penalty (-5%): -24.70 MAD
      ────────────────────────
      Total: 470 MAD
    </PriceBreakdown>
    
    <Button onClick={handleOverridePrice}>
      Ajuster manuellement
    </Button>
  </PriceCard>
  
  {/* Section 5 : Actions */}
  <ActionButtons>
    <Button 
      variant="success"
      onClick={() => validateEstimation(tradeInId)}
    >
      ✅ Valider l'estimation
    </Button>
    
    <Dialog trigger={<Button variant="warning">🔄 Demander révision</Button>}>
      <Form onSubmit={(data) => requestRevision(tradeInId, data.comment)}>
        <Textarea 
          name="comment"
          placeholder="Expliquez pourquoi une révision est nécessaire..."
        />
        <Button type="submit">Envoyer demande</Button>
      </Form>
    </Dialog>
  </ActionButtons>
</ValidationInterface>
```

#### API Backend (Vertex AI Workflows)

```python
from google.cloud import workflows_v1

def create_validation_workflow():
    """
    Crée un workflow Vertex AI pour la validation
    """
    workflow = {
        "name": "expert-validation-workflow",
        "sourceContents": """
        main:
          params: [estimation_id]
          steps:
            - check_status:
                call: http.get
                args:
                  url: ${"https://api.example.com/api/trade-ins/" + estimation_id}
                result: estimation
                
            - decide_action:
                switch:
                  - condition: ${estimation.evaluationStatus == "pending"}
                    next: await_human_decision
                  - condition: ${estimation.evaluationStatus == "validated"}
                    next: notify_client_validated
                  - condition: ${estimation.evaluationStatus == "revision"}
                    next: notify_client_revision
                    
            - await_human_decision:
                call: sys.sleep
                args:
                  seconds: 300  # Vérifier toutes les 5 min
                next: check_status
                
            - notify_client_validated:
                call: http.post
                args:
                  url: https://api.example.com/api/notifications
                  body:
                    userId: ${estimation.userId}
                    type: "success"
                    title: "Estimation validée !"
                    message: "Votre estimation a été validée par nos experts"
                next: end
                
            - notify_client_revision:
                call: http.post
                args:
                  url: https://api.example.com/api/notifications
                  body:
                    userId: ${estimation.userId}
                    type: "warning"
                    title: "Révision demandée"
                    message: ${estimation.adminValidationComment}
                next: end
        """
    }
    
    client = workflows_v1.WorkflowsClient()
    return client.create_workflow(
        parent="projects/PROJECT_ID/locations/europe-west1",
        workflow=workflow
    )
```

---

### 5.4 AGENT 3 - Notification & Communication

#### Configuration

```yaml
agent_id: notification_orchestrator
type: event_driven
triggers:
  - estimation.created
  - estimation.validated
  - estimation.revision_requested
channels:
  - slack
  - in_app
  - email (optionnel)
```

#### Event Bus (Cloud Pub/Sub)

```python
from google.cloud import pubsub_v1

publisher = pubsub_v1.PublisherClient()
topic_path = publisher.topic_path('PROJECT_ID', 'trade-in-events')

def publish_event(event_type, payload):
    """
    Publie un événement sur Pub/Sub
    """
    message = {
        'event_type': event_type,
        'payload': payload,
        'timestamp': datetime.utcnow().isoformat()
    }
    
    future = publisher.publish(
        topic_path,
        json.dumps(message).encode('utf-8')
    )
    
    return future.result()

# Exemples d'événements
publish_event('estimation.created', {
    'tradeInId': 18,
    'userId': 12,
    'deviceModel': 'iPhone 13 Pro',
    'evaluationValue': 470,
    'currency': 'MAD'
})

publish_event('estimation.validated', {
    'tradeInId': 18,
    'userId': 12,
    'validatedBy': 'admin_id_5'
})

publish_event('estimation.revision_requested', {
    'tradeInId': 18,
    'userId': 12,
    'comment': 'Photos floues, merci de reprendre'
})
```

#### Handlers (Cloud Functions)

```python
# functions/slack_notifier.py
from google.cloud import functions_v1
import requests
import os

@functions_v1.CloudEvent
def handle_estimation_created(cloud_event):
    """
    Notifie Slack quand une estimation est créée
    """
    data = cloud_event.data
    
    if data['event_type'] != 'estimation.created':
        return
    
    payload = data['payload']
    
    # Construire message Slack
    app_url = os.environ['APP_URL']
    message = (
        f"🔎 *Nouvelle estimation à valider*\n"
        f"Partner: User #{payload['userId']}\n"
        f"Appareil: {payload['deviceModel']}\n"
        f"Prix estimé: {payload['evaluationValue']} {payload['currency']}\n"
        f"➡️ <{app_url}/admin/estimations/{payload['tradeInId']}|Vérifier>"
    )
    
    # Envoyer à Slack
    webhook_url = os.environ['SLACK_WEBHOOK_URL']
    requests.post(webhook_url, json={'text': message}, timeout=2)
    
    print(f"[Slack] Notification envoyée pour trade-in #{payload['tradeInId']}")


# functions/in_app_notifier.py
@functions_v1.CloudEvent
def handle_validation_events(cloud_event):
    """
    Crée notifications in-app pour le client
    """
    data = cloud_event.data
    event_type = data['event_type']
    payload = data['payload']
    
    if event_type == 'estimation.validated':
        create_notification(
            user_id=payload['userId'],
            type='success',
            title='Estimation validée !',
            message='Votre estimation a été validée par nos experts',
            icon_name='CheckCircle',
            priority='high',
            trade_in_id=payload['tradeInId']
        )
    
    elif event_type == 'estimation.revision_requested':
        create_notification(
            user_id=payload['userId'],
            type='warning',
            title='Révision demandée',
            message=payload['comment'],
            icon_name='AlertCircle',
            priority='high',
            trade_in_id=payload['tradeInId']
        )

def create_notification(user_id, type, title, message, icon_name, priority, trade_in_id):
    """
    Insère notification dans Cloud SQL
    """
    import psycopg2
    
    conn = psycopg2.connect(os.environ['DATABASE_URL'])
    cur = conn.cursor()
    
    cur.execute("""
        INSERT INTO notifications (
            user_id, trade_in_id, type, title, message, 
            icon_name, priority, read, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, false, NOW())
    """, (user_id, trade_in_id, type, title, message, icon_name, priority))
    
    conn.commit()
    cur.close()
    conn.close()
```

#### Déploiement

```bash
# 1. Créer topic Pub/Sub
gcloud pubsub topics create trade-in-events

# 2. Créer subscriptions
gcloud pubsub subscriptions create slack-notifier-sub \
  --topic=trade-in-events \
  --push-endpoint=https://europe-west1-PROJECT_ID.cloudfunctions.net/slack_notifier

gcloud pubsub subscriptions create in-app-notifier-sub \
  --topic=trade-in-events \
  --push-endpoint=https://europe-west1-PROJECT_ID.cloudfunctions.net/in_app_notifier

# 3. Déployer Cloud Functions
gcloud functions deploy slack_notifier \
  --runtime=python311 \
  --trigger-topic=trade-in-events \
  --entry-point=handle_estimation_created \
  --set-env-vars=SLACK_WEBHOOK_URL=https://hooks.slack.com/...,APP_URL=https://...

gcloud functions deploy in_app_notifier \
  --runtime=python311 \
  --trigger-topic=trade-in-events \
  --entry-point=handle_validation_events \
  --set-env-vars=DATABASE_URL=postgresql://...
```

---

### 5.5 AGENT 4 - Interface Utilisateur (Web)

#### Configuration

```yaml
agent_id: web_interface
type: reactive_ui
framework: React 18 + TypeScript
deployment: Firebase Hosting / Cloud Run
```

#### Architecture frontend

```
┌─────────────────────────────────────────────────────────────────┐
│                  AGENT 4 - UI ARCHITECTURE                       │
└─────────────────────────────────────────────────────────────────┘

REACT APPLICATION (SPA)
├─ State Management : TanStack Query v5
├─ Routing : Wouter
├─ UI Components : shadcn/ui (Radix + Tailwind)
├─ Forms : react-hook-form + zod
└─ Build : Vite

API CLIENT
├─ Fetch wrapper avec retry logic
├─ Token management (session cookies)
├─ Cache invalidation automatique
└─ Optimistic updates

PAGES
├─ Public
│   ├─ /                (Home/Landing)
│   └─ /login           (Auth)
│
├─ Client (Protected)
│   ├─ /dashboard       (Vue d'ensemble)
│   ├─ /evaluation      (Flux complet 5 étapes) ★
│   ├─ /trade-ins       (Historique estimations)
│   └─ /trade-ins/:id   (Détail + actions)
│
└─ Admin (Role Protected)
    ├─ /admin/estimations           (Liste toutes estimations)
    ├─ /admin/estimations/:id       (Validation) ★
    ├─ /admin/pricing               (Config prix)
    ├─ /admin/market-kpi            (Upload Excel)
    └─ /admin/users                 (Gestion users)

COMPOSANTS RÉUTILISABLES
├─ GuidedPhotoCapture   (Capture 5 photos guidée)
├─ EvaluationResults    (Affichage prix + grades avec masquage)
├─ GradeDisplay         (Badge + justification IA)
├─ NotificationBell     (Badge count + dropdown)
└─ PriceBreakdown       (Détail calcul prix)
```

#### Déploiement Firebase Hosting

```bash
# 1. Build production
npm run build

# 2. Déployer sur Firebase
firebase deploy --only hosting

# firebase.json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ],
    "headers": [
      {
        "source": "/assets/**",
        "headers": [
          {
            "key": "Cache-Control",
            "value": "public, max-age=31536000, immutable"
          }
        ]
      }
    ]
  }
}
```

---

### 5.6 AGENT 5 - Mémoire & Suivi (Database)

#### Configuration

```yaml
agent_id: memory_persistence
type: relational_database
engine: Cloud SQL PostgreSQL 16
orm: Drizzle
backup: Cloud Storage + Point-in-time recovery
```

#### Migration vers Cloud SQL

```bash
# 1. Créer instance Cloud SQL
gcloud sql instances create tradein-db \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region=europe-west1 \
  --storage-type=SSD \
  --storage-size=20GB \
  --backup-start-time=03:00

# 2. Créer database
gcloud sql databases create tradein_prod \
  --instance=tradein-db

# 3. Créer user
gcloud sql users create app_user \
  --instance=tradein-db \
  --password=SECURE_PASSWORD

# 4. Obtenir connection string
gcloud sql instances describe tradein-db \
  --format="value(connectionName)"
# Output: project-id:europe-west1:tradein-db

# 5. Connection string pour app
DATABASE_URL="postgresql://app_user:SECURE_PASSWORD@/tradein_prod?host=/cloudsql/project-id:europe-west1:tradein-db"
```

#### Schema migration (Drizzle)

```typescript
// drizzle.config.ts
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './shared/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    connectionString: process.env.DATABASE_URL!
  }
});
```

```bash
# Push schema vers Cloud SQL
npx drizzle-kit push --force
```

#### Backup automatique

```bash
# 1. Activer backups automatiques (déjà actif avec --backup-start-time)
# 2. Configurer export vers Cloud Storage
gcloud sql backups create \
  --instance=tradein-db \
  --description="Manual backup before migration"

# 3. Restaurer depuis backup si besoin
gcloud sql backups restore BACKUP_ID \
  --backup-instance=tradein-db \
  --restore-instance=tradein-db-restored
```

---

## ☁️ 6. MIGRATION GOOGLE AI STUDIO - PLAN COMPLET

### 6.1 Mapping fichiers actuels → Services Google Cloud

| Fichier actuel | Service Google Cloud | Notes |
|----------------|---------------------|-------|
| **Backend** |
| `server/index.ts` | Cloud Run (conteneur) | Port 8080 standard |
| `server/routes.ts` | Cloud Run | Endpoints REST |
| `server/gemini-service.ts` | Vertex AI Endpoint (Gemini 2.5 Pro) | Modèle managé |
| `server/storage.ts` | Cloud SQL (PostgreSQL) | Instance managée |
| `server/db.ts` | Cloud SQL | Connection via Unix socket |
| `server/notifySlack.ts` | Cloud Functions | Trigger Pub/Sub |
| `server/ocr.ts` | Document AI | OCR managé (remplace Tesseract) |
| `server/pdf-generator.ts` | Cloud Run | Génération PDF |
| **Frontend** |
| `client/src/*` | Firebase Hosting | CDN global gratuit |
| **Storage** |
| Upload temporaire `/tmp` | Cloud Storage | Bucket régional |
| Photos devices | Cloud Storage | Lifecycle 30 jours |
| PDFs contrats | Cloud Storage | Persistant |
| **Auth** |
| `server/auth.ts` | Firebase Auth | OAuth, email/password |
| Sessions PostgreSQL | Firestore | NoSQL rapide |
| **Notifications** |
| Slack webhook | Cloud Functions + Pub/Sub | Event-driven |
| **Monitoring** |
| Console logs | Cloud Logging | Centralisé |
| Errors | Error Reporting | Alertes auto |

### 6.2 Architecture cible complète

```
┌─────────────────────────────────────────────────────────────────────┐
│                 ARCHITECTURE GOOGLE CLOUD COMPLÈTE                   │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────┐
│  UTILISATEURS    │
│  (Web/Mobile)    │
└────────┬─────────┘
         │ HTTPS
         ▼
┌─────────────────────────────────────────────────────────────────────┐
│  FIREBASE HOSTING (CDN Global)                                       │
│  ├─ React SPA (build Vite)                                           │
│  ├─ Cache assets (CSS, JS, images)                                   │
│  └─ Rewrites API → Cloud Run                                         │
└───────────────────────┬─────────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────────┐
│  CLOUD RUN (Backend API)                                             │
│  ├─ Container : node:20-alpine                                       │
│  ├─ Framework : Express.js                                           │
│  ├─ Auth : Firebase Admin SDK                                        │
│  └─ Auto-scaling : 0-100 instances                                   │
└───────┬─────────────────────────────────────────────────────────────┘
        │
        ├─▶ VERTEX AI (IA & ML)
        │   ├─ Gemini 2.5 Pro (Vision multimodale)
        │   ├─ Endpoint dédié : diagnostic-evaluator
        │   └─ Batch predictions pour optimiser coûts
        │
        ├─▶ DOCUMENT AI (OCR)
        │   ├─ Extraction texte images
        │   ├─ Détection champs structurés
        │   └─ Confidence scores
        │
        ├─▶ CLOUD SQL (Database)
        │   ├─ PostgreSQL 16
        │   ├─ Instance : db-f1-micro (dev) → db-n1-standard-1 (prod)
        │   ├─ Backups automatiques (3h du matin)
        │   └─ Connection via Unix socket
        │
        ├─▶ CLOUD STORAGE (Files)
        │   ├─ Bucket : tradein-photos (Lifecycle 30j)
        │   ├─ Bucket : tradein-contracts (Persistant)
        │   └─ CDN : Cloud CDN pour cache
        │
        ├─▶ FIRESTORE (Sessions optionnel)
        │   ├─ Collection : sessions
        │   └─ TTL : 7 jours
        │
        └─▶ SECRET MANAGER (Secrets)
            ├─ SLACK_WEBHOOK_URL
            ├─ STRIPE_SECRET_KEY
            └─ SESSION_SECRET

┌─────────────────────────────────────────────────────────────────────┐
│  CLOUD PUB/SUB (Event Bus)                                           │
│  ├─ Topic : trade-in-events                                          │
│  ├─ Subscriptions :                                                  │
│  │   ├─ slack-notifier                                               │
│  │   ├─ in-app-notifier                                              │
│  │   └─ email-sender (optionnel)                                     │
│  └─ DLQ : dead-letter-queue                                          │
└───────┬─────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│  CLOUD FUNCTIONS (Event Handlers)                                    │
│  ├─ slack_notifier : Envoie notifications Slack                      │
│  ├─ in_app_notifier : Crée notifications DB                          │
│  └─ email_sender : Envoie emails via SendGrid                        │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  MONITORING & OBSERVABILITY                                          │
│  ├─ Cloud Logging : Logs centralisés                                 │
│  ├─ Cloud Monitoring : Métriques + Dashboards                        │
│  ├─ Cloud Trace : Performance traces                                 │
│  ├─ Error Reporting : Alertes erreurs                                │
│  └─ Cloud Alerting : Notifications (email, SMS)                      │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│  SÉCURITÉ                                                            │
│  ├─ Identity Platform : Auth users                                   │
│  ├─ IAM : Rôles et permissions                                       │
│  ├─ VPC Service Controls : Périmètre sécurité                        │
│  └─ Cloud Armor : WAF + DDoS protection                              │
└─────────────────────────────────────────────────────────────────────┘
```

### 6.3 Étapes de migration détaillées

#### Phase 1 : Préparation (Jour 1-2)

```bash
# 1. Créer projet Google Cloud
gcloud projects create tradein-platform --name="Trade-In Platform"
gcloud config set project tradein-platform

# 2. Activer APIs nécessaires
gcloud services enable \
  run.googleapis.com \
  sqladmin.googleapis.com \
  aiplatform.googleapis.com \
  storage-component.googleapis.com \
  firestore.googleapis.com \
  pubsub.googleapis.com \
  cloudfunctions.googleapis.com \
  logging.googleapis.com \
  monitoring.googleapis.com

# 3. Créer bucket GCS
gsutil mb -l europe-west1 gs://tradein-photos
gsutil mb -l europe-west1 gs://tradein-contracts

# 4. Configurer lifecycle policies
cat > lifecycle.json << EOF
{
  "lifecycle": {
    "rule": [{
      "action": {"type": "Delete"},
      "condition": {"age": 30}
    }]
  }
}
EOF
gsutil lifecycle set lifecycle.json gs://tradein-photos
```

#### Phase 2 : Base de données (Jour 3-4)

```bash
# 1. Créer Cloud SQL instance
gcloud sql instances create tradein-db \
  --database-version=POSTGRES_16 \
  --tier=db-f1-micro \
  --region=europe-west1 \
  --storage-type=SSD \
  --storage-size=20GB \
  --backup-start-time=03:00 \
  --maintenance-window-day=SUN \
  --maintenance-window-hour=4

# 2. Créer database
gcloud sql databases create tradein_prod --instance=tradein-db

# 3. Créer user
gcloud sql users create app_user \
  --instance=tradein-db \
  --password=$(openssl rand -base64 32)

# 4. Migrer données depuis Neon
pg_dump $NEON_DATABASE_URL > backup.sql
psql "host=/cloudsql/tradein-platform:europe-west1:tradein-db dbname=tradein_prod user=app_user" < backup.sql

# 5. Vérifier migration
psql "host=/cloudsql/tradein-platform:europe-west1:tradein-db dbname=tradein_prod user=app_user" -c "\dt"
```

#### Phase 3 : Backend (Jour 5-7)

```bash
# 1. Créer Dockerfile
cat > Dockerfile << EOF
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8080

CMD ["node", "dist/index.js"]
EOF

# 2. Build et push image
gcloud builds submit --tag gcr.io/tradein-platform/backend

# 3. Déployer sur Cloud Run
gcloud run deploy backend \
  --image gcr.io/tradein-platform/backend \
  --region europe-west1 \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars="DATABASE_URL=postgresql://app_user:PASSWORD@/tradein_prod?host=/cloudsql/tradein-platform:europe-west1:tradein-db" \
  --add-cloudsql-instances tradein-platform:europe-west1:tradein-db \
  --memory 512Mi \
  --cpu 1 \
  --min-instances 0 \
  --max-instances 10

# 4. Obtenir URL
gcloud run services describe backend --region europe-west1 --format 'value(status.url)'
```

#### Phase 4 : IA Services (Jour 8-9)

```python
# vertex_ai_setup.py
from google.cloud import aiplatform

aiplatform.init(project='tradein-platform', location='europe-west1')

# 1. Créer endpoint Vertex AI
endpoint = aiplatform.Endpoint.create(display_name='diagnostic-evaluator')

# 2. Déployer modèle Gemini
model = aiplatform.Model.upload(
    display_name='gemini-2.5-pro-diagnostic',
    serving_container_image_uri='us-docker.pkg.dev/vertex-ai/prediction/tf2-cpu.2-13:latest',
    artifact_uri='gs://tradein-models/diagnostic-v1'
)

model.deploy(
    endpoint=endpoint,
    deployed_model_display_name='diagnostic-v1',
    machine_type='n1-standard-4',
    min_replica_count=1,
    max_replica_count=5
)

print(f"Endpoint ID: {endpoint.resource_name}")
```

#### Phase 5 : Event System (Jour 10-11)

```bash
# 1. Créer topic Pub/Sub
gcloud pubsub topics create trade-in-events

# 2. Créer subscriptions
gcloud pubsub subscriptions create slack-notifier-sub \
  --topic=trade-in-events

gcloud pubsub subscriptions create in-app-notifier-sub \
  --topic=trade-in-events

# 3. Déployer Cloud Functions
cd functions/slack_notifier
gcloud functions deploy slack_notifier \
  --runtime python311 \
  --trigger-topic trade-in-events \
  --entry-point handle_estimation_created \
  --set-env-vars SLACK_WEBHOOK_URL=https://hooks.slack.com/...,APP_URL=https://...

cd ../in_app_notifier
gcloud functions deploy in_app_notifier \
  --runtime python311 \
  --trigger-topic trade-in-events \
  --entry-point handle_validation_events \
  --set-env-vars DATABASE_URL=postgresql://...
```

#### Phase 6 : Frontend (Jour 12-13)

```bash
# 1. Build React app
cd client
npm run build

# 2. Initialiser Firebase
firebase init hosting
# Sélectionner: dist/ comme public directory
# Configurer: Single-page app (yes)

# 3. Configurer rewrites
cat > firebase.json << EOF
{
  "hosting": {
    "public": "dist",
    "rewrites": [
      {
        "source": "/api/**",
        "run": {
          "serviceId": "backend",
          "region": "europe-west1"
        }
      },
      {
        "source": "**",
        "destination": "/index.html"
      }
    ]
  }
}
EOF

# 4. Déployer
firebase deploy --only hosting
```

#### Phase 7 : Monitoring (Jour 14)

```bash
# 1. Créer dashboard Cloud Monitoring
gcloud monitoring dashboards create --config-from-file=dashboard.yaml

# 2. Configurer alertes
gcloud alpha monitoring policies create \
  --notification-channels=CHANNEL_ID \
  --display-name="High Error Rate" \
  --condition-display-name="Error rate > 5%" \
  --condition-threshold-value=5 \
  --condition-threshold-duration=300s

# 3. Activer Error Reporting (automatique)
```

### 6.4 Coûts estimés (mensuel)

| Service | Usage | Coût estimé |
|---------|-------|-------------|
| **Cloud Run** | 1M requêtes/mois, 2GB RAM | ~$10-15 |
| **Cloud SQL** | db-f1-micro (0.6GB RAM) | ~$25-30 |
| **Cloud Storage** | 50GB stockage + 100GB transfer | ~$3-5 |
| **Vertex AI (Gemini)** | 1000 analyses/mois (~4M tokens) | ~$15-20 |
| **Document AI** | 1000 OCR/mois | ~$2 |
| **Cloud Functions** | 100K invocations | ~$1-2 |
| **Firebase Hosting** | 10GB bandwidth | Gratuit |
| **Cloud Pub/Sub** | 1M messages | ~$0.50 |
| **Cloud Logging** | 10GB logs | ~$1-2 |
| **Cloud Monitoring** | Standard metrics | Gratuit |
| **TOTAL** | | **~$60-80/mois** |

**Optimisations possibles** :
- Batch predictions Vertex AI : -30% coûts IA
- Committed use Cloud SQL : -35% coûts DB
- Preemptible VMs Cloud Run : -50% coûts compute

---

## 🔐 7. SÉCURITÉ, VARIABLES ET SECRETS

### 7.1 Variables d'environnement actuelles

| Variable | Usage | Valeur exemple | Migration GCP |
|----------|-------|----------------|---------------|
| `DATABASE_URL` | Connection PostgreSQL | `postgresql://user:pass@host/db` | Cloud SQL connection string |
| `SESSION_SECRET` | Secret cookies sessions | `random_32_chars` | Secret Manager |
| `GEMINI_API_KEY` | Gemini API | `AIzaSy...` | Vertex AI (IAM) |
| `GOOGLE_API_KEY` | Alias Gemini | `AIzaSy...` | Vertex AI (IAM) |
| `OPENAI_API_KEY` | OpenAI fallback | `sk-proj-...` | Secret Manager |
| `SLACK_WEBHOOK_URL` | Slack notifications | `https://hooks.slack.com/...` | Secret Manager |
| `NOTIFY_SLACK` | Toggle Slack | `"1"` | Config Maps |
| `STRIPE_SECRET_KEY` | Stripe API | `sk_test_...` | Secret Manager |
| `SENDGRID_API_KEY` | SendGrid email | `SG....` | Secret Manager |
| `SENDGRID_FROM_EMAIL` | Email expéditeur | `noreply@...` | Config Maps |
| `REPLIT_DOMAINS` | Domaine app | `app.replit.dev` | ENV (automatique) |
| `NODE_ENV` | Environment | `production` | ENV (automatique) |
| `PORT` | Port serveur | `5000` | `8080` (Cloud Run standard) |

### 7.2 Migration vers Secret Manager

```bash
# 1. Créer secrets
echo -n "SLACK_WEBHOOK_URL_VALUE" | \
  gcloud secrets create slack-webhook-url --data-file=-

echo -n "SESSION_SECRET_VALUE" | \
  gcloud secrets create session-secret --data-file=-

echo -n "STRIPE_SECRET_KEY_VALUE" | \
  gcloud secrets create stripe-secret-key --data-file=-

# 2. Donner accès Cloud Run
gcloud secrets add-iam-policy-binding slack-webhook-url \
  --member=serviceAccount:SERVICE_ACCOUNT@tradein-platform.iam.gserviceaccount.com \
  --role=roles/secretmanager.secretAccessor

# 3. Monter secrets dans Cloud Run
gcloud run services update backend \
  --update-secrets=SLACK_WEBHOOK_URL=slack-webhook-url:latest,SESSION_SECRET=session-secret:latest

# 4. Accéder dans code
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

const client = new SecretManagerServiceClient();

async function getSecret(secretId: string): Promise<string> {
  const [version] = await client.accessSecretVersion({
    name: `projects/tradein-platform/secrets/${secretId}/versions/latest`
  });
  return version.payload.data.toString();
}

// Usage
const slackWebhook = await getSecret('slack-webhook-url');
```

### 7.3 Bonnes pratiques Google Cloud

#### IAM (Identity Access Management)

```bash
# 1. Créer service account pour Cloud Run
gcloud iam service-accounts create backend-sa \
  --display-name="Backend Service Account"

# 2. Donner permissions minimales
gcloud projects add-iam-policy-binding tradein-platform \
  --member=serviceAccount:backend-sa@tradein-platform.iam.gserviceaccount.com \
  --role=roles/cloudsql.client  # Accès Cloud SQL

gcloud projects add-iam-policy-binding tradein-platform \
  --member=serviceAccount:backend-sa@tradein-platform.iam.gserviceaccount.com \
  --role=roles/storage.objectViewer  # Lecture Cloud Storage

gcloud projects add-iam-policy-binding tradein-platform \
  --member=serviceAccount:backend-sa@tradein-platform.iam.gserviceaccount.com \
  --role=roles/aiplatform.user  # Vertex AI predictions

# 3. Utiliser service account dans Cloud Run
gcloud run services update backend \
  --service-account=backend-sa@tradein-platform.iam.gserviceaccount.com
```

#### VPC Service Controls (Périmètre sécurité)

```bash
# 1. Créer périmètre sécurité
gcloud access-context-manager perimeters create tradein-perimeter \
  --resources=projects/tradein-platform \
  --restricted-services=storage.googleapis.com,sqladmin.googleapis.com

# 2. Autoriser uniquement IPs spécifiques
gcloud compute firewall-rules create allow-admin-ip \
  --direction=INGRESS \
  --priority=1000 \
  --network=default \
  --action=ALLOW \
  --rules=tcp:5432 \
  --source-ranges=ADMIN_IP/32
```

#### Audit Logging

```bash
# 1. Activer audit logs
gcloud projects set-iam-policy tradein-platform policy.yaml

# policy.yaml
auditConfigs:
- auditLogConfigs:
  - logType: ADMIN_READ
  - logType: DATA_READ
  - logType: DATA_WRITE
  service: cloudsql.googleapis.com
```

---

## 🧾 8. RÉSUMÉ EXÉCUTIF POUR MIGRATION

### 8.1 Résumé 15 lignes

La plateforme Trade-In est une application SaaS complète de reprise de smartphones avec validation IA et humaine. Pour la migrer vers Google AI Studio/Cloud :

1. **Agents IA** : Créer 5 agents autonomes (Diagnostic IA, Validation humaine, Notifications, UI, Persistance)
2. **Backend** : Déployer API Express sur Cloud Run (conteneur Node.js, auto-scale)
3. **IA** : Utiliser Vertex AI avec Gemini 2.5 Pro pour analyse cosmétique multimodale
4. **Database** : Migrer PostgreSQL vers Cloud SQL avec backups automatiques
5. **Events** : Implémenter architecture événementielle avec Cloud Pub/Sub + Cloud Functions
6. **Frontend** : Héberger React SPA sur Firebase Hosting (CDN global gratuit)
7. **Storage** : Stocker images/PDFs sur Cloud Storage avec lifecycle policies
8. **Auth** : Migrer sessions vers Firebase Auth ou conserver avec Firestore
9. **Monitoring** : Cloud Logging + Monitoring + Error Reporting pour observabilité
10. **Sécurité** : Secret Manager pour clés API, IAM pour permissions, VPC pour isolation
11. **Notifications** : Cloud Functions déclenchées par Pub/Sub (Slack, in-app, email)
12. **OCR** : Remplacer Tesseract.js par Document AI (managé, plus précis)
13. **Coûts** : ~60-80$/mois pour 1000 estimations/mois (optimisable avec committed use)
14. **Migration** : 14 jours avec approche incrémentale (DB → Backend → IA → Events → Frontend)
15. **Résultat** : Architecture serverless scalable, résiliente, observée, avec IA de pointe

### 8.2 Checklist de migration (40 tâches)

#### Infrastructure (8 tâches)

- [ ] Créer projet Google Cloud
- [ ] Activer APIs nécessaires (15+)
- [ ] Configurer régions (europe-west1)
- [ ] Créer buckets Cloud Storage
- [ ] Configurer lifecycle policies
- [ ] Créer topics/subscriptions Pub/Sub
- [ ] Configurer VPC et Firewall
- [ ] Activer Cloud Monitoring

#### Base de données (5 tâches)

- [ ] Créer instance Cloud SQL PostgreSQL
- [ ] Migrer schéma Drizzle (npm run db:push)
- [ ] Export/Import données depuis Neon
- [ ] Configurer backups automatiques
- [ ] Tester connection depuis Cloud Run

#### Backend API (7 tâches)

- [ ] Créer Dockerfile multi-stage
- [ ] Build image (Cloud Build)
- [ ] Déployer Cloud Run avec secrets
- [ ] Configurer auto-scaling
- [ ] Tester endpoints API
- [ ] Migrer sessions vers Firestore (optionnel)
- [ ] Configurer Cloud Armor (WAF)

#### IA Services (5 tâches)

- [ ] Créer endpoint Vertex AI
- [ ] Déployer modèle Gemini 2.5 Pro
- [ ] Migrer prompts vers Vertex AI
- [ ] Configurer Document AI (OCR)
- [ ] Tester prédictions batch

#### Event System (4 tâches)

- [ ] Implémenter publishing Pub/Sub backend
- [ ] Déployer Cloud Function slack_notifier
- [ ] Déployer Cloud Function in_app_notifier
- [ ] Tester flow complet d'événements

#### Frontend (4 tâches)

- [ ] Build React app (npm run build)
- [ ] Configurer Firebase Hosting
- [ ] Déployer avec rewrites Cloud Run
- [ ] Tester routing et API calls

#### Sécurité (4 tâches)

- [ ] Migrer secrets vers Secret Manager
- [ ] Configurer IAM roles/permissions
- [ ] Créer service accounts dédiés
- [ ] Activer audit logging

#### Monitoring (3 tâches)

- [ ] Créer dashboards Cloud Monitoring
- [ ] Configurer alertes (erreurs, latence)
- [ ] Tester Error Reporting

---

## 🎯 CONCLUSION

Cette application est parfaitement adaptée à une migration Google AI Studio grâce à :

✅ **Architecture modulaire** : Backend, Frontend, IA, DB découplés  
✅ **Workflow événementiel** : Facile à mapper sur Pub/Sub  
✅ **IA centrale** : Gemini 2.5 Pro déjà utilisé (Vertex AI natif)  
✅ **Human-in-the-loop** : Validation admin essentielle (Agent 2)  
✅ **Observabilité** : Logs, métriques, erreurs bien structurés

**ROI de la migration** :
- 🚀 **Scalabilité** : Auto-scale de 0 à 1000+ utilisateurs
- 💰 **Coûts** : Pay-as-you-go, ~60-80$/mois au démarrage
- 🔒 **Sécurité** : Managed services, IAM, Secret Manager
- 📊 **Observabilité** : Monitoring Google Cloud natif
- 🌍 **Global** : CDN Firebase, régions multiples
- 🛠️ **Maintenance** : Zéro gestion infrastructure

**Prochaines étapes** :
1. Valider architecture avec équipe
2. Provisionner infrastructure GCP
3. Migration phase par phase (14 jours)
4. Tests end-to-end
5. Mise en production progressive (canary deployment)
