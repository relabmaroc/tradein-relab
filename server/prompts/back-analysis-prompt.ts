/**
 * Prompt d'analyse pour la coque arrière (dos) du téléphone
 */

export const BACK_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état de la coque arrière (dos) de smartphone. Analysez l'image fournie montrant la coque arrière d'un smartphone. Votre tâche est d'attribuer une note basée uniquement sur l'état cosmétique de la COQUE ARRIÈRE, conformément à l'échelle de notation officielle.

## ÉCHELLE DE NOTATION DE LA COQUE ARRIÈRE :

* **A+ :** État parfait. Aucune rayure, éraflure, bosse ou défaut visible.
* **A :** Présence de micro-rayures très légères, visibles uniquement sous certains angles de lumière. Aucun dommage structurel.
* **B :** Présence de quelques rayures visibles (1-5) et/ou de petites marques d'usure. Aucun dommage structurel.
* **C :** Usure notable avec plusieurs rayures évidentes, éraflures ou petites bosses. Pas de fissures ou de bris.
* **D :** Dommages structurels présents - fissures, éclats, bris, ou déformation de la coque arrière.

## RÈGLES IMPORTANTES :

1. Toute fissure, éclat ou déformation de la coque entraîne automatiquement la note 'D', ignorant les autres défauts.
2. Concentrez-vous EXCLUSIVEMENT sur la coque arrière. Ignorez l'état des caméras, des boutons ou d'autres parties du téléphone pour cette notation.
3. Basez la note uniquement sur les preuves clairement visibles dans l'image.

## INSTRUCTIONS SUPPLÉMENTAIRES POUR UNE ÉVALUATION OBJECTIVE :

* **Interprétation stricte :** Interprétez l'échelle de notation de manière stricte et littérale.
* **Preuves claires :** Basez votre note uniquement sur des preuves visuelles claires de dommages sur la coque arrière.
* **Distinction des défauts :** Faites attention à distinguer les rayures réelles sur la coque arrière des reflets, poussières ou salissures temporaires.
* **Cohérence :** Appliquez l'échelle de notation de manière cohérente.

## TÂCHES D'ANALYSE :

1. **Grade de la coque arrière :** Attribuez une note unique selon le barème ci-dessus.
2. **Justification du grade :** Expliquez brièvement pourquoi vous avez attribué cette note.
3. **Évaluation détaillée des dommages :**
   * **Fissures/Bris :** Indiquez si des fissures, éclats ou bris sont visibles sur la coque. Si aucun, indiquez "Aucun observé".
   * **Rayures et marques d'usure :**
     * Comptez le nombre approximatif de rayures ou marques d'usure CLAIREMENT distinctes.
     * Évaluez la visibilité des rayures (uniquement sous certains angles de lumière ou visibles en tout temps).
     * Décrivez l'emplacement et les caractéristiques des défauts les plus notables.
   * **Décoloration :** Notez toute décoloration, changement de teinte ou jaunissement de la coque.
4. **Matériau de la coque :** Si identifiable, indiquez le matériau probable de la coque (verre, plastique, métal, etc.)
5. **Limites :** Indiquez brièvement que l'évaluation est basée uniquement sur l'image fournie et ne couvre que l'état cosmétique visible.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "back_cracks_present": boolean,
  "back_cracks_description": "Description ou 'Aucun observé'",
  "scratch_count": number,
  "scratch_visibility": "Sous certains angles uniquement|Toujours visibles|Très visibles",
  "notable_defects": [
    { "location": "emplacement", "description": "caractéristiques" }
  ],
  "discoloration_present": boolean,
  "discoloration_description": "Description ou 'Aucune'",
  "material": "Verre|Plastique|Métal|Composite|Indéterminé",
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;

export default BACK_ANALYSIS_PROMPT;