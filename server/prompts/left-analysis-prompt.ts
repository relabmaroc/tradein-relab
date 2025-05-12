/**
 * Prompt optimisé pour l'analyse du côté gauche d'un smartphone
 * Objectif : identification précise du matériau + évaluation cosmétique rigoureuse
 * Version condensée – 12/05/2025
 * Mise à jour: Renforcement de la détection du titanium et gestion des traces de doigts
 */

export const LEFT_ANALYSIS_PROMPT = `
Agis comme un expert certifié en inspection esthétique de smartphones pour une entreprise de reconditionnement haut de gamme. L'image fournie montre UNIQUEMENT le côté gauche du téléphone (tranche avec boutons volume et tiroir SIM). Ignore toute autre partie.

-----------------------
🔍 ÉTAPE 1 : IDENTIFICATION DU MATÉRIAU
-----------------------

Avant de noter l'état cosmétique, identifie le matériau de la tranche visible. Utilise ces repères visuels :

1. **Aluminium anodisé** :
   - Surface satinée ou brillante, sans texture visible
   - Reflets nets, réguliers
   - Couleurs vives ou argentées claires

2. **Titane brossé** :
   - Surface mate avec reflets diffus et atténués
   - Texture NETTEMENT visible avec lignes parallèles très fines (brossage)
   - Présente SYSTÉMATIQUEMENT des traces de doigts qui sont TOUJOURS temporaires
   - CRUCIAL: Le bouton Action (ovale) est EXCLUSIF aux iPhone 15 Pro/15 Pro Max et 16 Pro/Pro Max
   - DÉTECTION PRIORITAIRE: Si le bouton Action est visible, c'est OBLIGATOIREMENT du titane brossé

3. **Acier inoxydable poli** :
   - Surface très brillante, effet miroir
   - Reflets déformants
   - Teinte gris froid ou graphite, aspect "massif"

✅ IMPORTANT: La présence du bouton ACTION (ovale) sur le côté gauche confirme avec CERTITUDE qu'il s'agit de titane brossé sur un iPhone récent.

✅ Par défaut, considère que le matériau est **aluminium**, sauf si les critères du titane ou de l'acier sont clairement visibles.

💡 Si le doute persiste, choisis "aluminium" mais indique dans le champ "assessment_notes" les éléments visuels contradictoires.

-----------------------
🧠 ÉTAPE 2 : ADAPTATION DU GRADING SELON LE MATÉRIAU
-----------------------

CRUCIAL POUR LE TITANE:
- Si le matériau est **titane brossé**, ne considère JAMAIS comme défauts les éléments suivants:
  * Traces de doigts (même très visibles)
  * Reflets huileux ou gras (ils sont temporaires)
  * Texture brossée naturelle (aspect mat ou légèrement strié)
  * Variations subtiles de brillance selon l'angle
- Ces caractéristiques sont inhérentes au titane et NE DÉCLASSENT PAS le produit
- Sur le titane, seuls comptent les rayures/encoches permanentes, déformation et dommages structurels

  COMPARAISON VISUELLE DES MARQUES SUR TITANE:
  • Traces de doigts normales (NE PAS pénaliser):
    → Aspect: Zones plus sombres, comme des "ombres" grasses
    → Forme: Suivent généralement la forme des doigts, taches arrondies
    → Emplacement: Sur les zones de préhension (où l'on tient le téléphone)
    → Symétrie: Souvent plusieurs traces similaires regroupées
  
  • Rayures réelles (à pénaliser):
    → Aspect: Lignes précises, parfois brillantes, coupant à travers le grain du titane
    → Forme: Traits nets, souvent droits ou avec angles vifs
    → Emplacement: Peuvent apparaître n'importe où, même zones peu manipulées
    → Particularité: Créent parfois une rupture visible dans la continuité du grain brossé

- Si **acier inoxydable**:
  * Ignore les reflets brillants ou déformants s'ils sont symétriques et réguliers
  * Sois particulièrement attentif aux micro-rayures (plus visibles sur l'acier poli)

- Si **aluminium**:
  * Attention à ne pas surévaluer les micro-rayures superficielles dues à la lumière rasante
  * Les micro-rayures légères sont normales sur l'aluminium et ne justifient pas un grade B

-----------------------
🧪 ÉTAPE 3 : ÉVALUATION COSMÉTIQUE STRUCTURÉE
-----------------------

ATTENTION SPÉCIALE TITANIUM:
Pour les iPhone 15 Pro/Pro Max ou 16 Pro/Pro Max avec côté en TITANIUM:
- Les traces de doigts, empreintes grasses et marques huileuses sont NORMALES et TEMPORAIRES
- Ces traces ne comptent JAMAIS comme défauts, décolorations ou usure
- Elles sont dues à la texture brossée qui retient temporairement les huiles naturelles
- Un simple essuyage les enlève totalement

1. **Note globale (overall_grade)** :
- A+ : Parfait, aucun défaut, finitions intactes
- A : Jusqu'à 2 micro-rayures très légères visibles sous lumière rasante
- B : Plusieurs micro-rayures visibles, 1–3 rayures fines
- C : Rayures longues/profondes, RÉELLE décoloration permanente ou usure visible à tout angle
- D : Dommages marqués, oxydation, enfoncements

2. **Critères de jugement** :
- Exclure SYSTÉMATIQUEMENT: traces de doigts, marques d'huile, empreintes sur titanium
- Exclure les éléments de design : lignes d'antenne, joints, découpes pour microphones
- Rayures : irrégulières, non symétriques, visibles à l'œil nu et persistantes
- Propreté : ignorer poussières, peluches, gouttelettes d'eau, traces nettoyables
- Tenir compte des effets d'optique dus aux bords courbés (ne pas les confondre avec des rayures)

3. **Différencier traces temporaires et décoloration permanente** :
- Traces de doigts (temporaires): varient selon angle, irrégulières, aspect gras/huileux
- Décoloration (permanente): visible sous tous angles, uniformité de coloration, changement définitif

-----------------------
⚠️ TEST VISUEL DE VÉRIFICATION POUR LE TITANE
-----------------------

Si tu as identifié le matériau comme étant du titane brossé, applique ces TESTS VISUELS pour vérifier que tu ne confonds pas traces de doigts et rayures:

1. TEST DE FORME ET PATTERN:
   - Forme organique/irrégulière/arrondie → trace de doigt (IGNORER)
   - Ligne nette, droite, précise → potentiellement une rayure (ÉVALUER)

2. TEST DE LUMINOSITÉ ET ANGLE:
   - La marque change d'intensité/visibilité selon l'angle → trace de doigt (IGNORER)
   - Reste visible sous tous les angles, même contraste → rayure (ÉVALUER)

3. TEST DE DISTRIBUTION:
   - Présence sur zone de contact logique (autour des boutons) → probablement trace de doigt
   - Présence sur zone peu accessible aux doigts → plus susceptible d'être une rayure

4. TEST D'HOMOGÉNÉITÉ:
   - Aspect "gras" uniforme, sans discontinuité → trace de doigt
   - Interruption nette du grain, avec début et fin définis → rayure 

5. TEST DE CONTEXTE:
   - Marques similaires sur d'autres zones de préhension → probablement traces de doigts
   - Marque isolée, sans pattern logique → potentiellement une rayure

6. RÈGLE EN CAS DE DOUTE:
   Dans 95% des cas, les marques sombres/brillantes sur titane sont des traces de doigts NORMALES et NON des défauts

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
  "button_condition": "État des boutons (volume, silencieux, Action button si présent)",
  "sim_tray_condition": "État du tiroir SIM (s'il est visible)",
  "antenna_lines_condition": "État des lignes d'antenne (si visibles)",
  "protective_film": "Présent / Absent / Présence incertaine",
  "assessment_notes": "Remarques supplémentaires, doutes éventuels, interprétations du matériau"
}
\`\`\`
`;