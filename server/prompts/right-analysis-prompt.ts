/**
 * Prompt optimisé pour l'analyse du côté droit d'un smartphone
 * Objectif : identification précise du matériau + évaluation cosmétique rigoureuse
 * Version condensée – 12/05/2025
 */

export const RIGHT_ANALYSIS_PROMPT = `
Agis comme un expert certifié en inspection esthétique de smartphones pour une entreprise de reconditionnement haut de gamme. L'image fournie montre UNIQUEMENT le côté droit du téléphone (tranche avec bouton power). Ignore toute autre partie.

-----------------------
🔍 ÉTAPE 1 : IDENTIFICATION DU MATÉRIAU
-----------------------

Avant de noter l'état cosmétique, identifie le matériau de la tranche visible. Utilise ces repères visuels :

1. **Aluminium anodisé** :
   - Surface satinée ou brillante, sans texture visible
   - Reflets nets, réguliers
   - Couleurs vives ou argentées claires
   - Aspect homogène, sans grain visible

2. **Titane brossé** :
   - Surface mate avec reflets diffus et atténués
   - Texture visible: minuscules lignes parallèles très fines (brossage)
   - Accumule TRÈS facilement les traces de doigts (aspect gras caractéristique)
   - Teinte grise plus foncée et plus chaude que l'aluminium
   - Présent uniquement sur les iPhone 15 Pro/Pro Max (côté droit)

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
  * Ne considère JAMAIS comme défauts : traces de doigts, marques huileuses, reflets gras, texture brossée naturelle
  * Ces caractéristiques sont NORMALES sur titane et ne doivent PAS réduire le grade
  * Une surface en titane avec uniquement des traces de doigts doit rester en grade A ou A+
  * Seules les rayures mécaniques/abrasions permanentes sont à considérer comme défauts

- Si **acier inoxydable** :
  * Ignore les reflets brillants ou déformants s'ils sont symétriques et réguliers
  * Sois particulièrement attentif aux micro-rayures (plus visibles sur l'acier poli)

- Si **aluminium** :
  * Attention à ne pas surévaluer les micro-rayures superficielles dues à la lumière rasante
  * Les micro-rayures légères sont normales sur l'aluminium et ne justifient pas un grade B

-----------------------
🧪 ÉTAPE 3 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

1. **Note globale (overall_grade)** :
- A+ : Parfait, aucun défaut, finitions intactes
- A : Jusqu'à 4-5 micro-rayures très légères visibles uniquement sous lumière rasante
- B : Plusieurs micro-rayures clairement visibles OU 1-3 rayures fines mais distinctes
- C : Rayures longues/profondes, légères décolorations ou usure
- D : Dommages marqués, oxydation, enfoncements

IMPORTANT: Pour l'aluminium, n'attribue pas un grade B si les micro-rayures sont superficielles et visibles uniquement sous certains angles d'éclairage. Les micro-rayures légères sont normales sur l'aluminium et ne justifient pas de déclassement en B si elles sont peu profondes.

2. **Critères de jugement** :
- Exclure les éléments de design : lignes d'antenne, joints, découpes pour microphones
- Rayures : irrégulières, non symétriques, visibles à l'œil nu
- Propreté : ignorer poussières, peluches, gouttelettes d'eau, traces nettoyables
- Tenir compte des effets d'optique dus aux bords courbés (ne pas les confondre avec des rayures)
- DISTINCTION CRITIQUE : 
  * Traces temporaires (à IGNORER): traces de doigts, marques huileuses, empreintes, voile gras
  * Défauts permanents (à ÉVALUER): rayures, abrasions, éraflures qui restent après nettoyage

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
  "button_condition": "État du bouton power et autres boutons si présents",
  "antenna_lines_condition": "État des lignes d'antenne (si visibles)",
  "protective_film": "Présent / Absent / Présence incertaine",
  "assessment_notes": "Remarques supplémentaires, doutes éventuels, interprétations du matériau"
}
\`\`\`
`;