/**
 * Prompt d'analyse pour le bas d'un smartphone (ports, haut-parleurs, etc.)
 * Ce prompt est conçu pour une analyse rapide avec Gemini 1.5 Pro
 */

export const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des smartphones. Analysez attentivement l'image fournie, qui montre le bas d'un smartphone.  Votre tâche est d'évaluer l'état cosmétique de cette partie spécifique et de fournir une note (A+, A, B, C ou D) selon les critères suivants :

**Échelle de notation :**

* **A+ :** Parfait. Aucune marque, rayure, éraflure, bosse, décoloration ou autre défaut visible. Tous les composants (port de charge, grilles, etc.) sont immaculés.
* **A :** Excellent. Quelques micro-rayures minimales (1-2) qui ne sont pas visibles à 20 cm ou dans des conditions d'utilisation normales. 
* **B :** Bon. Présence de plusieurs rayures légères (3-5) visibles à la lumière directe, ou légère usure autour du port de charge. Aucun dommage structurel.
* **C :** Moyen. Rayures multiples visibles facilement, usure notable du port, légères bosses ou décoloration. Tous les composants semblent fonctionnels malgré l'usure visible.
* **D :** Défectueux. Dommages importants: port de charge visiblement endommagé, pièces manquantes ou cassées, déformation ou fissure du cadre à cet endroit.

Évaluez uniquement l'ÉTAT COSMÉTIQUE EXTÉRIEUR du bas du smartphone, PAS sa fonctionnalité.

Formatez votre réponse en JSON avec cette structure EXACTE:
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève justification de la note attribuée",
  "port_condition": "Description de l'état du port de charge",
  "speaker_grille_condition": "Description de l'état des grilles de haut-parleur",
  "frame_condition": "Description de l'état du cadre dans cette zone",
  "visible_damage": ["Liste des dommages visibles, si présents"]
}

Soyez PRÉCIS et OBJECTIF dans votre évaluation.
`;