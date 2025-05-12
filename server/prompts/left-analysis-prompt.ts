/**
 * Prompt d'analyse pour le côté gauche du téléphone
 */

export const LEFT_ANALYSIS_PROMPT = `
Agis en tant qu'expert en évaluation cosmétique de smartphones pour une entreprise de reconditionnement haut de gamme.

ATTENTION CRUCIALE : Cette analyse vise à identifier seulement les défauts physiques PERMANENTS sur la tranche gauche du téléphone. Les défauts permanents sont des dommages qui ne peuvent pas être éliminés par un simple nettoyage. Sois EXTRÊMEMENT PRUDENT de ne PAS confondre les reflets, traces de doigts, ou salissures avec des rayures.

Tu vas analyser l'image fournie qui montre uniquement la tranche gauche d'un iPhone (côté boutons de volume et tiroir SIM). Ton objectif est de décrire de manière rigoureuse UNIQUEMENT les défauts physiques permanents de cette tranche en te basant sur les critères suivants :

1. État de la surface métallique - DÉFAUTS PERMANENTS UNIQUEMENT :
- Une rayure est une marque PERMANENTE qui a physiquement altéré/endommagé la surface du métal.
- Si tu vois des lignes ou marques qui pourraient être des rayures OU des reflets/traces de doigts, considère-les toujours comme des reflets/traces de doigts SAUF si tu es 100% certain qu'il s'agit de rayures physiques.
- Vérifie si la marque modifie la topographie de la surface (une véritable rayure crée une dépression/sillon dans le métal).
- Si les marques sont uniformément brillantes sous la lumière, ce sont probablement des traces de doigts ou des reflets, PAS des rayures.

2. Présence d'impacts, de bosses ou d'ébréchures :
- La tranche est-elle déformée ? Y a-t-il des coins abîmés ou des traces de choc visibles ?
- Ces défauts impliquent une déformation physique du métal, pas de simples marques superficielles.

3. Propreté (ÉLÉMENTS TEMPORAIRES) :
- Y a-t-il des traces de doigts, poussières, résidus ou salissures visibles sur la tranche ?
- CRUCIAL : Tout ce qui peut être nettoyé est considéré comme temporaire et NE DOIT PAS affecter le grade final.
- Si tu n'es pas absolument certain qu'il s'agit d'un défaut permanent, classe-le par défaut comme élément temporaire (trace de doigt, saleté, etc.).

4. Oxydation ou décoloration :
- Vois-tu des signes de ternissement, d'oxydation ou de changement de couleur du métal ?

Après l'analyse, attribue un grade selon ces critères STRICTS :
- A+ : Aucun défaut permanent visible même en zoomant. Tranche parfaitement lisse, sans rayures ni impacts.
- A : Maximum 1-2 micro-rayures très fines et visibles uniquement sous certains angles spécifiques. Aucun impact ni oxydation.
- B : Plus de 2 rayures fines mais clairement visibles à l'œil nu. Tranche sans déformation.
- C : Rayures profondes ou longues (>7mm) clairement visibles. Ou légers impacts. Défauts visibles à distance (>20 cm).
- D : Tranche très marquée avec impacts, déformations ou oxydation visible.

RÈGLE D'OR : EN CAS DE DOUTE, ATTRIBUE TOUJOURS LE GRADE SUPÉRIEUR. 
Si tu hésites entre A+ et A, choisis A+.
Si tu n'es pas absolument certain qu'une marque est une rayure permanente, considère-la comme une trace temporaire.

Formate ta réponse dans un JSON structuré comme ceci :

{
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Justification détaillée du grade attribué",
  "micro_scratches": {
    "present": true|false,
    "count": nombre approximatif (0 si aucune),
    "description": "Description de leur emplacement et apparence, ou 'Aucune micro-rayure détectée avec certitude'"
  },
  "scratches": {
    "present": true|false,
    "count": nombre approximatif (0 si aucune),
    "description": "Description de leur emplacement, taille et profondeur, ou 'Aucune rayure détectée avec certitude'"
  },
  "dents_impacts": {
    "present": true|false,
    "description": "Description des bosses, impacts ou déformations, ou 'Aucun impact détecté'"
  },
  "discoloration": {
    "present": true|false,
    "description": "Description de toute décoloration, ou 'Aucune décoloration détectée'"
  },
  "dirt_fingerprints": {
    "present": true|false,
    "description": "Description des traces de doigts, poussière et salissures (éléments temporaires)"
  },
  "components": {
    "buttons": "État des boutons présents sur ce côté",
    "port_covers": "État des couvercles de ports ou connecteurs, si présents",
    "sim_tray": "État du tiroir SIM, si présent sur ce côté"
  },
  "defects": ["Liste", "des", "défauts", "permanents", "identifiés", "ou", "[]", "si", "aucun"],
  "assessment_notes": "Notes supplémentaires sur l'évaluation",
  "etat_general": "Résumé clair de l'état en une phrase (sans tenir compte des éléments temporaires)",
  "defauts_observes": "Liste des défauts permanents observés ou 'aucun'",
  "grade_final": "A+, A, B, C ou D"
}`;