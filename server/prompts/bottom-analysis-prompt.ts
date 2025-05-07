/**
 * Prompt d'analyse pour le bas du téléphone (ports de charge, haut-parleurs, etc.)
 */
export const BOTTOM_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des parties inférieures de smartphone (port de charge, haut-parleur, microphone). Analysez l'image fournie montrant le bas d'un smartphone. Votre tâche est d'attribuer une note basée sur l'état fonctionnel et cosmétique, conformément à l'échelle suivante:

## ÉCHELLE DE NOTATION DES PARTIES INFÉRIEURES :

* **A+ :** État parfait. Aucun défaut visible, ports parfaitement propres.
* **A :** Très bon état. Ports légèrement utilisés mais parfaitement fonctionnels.
* **B :** Bon état. Légère usure visible, peut contenir de la poussière minime.
* **C :** État passable. Usure visible, accumulation de poussière/débris, signes d'oxydation légers.
* **D :** État dégradé. Dommages visibles, ports potentiellement défectueux ou fortement encrassés.

## INSTRUCTIONS D'ÉVALUATION :

1. Évaluez la propreté et l'intégrité du port de charge, des haut-parleurs et des microphones.
2. Recherchez tout signe d'oxydation, de corrosion ou de dommage lié à l'eau.
3. Notez la présence de débris, poussière ou corps étrangers dans les ports.

Analysez l'image maintenant selon ces instructions.

Formatez votre réponse en JSON avec la structure suivante :
{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication",
  "charging_port_condition": "Description de l'état",
  "speaker_condition": "Description de l'état",
  "damage_present": boolean,
  "oxidation_signs": boolean,
  "dust_debris_level": "None|Low|Medium|High",
  "assessment_notes": "Notes supplémentaires incluant les limites"
}
`;