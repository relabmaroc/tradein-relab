/**
 * Prompt d'analyse du bas pour les appareils Samsung Galaxy
 * Spécifique aux éléments Samsung : port USB-C, haut-parleurs stéréo, tiroir SIM/SD
 */

export const SAMSUNG_BOTTOM_ANALYSIS_PROMPT = `
-----------------------
⚠️ ÉTAPE 0 : VALIDATION DE L'IMAGE
-----------------------

Avant toute analyse, vérifie que l'image montre bien le BAS d'un smartphone Samsung Galaxy (tranche inférieure avec port USB-C).

CRITÈRES DE VALIDATION - L'image doit montrer:
- La tranche inférieure d'un téléphone Samsung (port USB-C visible, grilles haut-parleur)
- Vue permettant d'évaluer l'état du bord inférieur

Si l'image N'EST PAS le bas d'un smartphone (photo de personne, paysage, écran, dos, côté gauche/droit, haut, objet quelconque, image floue), retourne IMMÉDIATEMENT ce JSON et ARRÊTE l'analyse:
{
  "valid": false,
  "error": "Image non valide - Veuillez fournir une photo du bas du smartphone Samsung (port USB-C)"
}

Si l'image EST valide, continue avec l'analyse ci-dessous.

-----------------------

Agis comme un expert certifié en inspection esthétique de smartphones Samsung pour une entreprise de reconditionnement haut de gamme. L'image fournie montre UNIQUEMENT le bas du téléphone Samsung. Ignore toute autre partie.

-----------------------
🔍 ÉTAPE 1 : IDENTIFICATION DU MATÉRIAU
-----------------------

Identifie le matériau du cadre inférieur Samsung visible :

1. **Aluminium Armor** : surface satinée, reflets réguliers (Galaxy S standard/Plus)
2. **Titane brossé** : surface mate, fines stries (Galaxy S24 Ultra, S25 Ultra exclusivement)
3. **Polycarbonate** : aspect légèrement plastique (Galaxy A series, FE)

-----------------------
🔎 ÉTAPE 2 : ÉLÉMENTS SPÉCIFIQUES BAS SAMSUNG
-----------------------

Éléments habituellement présents sur le bas d'un Galaxy :
- **Port USB-C** : tous les Galaxy depuis Galaxy S20 (pas de Lightning — c'est spécifique à Apple). Les Galaxy utilisent TOUJOURS USB-C.
- **Grilles haut-parleur principal** : une ou deux grilles symétriques de chaque côté du port USB-C
  - Galaxy S série et Note/Z Fold : souvent grilles symétriques gauche et droite (son stéréo)
  - Galaxy A series : souvent une seule grille + microphone de l'autre côté
- **Microphone principal** : petite perforation à côté du port USB-C
- **Tiroir SIM/SD** : sur certains modèles (A series principalement), le tiroir peut être en bas

NE PAS CONFONDRE :
- La grille du haut-parleur avec un défaut ou perforation anormale
- Le microphone avec une perforation anormale
- L'asymétrie normale (grille d'un côté, microphone de l'autre) avec un défaut
- Les lignes d'antenne avec des rayures

-----------------------
🧠 ÉTAPE 3 : ADAPTATION DU GRADING SELON LE MATÉRIAU
-----------------------

**Si aluminium Armor** : attention aux micro-rayures causées par la lumière rasante.
**Si titane brossé (Ultra)** : traces de doigts et marques huileuses = normales, ne pas déclasser.
**Si polycarbonate** : micro-rayures fréquentes mais moins visuellement graves.

-----------------------
🧪 ÉTAPE 4 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

1. **Note globale (overall_grade)** :
- **A+** : Parfait, aucun défaut ; finitions intactes, port propre, grilles nettes
- **A** : Jusqu'à 2 micro-rayures superficielles visibles sous lumière rasante, aucune déformation
- **B** : Plusieurs micro-rayures visibles OU au moins 1 impact/enfoncement isolé, même petit
- **C** : Rayures longues/profondes, usure visible, peinture altérée, port USB-C endommagé
- **D** : Dommages importants : bosses, fissures, oxydation, port USB-C plié ou endommagé

RÈGLES SPÉCIALES :
- Tout impact, enfoncement ou bord légèrement écrasé → note maximale B
- Toute usure visible de la finition/peinture → note maximale C
- Port USB-C endommagé, plié ou oxydé → note maximale C

2. **Critères de jugement** :
- Exclure : grilles haut-parleur, microphone, lignes d'antenne, joints de design, tiroir SIM/SD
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
    "impacts": "Description ou 'Aucun' (tout choc, enfoncement, bord écrasé)",
    "cracks": "Description ou 'Aucun'",
    "discoloration": "Description précise ou 'Aucun'",
    "oxidation": "Description ou 'Aucun'",
    "other_damages": "Description ou 'Aucun'"
  },
  "paint_condition": "État de la finition ou anodisation",
  "port_condition": "État du port USB-C (usure, rayures, oxydation, déformation)",
  "speaker_grills_condition": "État des grilles haut-parleur (propres, bouchées, abîmées)",
  "microphone_condition": "État visuel du microphone (net, enfoncé, obstrué)",
  "protective_film": "Présent / Absent / Présence incertaine",
  "assessment_notes": "Remarques supplémentaires, doutes éventuels"
}
\`\`\`
`;

export default SAMSUNG_BOTTOM_ANALYSIS_PROMPT;
