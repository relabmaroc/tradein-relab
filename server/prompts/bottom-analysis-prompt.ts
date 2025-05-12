/**
 * Prompt optimisé pour l'analyse du bas d'un smartphone (cadre, port, haut-parleurs)
 * Objectif : identification précise du matériau + évaluation cosmétique rigoureuse
 * Version condensée – 12/05/2025
 */

export const BOTTOM_ANALYSIS_PROMPT = `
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

- Si le matériau est **titane brossé**, ne considère pas comme défauts : traces grasses, reflets huileux, texture brossée naturelle.
- Si **acier inoxydable**, ignore les reflets brillants ou déformants s'ils sont symétriques et réguliers.
- Si **aluminium**, attention à ne pas surévaluer les micro-rayures dues à la lumière rasante.

-----------------------
🧪 ÉTAPE 3 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

1. **Note globale (overall_grade)** :
- A+ : Parfait, aucun défaut, finitions intactes
- A : Jusqu'à 2 micro-rayures très légères visibles sous lumière rasante
- B : Plusieurs micro-rayures visibles, 1–3 rayures fines
- C : Rayures longues/profondes, légères décolorations ou usure
- D : Dommages marqués, oxydation, enfoncements

2. **Critères de jugement** :
- Exclure les éléments de design : lignes symétriques, grilles, ports, vis, gravures
- Rayures : irrégulières, non symétriques, visibles à l'œil nu
- Propreté : ignorer poussières, peluches, gouttelettes d'eau, traces nettoyables
- Tenir compte des effets d'optique dus aux bords courbés (ne pas les confondre avec des rayures)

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
    "cracks": "Description ou 'Aucun'",
    "discoloration": "Description ou 'Aucun'",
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