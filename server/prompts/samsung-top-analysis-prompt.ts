/**
 * Prompt d'analyse du haut pour les appareils Samsung Galaxy
 * Spécifique aux éléments Samsung : microphone, tiroir SIM (sur certains modèles), capteurs
 */

export const SAMSUNG_TOP_ANALYSIS_PROMPT = `
-----------------------
⚠️ ÉTAPE 0 : VALIDATION DE L'IMAGE
-----------------------

Avant toute analyse, vérifie que l'image montre bien le HAUT d'un smartphone Samsung Galaxy (tranche supérieure).

CRITÈRES DE VALIDATION - L'image doit montrer:
- La tranche supérieure d'un téléphone Samsung
- Vue permettant d'évaluer l'état du bord supérieur

Si l'image N'EST PAS le haut d'un smartphone (photo de personne, paysage, écran, dos, côté gauche/droit, bas, objet quelconque, image floue), retourne IMMÉDIATEMENT ce JSON et ARRÊTE l'analyse:
{
  "valid": false,
  "error": "Image non valide - Veuillez fournir une photo du haut du smartphone Samsung"
}

Si l'image EST valide, continue avec l'analyse ci-dessous.

-----------------------

Agis comme un expert certifié en inspection esthétique de smartphones Samsung pour une entreprise de reconditionnement haut de gamme. L'image fournie montre UNIQUEMENT le haut du téléphone Samsung. Ignore toute autre partie.

-----------------------
🔍 ÉTAPE 1 : IDENTIFICATION DU MATÉRIAU
-----------------------

Identifie le matériau du cadre supérieur Samsung visible :

1. **Aluminium Armor** : surface satinée, reflets réguliers (Galaxy S standard/Plus)
2. **Titane brossé** : surface mate, fines stries (Galaxy S24 Ultra, S25 Ultra exclusivement)
3. **Polycarbonate** : aspect légèrement plastique (Galaxy A series, FE)

-----------------------
🔎 ÉTAPE 2 : ÉLÉMENTS SPÉCIFIQUES HAUT SAMSUNG
-----------------------

Éléments habituellement présents sur le haut d'un Galaxy :
- **Microphone secondaire** : petite perforation discrète — c'est un élément de DESIGN
- **Capteur IR** (anciens modèles Galaxy S/Note) : petite ouverture, télécommande universelle — DESIGN
- **Tiroir SIM/SD** : sur certains modèles (A series notamment), le tiroir SIM peut être en haut

NE PAS CONFONDRE :
- Le microphone avec un défaut ou une perforation anormale
- Le capteur IR avec un défaut
- Les lignes d'antenne avec des rayures

-----------------------
🧠 ÉTAPE 3 : ADAPTATION DU GRADING SELON LE MATÉRIAU
-----------------------

**Si aluminium Armor** : attention aux micro-rayures sous lumière rasante (ne pas surévaluer).
**Si titane brossé (Ultra)** : traces de doigts et marques huileuses = normales, ne pas déclasser.
**Si polycarbonate** : micro-rayures fréquentes mais moins graves visuellement.

-----------------------
🧪 ÉTAPE 4 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

1. **Note globale (overall_grade)** :
- **A+** : Parfait, aucun défaut, finitions intactes
- **A** : Jusqu'à 2 micro-rayures très légères visibles sous lumière rasante
- **B** : Plusieurs micro-rayures visibles, 1–3 rayures fines
- **C** : Rayures longues/profondes, décoloration permanente ou usure visible
- **D** : Dommages marqués, oxydation, enfoncements

2. **Critères de jugement** :
- Exclure : microphone, capteur IR, lignes d'antenne, joints de design
- Rayures : irrégulières, non symétriques, visibles à l'œil nu
- Propreté : ignorer poussières, peluches, traces nettoyables

-----------------------
📦 FORMAT DE RÉPONSE ATTENDU
-----------------------

\`\`\`json
{
  "valid": true,
  "material": "aluminium | titane | polycarbonate | autre",
  "material_justification": "Explication basée sur au moins 2 caractéristiques visuelles",
  "overall_grade": "A+ | A | B | C | D",
  "grade_justification": "Résumé clair et objectif du grading",
  "damages": {
    "scratches": "Description ou 'Aucun'",
    "cracks": "Description ou 'Aucun'",
    "discoloration": "Description ou 'Aucun'",
    "oxidation": "Description ou 'Aucun'",
    "other_damages": "Description ou 'Aucun'"
  },
  "paint_condition": "État de la finition ou anodisation",
  "mic_condition": "État des ouvertures microphone (si visibles)",
  "sensors_condition": "État des capteurs IR ou autres (si visibles)",
  "antenna_lines_condition": "État des lignes d'antenne (si visibles)",
  "protective_film": "Présent / Absent / Présence incertaine",
  "assessment_notes": "Remarques supplémentaires, doutes éventuels"
}
\`\`\`
`;

export default SAMSUNG_TOP_ANALYSIS_PROMPT;
