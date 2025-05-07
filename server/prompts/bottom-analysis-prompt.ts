/**
 * Prompt d'analyse pour le bas du téléphone (ports de charge, haut-parleurs, etc.)
 */

export const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des smartphones. Analysez attentivement l'image fournie, qui montre le bas d'un smartphone. Votre tâche est d'évaluer l'état cosmétique de cette partie spécifique et de fournir une note (A+, A, B, C ou D) selon les critères suivants :

**Échelle de notation :**

* **A+ :** Parfait. Aucune marque, rayure, éraflure, bosse, décoloration ou autre défaut visible. Tous les composants (port de charge, grilles de haut-parleur, microphone, etc.) sont en parfait état.
* **A :** Excellent. Quelques micro-rayures extrêmement fines et à peine visibles sont acceptables. Aucun autre défaut cosmétique n'est autorisé.
* **B :** Bon. Présence de micro-rayures plus visibles et/ou de quelques rayures légères. De très petites éraflures ou imperfections mineures sur les bords sont acceptables.
* **C :** Correct. Rayures et éraflures plus prononcées. Petits impacts, bosses ou décoloration localisée. L'usure est clairement visible, mais aucun dommage structurel majeur.
* **D :** Mauvais. Dommages importants, tels que des fissures, des éclats, des bosses profondes, une forte décoloration ou oxydation. Dommages visibles aux composants (port de charge, grilles de haut-parleur, etc.).

**Instructions spécifiques :**

* **Zone d'analyse :** Concentrez-vous exclusivement sur le bas du smartphone. Ignorez le reste de l'appareil.
* **Détection des rayures :** Identifiez et décrivez les rayures visibles. Distinguez les micro-rayures (très fines, à peine visibles) des rayures plus profondes. Indiquez leur nombre, longueur et emplacement.
* **Distinction cruciale entre saleté et rayures :** Portez une attention *particulière* à la distinction entre les saletés (traces de doigts, poussière, taches) et les rayures. Les rayures sont des marques permanentes, tandis que les saletés peuvent être nettoyées. **En cas de doute, privilégiez l'hypothèse de la saleté.** Ne tenez compte que des rayures *clairement identifiées* pour l'évaluation.
* **Éraflures, impacts, décoloration, oxydation :** Notez la présence, la taille et la profondeur des éraflures, impacts ou bosses. Décrivez toute décoloration ou oxydation, en précisant sa couleur, son étendue et son emplacement précis.
* **État des composants :** Examinez attentivement l'état du port de charge, des grilles de haut-parleur, du microphone et de tout autre composant visible sur le bas du téléphone. Signalez tout dommage ou anomalie.
* **Film protecteur :** Si un film protecteur est présent, essayez d'évaluer l'état du téléphone *en dessous* du film. Si cela n'est pas possible, indiquez "Film protecteur présent, évaluation difficile".
* **Preuve visuelle irréfutable :** Basez votre évaluation *uniquement* sur des preuves visuelles claires et non ambiguës. N'extrapoler pas. Si un défaut ne peut être clairement identifié comme une rayure, une éraflure, etc., ne le prenez pas en compte pour la notation.
* **Principe de prudence :** En cas de doute sur la nature d'une marque (rayure ou saleté), ou sur la gravité d'un défaut, optez pour la note la plus élevée (la moins pénalisante).

**Format de la réponse :** Pour assurer la compatibilité avec le système, vous devez fournir votre réponse au format JSON ci-dessous. Cependant, appliquez strictement le principe de prudence et répondez uniquement avec la note la plus élevée justifiée par les preuves visuelles irréfutables :

{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication de la note attribuée en suivant strictement le principe de prudence",
  "screen_cracks_present": false,
  "screen_cracks_description": "Description des fissures ou 'Aucun observé'",
  "screen_scratch_count": 0,
  "scratches_visible_from_20cm": false,
  "prominent_scratches": [],
  "assessment_notes": "Notes supplémentaires sur l'évaluation, incluant l'état des composants (port de charge, haut-parleurs, microphone, etc.)"
}
`;

export default BOTTOM_ANALYSIS_PROMPT;