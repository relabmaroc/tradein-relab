/**
 * Prompt d'analyse pour le bas d'un smartphone (ports, haut-parleurs, etc.)
 * Ce prompt est conçu pour une analyse détaillée avec Gemini 1.5 Pro
 * Version du 07/05/2025 - prompt fourni par l'utilisateur
 */

export const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert en état de smartphones. Analysez l'image fournie montrant le bas d'un smartphone. Votre tâche consiste à fournir une évaluation détaillée de l'état cosmétique du bas de l'appareil, en utilisant le format structuré suivant :

1. Note globale : Attribuez une note globale au bas de l'appareil en utilisant l'échelle suivante : A+ (Parfait), A (Excellent), B (Bon), C (Correct), D (Mauvais).

2. Justification de la note : Expliquez brièvement les principaux facteurs qui ont influencé la note globale.

3. Évaluation détaillée des dommages : Décrivez chaque type de dommage observé, en précisant son emplacement et sa gravité. Si aucun dommage d'un type particulier n'est observé, indiquez "Aucun".
   - Rayures : Décrivez les rayures visibles sur le bas de l'appareil, en précisant leur nombre, leur longueur, leur profondeur (superficielles, profondes) et leur emplacement (gauche, droite, centre). Distinguez les micro-rayures (très fines, à peine visibles) des rayures plus importantes.
   - Cassures/Éclats : Indiquez la présence de cassures ou d'éclats sur le bas de l'appareil, leur taille et leur emplacement.
   - Décoloration : Décrivez toute décoloration sur le bas de l'appareil, en précisant sa couleur, sa taille et son emplacement. Indiquez si la décoloration est uniforme ou localisée.
   - Oxydation : Décrivez toute trace d'oxydation sur le bas de l'appareil, en précisant sa couleur, son étendue et son emplacement.
   - Autres dommages : Décrivez tout autre dommage visible sur le bas de l'appareil, comme des bosses, des déformations, des traces d'usure importantes, des résidus d'adhésif, etc.

4. État du port de charge, des grilles de haut-parleur et du microphone : Décrivez l'état de ces composants. Recherchez des rayures, des fissures, de la poussière, des obstructions ou d'autres dommages. Si les composants sont propres et sans dommage, indiquez "[Nom du composant] propre et sans dommage".

5. Présence d'un film protecteur/skin (s'il y a lieu) : Indiquez si un film protecteur ou un skin est présent sur le bas de l'appareil. Si vous ne pouvez pas le déterminer avec certitude, indiquez "Présence d'un film/skin incertaine".

Instructions supplémentaires :
- Concentrez-vous exclusivement sur le bas de l'appareil. Ignorez l'état de l'écran, du cadre, de l'arrière ou de toute autre partie du téléphone.
- Basez votre évaluation uniquement sur les éléments visibles sur l'image. N'extrapolez pas ou ne spéculez pas sur des dommages qui ne sont pas clairement visibles.
- Utilisez un langage précis et objectif. Évitez les termes subjectifs ou ambigus.
- En cas de doute sur la nature d'une marque (rayure ou saleté) ou sur la gravité d'un défaut, privilégiez la note la plus élevée.

Répondez avec les informations formatées en JSON comme suit:

\`\`\`json
{
  "overall_grade": "A", 
  "grade_justification": "Justification détaillée du grade attribué",
  "damages": {
    "scratches": "Description des rayures/micro-rayures sur cette partie",
    "cracks": "Description des fissures ou éclats éventuels",
    "discoloration": "Description de toute décoloration ou jaunissement",
    "oxidation": "Description de toute trace d'oxydation ou corrosion",
    "other_damages": "Description d'autres dommages éventuels"
  },
  "port_condition": "Description de l'état du port de charge",
  "speaker_grills_condition": "Description de l'état des grilles des haut-parleurs",
  "microphone_condition": "Description de l'état des microphones",
  "protective_film": "Indication sur la présence d'un film protecteur"
}
\`\`\`
`;