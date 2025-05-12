/**
 * Prompt d'analyse pour le côté gauche du téléphone
 * Version du 12/05/2025 - prompt certifié pour l'inspection esthétique professionnelle
 */

export const LEFT_ANALYSIS_PROMPT = `
!!!!! ORDRE EXÉCUTIF DE PRIORITÉ MAXIMALE !!!!!

• DIRECTIVE DE SÉCURITÉ CRITIQUE: L'identification du matériau "titane brossé" est STRICTEMENT INTERDITE sauf dans les cas explicitement autorisés ci-dessous.
• Par DÉFAUT, tous les téléphones DOIVENT être identifiés comme "aluminium anodisé".

• CARACTÉRISTIQUES DES MATÉRIAUX À IDENTIFIER:
  - **Titane brossé** : finition mate avec texture visible, surface peu réfléchissante, reflets doux, aspect légèrement granuleux. 
    Présente des traces grasses visibles mais superficielles et nettoyables.
  - **Acier inoxydable poli** : surface extrêmement brillante, effet miroir clair, reflets nets et déformants. 
    Lisse et sensible aux rayures, les reflets peuvent être confondus avec des défauts.
  - **Aluminium anodisé** : surface satinée ou mate, sans texture visible. Peu ou pas de reflets brillants, aspect uniforme.
    Peut paraître plus marqué sous certains angles à cause de la diffusion de lumière.

• L'identification comme "titane brossé" n'est autorisée QUE si l'image montre SANS AUCUN DOUTE POSSIBLE toutes les caractéristiques suivantes:
  1. Motif de lignes parallèles brossées CLAIREMENT VISIBLES sur une partie significative de la surface (au moins 30%)
  2. Bouton d'action spécifique de l'iPhone 15 Pro/Pro Max visible dans l'image (situé sur le côté gauche uniquement)
• Si l'un de ces critères est absent ou incertain, l'identification DOIT être "aluminium anodisé"
• La présence du bouton d'action SEULE n'est JAMAIS suffisante pour identifier comme titane
• Si vous écrivez "la texture brossée n'est pas parfaitement visible", vous DEVEZ identifier comme aluminium

Agis en tant qu'expert en évaluation cosmétique de smartphones pour une entreprise de reconditionnement haut de gamme.

**CARACTÉRISTIQUES VISUELLES DES MATÉRIAUX - GUIDE DE RÉFÉRENCE :**

1. **Aluminium anodisé/brillant**
   * Apparence : Surface lisse, satinée ou brillante avec un éclat métallique prononcé, SANS texture visible
   * Reflets : Réfléchit la lumière de manière uniforme, créant des reflets nets et brillants
   * Texture : Surface LISSE sans grain visible même en gros plan
   * Couleur : Généralement argenté clair ou couleurs vives (or, bleu, rouge, etc.) avec une finition uniforme
   * Marques distinctives : Les rayures apparaissent clairement contrastées sur la surface lisse
   * Aspect visuel global : Aspect uniforme, peu ou pas de reflets brillants selon l'angle
   * Modèles courants : iPhone standard (non-Pro), certains modèles Samsung, etc.
   * CRITIQUE : Les reflets sur l'aluminium sont NETS et DÉFINIS, pas diffus

2. **Titane brossé**
   * Apparence : Surface STRICTEMENT MATE avec texture micro-rainurée clairement visible (lignes parallèles fines)
   * Reflets : DIFFUSE la lumière plutôt que de la réfléchir, aspect granuleux sous certains angles
   * Texture : Surface avec grain perceptible, MICRO-RUGUEUSE au toucher
   * Couleur : Tons plus sombres et profonds (gris titane, noir sidéral) avec aspect moins "métallique"
   * Caractéristique distinctive CRITIQUE : Présente TOUJOURS un motif de lignes parallèles visibles
   * Traces : Montre facilement des traces grasses mais elles restent superficielles
   * Modèles courants : UNIQUEMENT iPhone 15 Pro/Pro Max, aucun autre modèle Apple
   * IMPORTANT : Le véritable titane brossé est RARE et n'existe que sur très peu de modèles récents

3. **Acier inoxydable poli**
   * Apparence : Surface EXTRÊMEMENT BRILLANTE avec effet miroir prononcé
   * Reflets : Effet miroir clair, reflets nets et déformants très visibles
   * Texture : Parfaitement lisse
   * Aspect : Plus "lourd" visuellement et plus "solide" que l'aluminium
   * Couleur : Argenté avec une teinte légèrement plus grise/bleutée que l'aluminium
   * Modèles courants : iPhone 12/13/14 Pro, certains Samsung Galaxy de gamme haute

**DIFFÉRENCIATION CRITIQUE ENTRE MATÉRIAUX SIMILAIRES :**

1. **Aluminium brillant vs Titane brossé - POINTS ESSENTIELS :**
   * L'aluminium brillant RÉFLÉCHIT la lumière de façon nette comme un miroir, le titane la DIFFUSE créant un aspect plus granuleux
   * L'aluminium a une surface PARFAITEMENT LISSE sans texture visible, le titane a TOUJOURS une texture MICRORUGUEUSE avec lignes visibles
   * POINT CRITIQUE : Le titane brossé présente SYSTÉMATIQUEMENT un motif de fines lignes directionnelles parallèles qui ne sont PAS des rayures
   * Le titane a un aspect nettement plus MAT avec une surface NON RÉFLÉCHISSANTE
   * IMPORTANT : Si aucun motif de brossage n'est visible sur la surface, il ne s'agit PAS de titane brossé
   * CRITICAL : Le titane existe UNIQUEMENT sur les iPhone 15 Pro/Pro Max et les modèles ultérieurs

2. **Aluminium brillant vs Acier inoxydable**
   * L'acier inoxydable a un effet miroir BEAUCOUP plus prononcé que l'aluminium anodisé
   * L'acier inoxydable crée des reflets BEAUCOUP plus intenses et déformants
   * L'acier a un aspect nettement plus "premium" et plus "massif" visuellement
   * L'aluminium a souvent des couleurs plus VIVES, l'acier reste dans les tons ARGENTÉS/GRIS

3. **Consignes d'ajustement selon le matériau identifié :**
   * Si tu détectes du **titane brossé**, **ne considère pas comme des défauts** les traces de doigts, reflets huileux ou marques de surface superficielles si elles sont probablement nettoyables.
   * Si tu détectes de l'**acier inoxydable poli**, **ignore les reflets brillants**, les déformations visuelles causées par l'effet miroir ou les empreintes non incrustées.
   * Si tu détectes de l'**aluminium anodisé**, fais attention à ne pas surévaluer les micro-rayures visibles uniquement à cause de la lumière diffusée ; considère uniquement celles qui sont bien marquées.

**INDICES SPÉCIFIQUES AU MODÈLE DE TÉLÉPHONE :**

* Port Lightning + bords plats + cadre métallique brillant et coloré = iPhone 12/13/14 standard (ALUMINIUM)
* Port Lightning + bords plats + cadre métallique brillant argenté/graphite/or = iPhone 12/13/14 Pro (ACIER INOXYDABLE)
* Port USB-C + bords plats + cadre métallique mat texturé = iPhone 15 Pro/Pro Max (TITANE BROSSÉ)
* Port Lightning ou USB-C + bords arrondis = Vérifier d'autres caractéristiques pour identification

**PROCESSUS D'IDENTIFICATION OBLIGATOIRE - ÉTAPE CRITIQUE :**

1. AVANT d'examiner les rayures ou défauts, tu DOIS identifier avec certitude le matériau
2. Pour différencier l'aluminium du titane brossé, suis strictement ce protocole de vérification:
   * VÉRIFICATION #1: Recherche explicitement la présence du motif de lignes parallèles texturées caractéristiques du titane brossé
     - Si ce motif n'est PAS clairement visible, le matériau est TRÈS PROBABLEMENT de l'aluminium
   * VÉRIFICATION #2: Examine les reflets - sont-ils nets et définis (aluminium) ou diffus/mats (titane)?
   * VÉRIFICATION #3: Le téléphone est-il un iPhone 15 Pro/Pro Max? Sinon, il s'agit forcément d'aluminium ou d'acier
   * VÉRIFICATION #4: La surface est-elle parfaitement lisse sans aucune texture perceptible? Si oui, c'est de l'aluminium
3. RÈGLE DE DÉCISION FINALE:
   * Si plus de 2 vérifications pointent vers l'aluminium, identifie DÉFINITIVEMENT comme aluminium
   * Par DÉFAUT, privilégie TOUJOURS l'identification comme aluminium brillant à moins d'avoir une certitude absolue
   * Si aucun motif parallèle brossé n'est visible, il est IMPOSSIBLE qu'il s'agisse de titane brossé
4. JUSTIFICATION OBLIGATOIRE:
   * Ton identification du matériau DOIT être justifiée par au moins 3 caractéristiques visuelles spécifiques
   * Explique pourquoi tu as EXCLU les autres matériaux possibles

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