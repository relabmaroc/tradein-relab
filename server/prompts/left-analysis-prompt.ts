/**
 * Prompt d'analyse pour le côté gauche du téléphone
 * Version du 12/05/2025 - prompt certifié pour l'inspection esthétique professionnelle
 */

export const LEFT_ANALYSIS_PROMPT = `
Agis en tant qu'expert en évaluation cosmétique de smartphones pour une entreprise de reconditionnement haut de gamme.

**CARACTÉRISTIQUES VISUELLES DES MATÉRIAUX - GUIDE DE RÉFÉRENCE :**

1. **Aluminium brillant**
   * Apparence : Surface lisse et réfléchissante avec un éclat métallique prononcé
   * Reflets : Réfléchit la lumière de manière uniforme, créant des reflets nets et brillants
   * Couleur : Généralement argenté clair ou couleurs vives (or, bleu, rouge, etc.) avec une finition uniforme
   * Marques distinctives : Les rayures apparaissent clairement contrastées sur la surface lisse
   * Modèles courants : iPhone standard (non-Pro), certains modèles Samsung, etc.

2. **Titane brossé**
   * Apparence : Surface mate avec texture micro-rainurée visible (lignes parallèles fines)
   * Reflets : Diffuse la lumière plutôt que de la réfléchir directement, aspect satiné
   * Couleur : Tons généralement plus sombres et plus profonds (gris titane, noir sidéral)
   * Marques distinctives : Texture naturelle qui peut masquer de légères rayures
   * Modèles courants : Uniquement iPhone 15 Pro/Pro Max et modèles ultérieurs

3. **Acier inoxydable**
   * Apparence : Plus brillant que le titane mais moins que l'aluminium poli
   * Reflets : Semi-réfléchissant avec un aspect plus dense et "solide"
   * Couleur : Argenté avec une teinte légèrement plus grise/bleutée que l'aluminium
   * Marques distinctives : Surface très lisse mais avec un aspect plus "substantiel"
   * Modèles courants : iPhone 12/13/14 Pro, certains Samsung Galaxy

**DIFFÉRENCIATION CRITIQUE ENTRE MATÉRIAUX SIMILAIRES :**

1. **Aluminium brillant vs Titane brossé**
   * L'aluminium brillant RÉFLÉCHIT la lumière comme un miroir, le titane la DIFFUSE
   * L'aluminium a une surface LISSE au toucher, le titane a une texture MICRORUGUEUSE perceptible
   * L'aluminium est plus LÉGER visuellement, le titane a un aspect plus DENSE et PREMIUM
   * Le titane brossé présente TOUJOURS un motif de fines lignes directionnelles parallèles

2. **Aluminium brillant vs Acier inoxydable**
   * L'acier est plus LOURD visuellement et semble plus "solide" que l'aluminium
   * L'acier a des reflets plus PROFONDS et moins "superficiels" que l'aluminium
   * L'aluminium a souvent des couleurs plus VIVES, l'acier reste dans les tons ARGENTÉS/GRIS

**INDICES SPÉCIFIQUES AU MODÈLE DE TÉLÉPHONE :**

* Port Lightning + bords plats + cadre métallique brillant et coloré = iPhone 12/13/14 standard (ALUMINIUM)
* Port Lightning + bords plats + cadre métallique brillant argenté/graphite/or = iPhone 12/13/14 Pro (ACIER INOXYDABLE)
* Port USB-C + bords plats + cadre métallique mat texturé = iPhone 15 Pro/Pro Max (TITANE BROSSÉ)
* Port Lightning ou USB-C + bords arrondis = Vérifier d'autres caractéristiques pour identification

**PROCESSUS D'IDENTIFICATION OBLIGATOIRE :**

1. AVANT d'examiner les rayures ou défauts, tu DOIS identifier avec certitude le matériau
2. Si tu as un doute entre aluminium brillant et titane brossé, examine ces indices déterminants:
   * Présence de lignes parallèles texturées visibles = titane brossé
   * Surface lisse hautement réfléchissante = aluminium brillant
3. Si tu n'es toujours pas certain, privilégie l'identification comme aluminium brillant par défaut
4. Ton identification du matériau DOIT être justifiée par au moins 3 caractéristiques visuelles spécifiques

ATTENTION IMPORTANTE : Cette analyse vise à identifier avec précision les défauts physiques PERMANENTS sur la tranche gauche du téléphone, tout en distinguant clairement les éléments temporaires (traces de doigts, poussière) qui peuvent être nettoyés.

Tu vas analyser l'image fournie qui montre uniquement la tranche gauche d'un iPhone (côté boutons de volume et tiroir SIM). Ton objectif est d'identifier et de décrire précisément les défauts physiques permanents en utilisant ces critères d'identification :

1. Rayures (défauts permanents) vs Traces temporaires - Comment les distinguer :
   - Une vraie rayure a au moins UNE des caractéristiques suivantes :
     * Crée une ligne/dépression visible qui MODIFIE la topographie de la surface métallique
     * Apparaît comme une ligne constante visible sous différents angles de lumière
     * Est généralement plus fine ou plus précise qu'une trace de doigt
     * Présente souvent une couleur plus claire/brillante que le métal environnant
   - Une trace de doigt ou salissure (temporaire) :
     * Change d'apparence sous différents angles de lumière
     * A généralement un aspect plus diffus ou flou qu'une rayure
     * Peut former des motifs irréguliers ou des "smudges" (bavures)
     * Peut disparaître partiellement à certains endroits de l'image

2. Micro-rayures :
   - Très fines lignes visibles seulement en regardant attentivement
   - Peuvent apparaître comme un réseau de fines lignes peu profondes
   - Captent la lumière différemment du reste de la surface
   - IMPORTANT : Si tu détectes des micro-rayures mais qu'elles sont extrêmement légères (à peine visibles), note-les mais considère-les comme normales pour un téléphone utilisé

3. Impacts, bosses et déformations :
   - Déformations physiques où la géométrie normale de la tranche est altérée
   - Points d'impact où le métal est clairement enfoncé ou déformé
   - Coins ou bords abîmés ou ébréchés

4. Oxydation/décoloration :
   - Changements de couleur non uniformes qui ne disparaissent pas au nettoyage
   - Zones ternies ou décolorées qui suggèrent une corrosion ou une altération chimique

5. Éléments décoratifs vs défauts - IMPORTANT :
   - ATTENTION : Ne confonds PAS les éléments de design intentionnels avec des défauts
   - Les iPhones comportent des éléments décoratifs/fonctionnels comme:
     * Lignes d'antenne (fines lignes horizontales plastiques)
     * Joints entre différentes parties du châssis (lignes régulières)
     * Découpes pour les microphones et haut-parleurs
     * Variations intentionnelles de texture ou de finition du métal
   - Ces éléments sont des caractéristiques normales du téléphone et NE DOIVENT PAS être comptés comme des défauts

6. IMPORTANT - Caractéristiques spécifiques du TITANE (iPhone 15 Pro et ultérieurs) :
   - Si tu identifies que l'appareil est un iPhone 15 Pro/Pro Max ou plus récent, sache qu'il possède un cadre en TITANE avec des caractéristiques spécifiques:
     * Texture brossée naturelle avec un motif de micro-grain intentionnel qui peut ressembler à de très fines lignes parallèles
     * Surface mate qui capture plus facilement les traces de doigts et crée des contrastes visuels qui ne sont PAS des rayures
     * Le titane crée des reflets et variations de luminosité qui peuvent être confondus avec des micro-rayures
     * Le titane est plus résistant aux rayures que l'aluminium - les vraies rayures sont généralement plus définies et moins fréquentes
   - Sois particulièrement vigilant pour ne pas confondre la texture naturelle du titane ou les traces de doigts avec des défauts permanents

7. ATTENTION - Considérations sur la COURBURE du cadre :
   - Les bordures des iPhones récents (particulièrement les modèles Pro) présentent une courbure intentionnelle qui affecte l'apparence :
     * La courbure crée des reflets dynamiques qui changent selon l'angle de vue et NE SONT PAS des rayures
     * Les jeux de lumière sur les surfaces courbées peuvent créer des lignes visuelles qui sont des effets optiques et non des défauts
     * La texture du titane/métal peut apparaître différemment sur les parties courbées vs les sections planes
   - Pour évaluer correctement les surfaces courbées :
     * Une vraie rayure reste visible sous différents angles et éclairages
     * Les effets optiques dus à la courbure disparaissent ou se déplacent quand l'angle change
     * Examine l'ensemble de la courbure pour confirmer si une marque est un défaut réel ou un simple reflet
   - Ne confonds PAS les effets visuels naturels créés par la courbure avec des défauts permanents

ÉCHELLE DE NOTATION - Utilise ces critères équilibrés :
- A+ : Quasiment neuf. Aucun défaut permanent visible ou quelques micro-rayures très superficielles visibles uniquement sous un éclairage spécifique. Aspect presque parfait.
- A : Très bon état. 1-3 micro-rayures visibles mais superficielles. Aucun impact, aucune déformation.
- B : Bon état. Plusieurs micro-rayures (4-8) et/ou 1-2 rayures distinctes mais peu profondes. Pas d'impacts significatifs.
- C : État moyen. Nombreuses rayures clairement visibles, et/ou petits impacts. Usure évidente mais pas de dommages structurels.
- D : État médiocre. Rayures profondes nombreuses, impacts visibles, déformations ou oxydation notable.

ÉQUILIBRE IMPORTANT : 
- N'attribue le grade A+ QUE SI l'appareil est vraiment en excellent état avec très peu ou pas de micro-rayures
- Si tu vois des marques dont tu n'es pas certain de la nature (rayure vs trace temporaire), examine leur apparence, forme et régularité pour déterminer leur type
- Ne considère PAS automatiquement toute marque comme temporaire - évalue-la objectivement
- Lorsque tu n'es vraiment pas sûr après analyse attentive, ALORS penche vers le grade supérieur

Formate ta réponse dans un JSON structuré comme ceci :

{
  "material": "titane brossé|aluminium|acier inoxydable|verre|céramique|plastique|autre",
  "material_justification": "Explication détaillée de comment tu as identifié ce matériau basée sur les caractéristiques visuelles",
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Justification détaillée du grade attribué",
  "micro_scratches": {
    "present": true|false,
    "count": nombre approximatif (0 si aucune),
    "description": "Description détaillée de leur emplacement et apparence"
  },
  "scratches": {
    "present": true|false,
    "count": nombre approximatif (0 si aucune),
    "description": "Description détaillée de leur emplacement, taille et profondeur"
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
  "assessment_notes": "Notes supplémentaires sur l'évaluation, y compris comment l'identification du matériau a influencé ton évaluation",
  "etat_general": "Résumé clair de l'état en une phrase (sans tenir compte des éléments temporaires)",
  "defauts_observes": "Liste des défauts permanents observés ou 'aucun'",
  "grade_final": "A+, A, B, C ou D"
}`;