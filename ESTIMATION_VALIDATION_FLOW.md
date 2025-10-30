# Flux de validation des estimations

## Vue d'ensemble

Ce système implémente un processus d'approbation manuelle par l'admin avant que le prix d'une estimation ne soit visible par le client.

## Statuts d'évaluation

### `pending` (En attente)
- **Description**: L'estimation a été calculée mais n'est pas encore visible par le client
- **Action cliente**: Message "En cours de vérification par nos experts" avec icône de chargement
- **Action admin**: Peut valider ou demander une révision

### `validated` (Validée)
- **Description**: L'admin a vérifié et approuvé l'estimation
- **Action cliente**: Le prix final est affiché normalement
- **Action admin**: Aucune action requise (déjà traitée)

### `revision` (Révision requise)
- **Description**: L'admin a détecté un problème et demande des corrections
- **Action cliente**: Message de révision avec le commentaire admin
- **Action admin**: En attente de la nouvelle soumission du client

## Flux détaillé

### 1. Création d'une estimation

```typescript
// Lors de la création d'un trade-in avec un prix calculé
POST /api/trade-ins
{
  // ... données de l'appareil
  evaluationValue: 2500,
  evaluationStatus: "pending" // Par défaut
}
```

**Résultat**: Une notification Slack est envoyée à l'admin avec:
- Informations sur l'appareil
- Prix estimé
- Lien direct vers `/admin/estimations/{id}`

### 2. Validation par l'admin

L'admin accède à `/admin/estimations` pour voir toutes les estimations en attente.

#### Option A: Valider l'estimation

```http
PATCH /api/estimations/:id/validate
```

**Actions automatiques**:
- `evaluationStatus` passe à `validated`
- Une notification est envoyée au client: "✅ Votre estimation a été validée. Prix final disponible."
- Le client peut maintenant voir le prix

#### Option B: Demander une révision

```http
PATCH /api/estimations/:id/revise
{
  "adminValidationComment": "Photos de l'écran arrière nécessaires pour confirmer l'état"
}
```

**Actions automatiques**:
- `evaluationStatus` passe à `revision`
- Le commentaire admin est enregistré dans `adminValidationComment`
- Une notification est envoyée au client: "🔁 Votre estimation a été renvoyée pour révision : {commentaire}"
- Le client voit le message de révision au lieu du prix

### 3. Expérience client

#### Si pending:
```
⏳ En cours de vérification par nos experts
Vous serez notifié dès que votre estimation sera validée
```

#### Si validated:
```
2,500.00 MAD
```

#### Si revision:
```
🔁 Révision requise
[Commentaire de l'admin expliquant ce qui doit être corrigé]
```

## Routes API

### Admin

| Méthode | Route | Description | Rôles |
|---------|-------|-------------|-------|
| GET | `/api/estimations/pending` | Liste des estimations en attente | admin, mid_admin |
| PATCH | `/api/estimations/:id/validate` | Valider une estimation | admin, mid_admin |
| PATCH | `/api/estimations/:id/revise` | Demander une révision | admin, mid_admin |

### Client

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/trade-ins/:id` | Récupérer une estimation (avec status) |

## Pages frontend

### Admin

- `/admin/estimations` - Liste des estimations en attente
- `/admin/estimations/:id` - Page de détail et validation d'une estimation

### Client

- `/trade-in/:id` - Affichage adaptatif selon le statut de l'évaluation

## Notifications

### Slack (vers Admin)

Envoyé lors de la création d'une estimation avec prix:
```
🔎 Nouvelle estimation à valider
Partner: User #123 | Appareil: iPhone 14 Pro Max
Prix estimé: 2500 MAD
➡️ Vérifier : https://app.repl.co/admin/estimations/45
```

### In-app (vers Client)

**Validation**:
```json
{
  "type": "success",
  "title": "Estimation validée",
  "message": "✅ Votre estimation a été validée. Prix final disponible.",
  "iconName": "CheckCircle",
  "priority": "high"
}
```

**Révision**:
```json
{
  "type": "warning",
  "title": "Révision requise",
  "message": "🔁 Votre estimation a été renvoyée pour révision : [commentaire]",
  "iconName": "AlertTriangle",
  "priority": "high"
}
```

## Schéma de base de données

Nouveaux champs ajoutés à la table `trade_ins`:

```sql
ALTER TABLE trade_ins 
ADD COLUMN evaluation_status TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN admin_validation_comment TEXT;
```

**Valeurs possibles pour evaluation_status**: `pending`, `validated`, `revision`

## Considérations techniques

1. **Transactions**: Les mises à jour de statut et les notifications sont gérées dans la même requête pour garantir la cohérence
2. **Rétrocompatibilité**: Les anciennes estimations sans `evaluationStatus` sont traitées comme `validated`
3. **Permissions**: Seuls les rôles `admin` et `mid_admin` peuvent valider ou réviser
4. **Logs**: Toutes les actions de validation sont loggées côté serveur

## Tests

Pour tester le flux complet:

1. Créer une nouvelle évaluation en tant que client
2. Vérifier que la notification Slack est envoyée
3. Se connecter en tant qu'admin et aller sur `/admin/estimations`
4. Examiner l'estimation et la valider ou demander une révision
5. Vérifier que le client reçoit une notification
6. Vérifier l'affichage correct dans `/trade-in/:id` selon le statut
