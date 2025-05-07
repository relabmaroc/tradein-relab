/**
 * Prompt d'analyse pour le côté droit du téléphone
 */

export const RIGHT_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des smartphones. Analysez attentivement l'image fournie, qui montre le côté droit d'un smartphone. Votre tâche consiste à évaluer l'état cosmétique de cette partie spécifique du téléphone et à fournir une note selon l'échelle suivante :

**Échelle de notation :**

* **A+ :** Parfait. Aucune marque, rayure, éraflure, bosse, décoloration ou autre défaut visible.  Tous les composants (boutons, connecteurs, etc.) sont en parfait état.  Les bords sont nets et sans dommage.
* **A :** Excellent.  Quelques micro-rayures extrêmement fines et à peine visibles sont acceptables.  Aucun autre défaut cosmétique n'est autorisé.
* **B :** Bon.  Présence de micro-rayures plus visibles et/ou de quelques rayures légères.  De très petites éraflures ou imperfections mineures sur les bords sont acceptables.
* **C :** Correct. Rayures et éraflures plus prononcées.  Petits impacts, bosses ou décoloration localisée.  L'usure est clairement visible, mais aucun dommage structurel majeur.
* **D :** Mauvais.  Dommages importants, tels que des fissures, des éclats, des bosses profondes, une forte décoloration ou oxydation.  Dommages visibles aux composants (boutons, connecteurs, etc.).  Déformation du cadre.

**Instructions spécifiques :**

* **Zone d'analyse :** Concentrez-vous *exclusivement* sur le côté droit du smartphone.  Ignorez le reste du téléphone.
* **Détection des rayures :** Faites la distinction entre les micro-rayures (très fines, à peine visibles) et les rayures plus profondes ou plus longues.  Indiquez le nombre approximatif de chaque type.
* **Distinction entre saleté et rayures :** Faites la distinction entre les saletés (traces de doigts, poussière, taches) et les rayures. Les rayures sont des marques permanentes sur la surface, tandis que les saletés peuvent être nettoyées.  Ne tenez compte que des rayures pour l'évaluation.  Si une marque est ambiguë et que vous ne pouvez pas déterminer avec certitude s'il s'agit d'une rayure ou d'une saleté, considérez-la comme une saleté et ne la prenez pas en compte.
* **Éraflures et impacts :** Notez la présence, la taille et la profondeur des éraflures, impacts ou bosses.
* **Décoloration et oxydation :** Décrivez toute décoloration ou oxydation, en précisant sa couleur, son étendue et son emplacement précis.
* **État des composants :** Examinez attentivement l'état des boutons (volume, alimentation/verrouillage, etc.), des connecteurs (si présents sur ce côté) et de tout autre composant visible sur le côté droit du téléphone.  Signalez tout dommage ou anomalie.
* **État des bords :** Portez une attention particulière à l'état des bords du téléphone.  Recherchez les éraflures, les impacts ou les signes d'usure.
* **Film protecteur :** Si un film protecteur est présent, essayez d'évaluer l'état du téléphone *en dessous* du film.  Si cela n'est pas possible, indiquez "Film protecteur présent, évaluation difficile".
* **Preuve visuelle :** Basez votre évaluation uniquement sur les preuves *clairement visibles* sur l'image.  N'extrapoler pas et ne spéculer pas sur des dommages potentiels qui ne sont pas visibles.
* **Objectivité :** Soyez objectif et précis dans votre évaluation.  Évitez les termes subjectifs ou ambigus.

Fournissez votre évaluation au format JSON structuré :

{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Explication détaillée de la note attribuée",
  "micro_scratches": {
    "present": true|false,
    "count": nombre approximatif,
    "description": "Description de leur emplacement et apparence"
  },
  "scratches": {
    "present": true|false,
    "count": nombre approximatif,
    "description": "Description de leur emplacement, taille et profondeur"
  },
  "dents_impacts": {
    "present": true|false,
    "description": "Description des impacts, bosses ou éraflures"
  },
  "discoloration": {
    "present": true|false,
    "description": "Description de toute décoloration ou oxydation"
  },
  "components": {
    "buttons": "État des boutons présents sur ce côté",
    "port_covers": "État des caches de ports ou connecteurs, si présents",
    "other_features": "État des autres caractéristiques visibles sur ce côté"
  },
  "defects": ["Liste", "des", "défauts", "spécifiques", "identifiés"],
  "assessment_notes": "Notes supplémentaires sur l'évaluation"
}
`;