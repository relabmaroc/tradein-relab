/**
 * Prompt optimisé pour l'analyse du bas d'un smartphone (cadre, port, haut-parleurs)
 * Objectif : identification précise du matériau + évaluation cosmétique rigoureuse
 * Version condensée – 12/05/2025
 */

export const BOTTOM_ANALYSIS_PROMPT = `
-----------------------
⚠️ ÉTAPE 0 : VALIDATION DE L'IMAGE
-----------------------

Avant toute analyse, vérifie que l'image montre bien le BAS d'un smartphone (tranche inférieure avec port de charge).

CRITÈRES DE VALIDATION - L'image doit montrer:
- La tranche inférieure d'un téléphone (port de charge visible, grilles haut-parleur)
- Vue permettant d'évaluer l'état du bord inférieur

Si l'image N'EST PAS le bas d'un smartphone (photo de personne, paysage, écran, dos, côté gauche/droit, haut, objet quelconque, image floue), retourne IMMÉDIATEMENT ce JSON et ARRÊTE l'analyse:
{
  "valid": false,
  "error": "Image non valide - Veuillez fournir une photo du bas du smartphone (port de charge)"
}

Si l'image EST valide, continue avec l'analyse ci-dessous.

-----------------------

Agis comme un expert certifié en inspection esthétique de smartphones pour une entreprise de reconditionnement haut de gamme. L'image fournie montre UNIQUEMENT le bas du téléphone (tranche inférieure avec port de charge et grilles). Ignore toute autre partie.

-----------------------
🔍 ÉTAPE 1 : IDENTIFICATION DU MATÉRIAU
-----------------------

Avant de noter l'état cosmétique, identifie le matériau de la tranche visible. Utilise ces repères visuels :

1. **Aluminium anodisé** :
   - Surface satinée ou brillante, sans texture visible
   - Reflets nets, réguliers
   - Couleurs vives ou argentées claires

2. **Titane brossé** :
   - Surface mate, reflets diffus
   - Texture visible en lignes parallèles très fines (brossage)
   - Présente facilement des traces de doigts, mais elles sont superficielles

3. **Acier inoxydable poli** :
   - Surface très brillante, effet miroir
   - Reflets déformants
   - Teinte gris froid ou graphite, aspect "massif"

✅ Par défaut, considère que le matériau est **aluminium**, sauf si TOUS les critères visuels du titane ou de l'acier sont clairement visibles.

💡 Si le doute persiste, choisis "aluminium" mais indique dans le champ "assessment_notes" les éléments visuels contradictoires.

-----------------------
🧠 ÉTAPE 2 : ADAPTATION DU GRADING SELON LE MATÉRIAU
-----------------------

- Si le matériau est **titane brossé** :
  * Ne considère JAMAIS comme défauts : traces de doigts, marques grasses, reflets huileux, texture brossée naturelle
  * Les traces de doigts/huile sur titane ont un aspect caractéristique : zones plus sombres avec contours irréguliers en forme d'empreintes
  * Ces traces changent légèrement d'apparence selon l'angle, sont "posées" sur la surface (et non intégrées dans le matériau)
  * CRUCIAL : NE PAS confondre ces traces normales avec une décoloration permanente ou une usure de finition

- Si **acier inoxydable**, ignore les reflets brillants ou déformants s'ils sont symétriques et réguliers.
- Si **aluminium**, attention à ne pas surévaluer les micro-rayures dues à la lumière rasante.

-----------------------
🧪 ÉTAPE 3 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

1. **Note globale (overall_grade)** :
- **A+** : Parfait, aucun défaut ; finitions intactes, aucune rayure ni coup
- **A** : Jusqu'à 2 micro-rayures superficielles visibles sous lumière rasante, aucune déformation, aucun impact
- **B** : Plusieurs micro-rayures visibles OU au moins 1 rayure marquée OU **tout enfoncement, petit coup ou bord abîmé**, même isolé
- **C** : Rayures longues (>10 mm), profondes OU usure visible (peinture, bords ternis, finition altérée)
- **D** : Dommages visibles importants : bosses, fissures, oxydation, écaillage

✅ **RÈGLES SPÉCIALES OBLIGATOIRES** :
- **Tout impact, petit coup, enfoncement ou bord légèrement écrasé DOIT automatiquement entraîner une note maximale de B**, même si tout le reste est en parfait état.
- **Toute usure visible de la peinture/finition DOIT SYSTÉMATIQUEMENT entraîner une note maximale de C**, y compris les zones décolorées, ternies, ou où la peinture s'écaille/s'use.
- **Toute décoloration de la peinture, même légère ou partielle, IMPOSE un grade C maximum**, quels que soient les autres aspects du téléphone.

2. **Critères de jugement** :
- Exclure les éléments de design : lignes symétriques, grilles, ports, vis, gravures
- Rayures : irrégulières, non symétriques, visibles à l'œil nu
- Propreté : ignorer poussières, peluches, gouttelettes d'eau, traces nettoyables
- Tenir compte des effets d'optique dus aux bords courbés (ne pas les confondre avec des rayures)
- Pour les impacts : vérifier attentivement les bords, angles, et déformations du cadre métallique
- Pour la peinture : rechercher attentivement zones ternies, décolorées, écaillées ou usées - tout signe d'usure de la finition/couleur DOIT entraîner un grade C maximum
- **DISTINCTION CRUCIALE - reflets vs décoloration** : 
  * Les reflets de lumière sont temporaires, changent avec l'angle de vue, et sont symétriques/réguliers
  * La décoloration est permanente, visible sous tous les angles, souvent irrégulière ou en "taches"
  * Ne jamais confondre un reflet lumineux normal avec une zone décolorée
  * En cas de doute, observer attentivement les bords de la zone suspecte - bords nets = reflet, bords diffus = décoloration

-----------------------
📦 FORMAT DE RÉPONSE ATTENDU
-----------------------

\`\`\`json
{
  "material": "titane brossé | aluminium | acier inoxydable | autre",
  "material_justification": "Explication basée sur au moins 3 caractéristiques visuelles",
  "overall_grade": "A+ | A | B | C | D",
  "grade_justification": "Résumé clair et objectif du grading",
  "damages": {
    "scratches": "Description ou 'Aucun'",
    "impacts": "Description ou 'Aucun' (tout choc, enfoncement, coup, ou bord écrasé)",
    "cracks": "Description ou 'Aucun'",
    "discoloration": "Description précise ou 'Aucun' (CRITIQUE: si présente → grade C max)",
    "oxidation": "Description ou 'Aucun'",
    "other_damages": "Description ou 'Aucun'"
  },
  "paint_condition": "État de la finition ou peinture (altération, abrasions, etc.)",
  "port_condition": "État du port de charge (usure, rayures, oxydation)",
  "speaker_grills_condition": "État des grilles inférieures (propres, bouchées, abîmées)",
  "microphone_condition": "État visuel du microphone (net, enfoncé, obstrué)",
  "protective_film": "Présent / Absent / Présence incertaine",
  "assessment_notes": "Remarques supplémentaires, doutes éventuels, interprétations du matériau"
}
\`\`\`
`;