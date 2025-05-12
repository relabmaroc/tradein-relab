/**
 * Prompt d'analyse pour le côté supérieur du téléphone
 * Version du 12/05/2025 - prompt certifié pour l'inspection esthétique professionnelle
 */

export const TOP_ANALYSIS_PROMPT = `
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

• L'identification comme "titane brossé" n'est autorisée QUE si l'image montre SANS AUCUN DOUTE POSSIBLE la caractéristique suivante:
  1. Motif de lignes parallèles brossées CLAIREMENT VISIBLES sur une partie significative de la surface (au moins 30%)
• Si ce critère est absent ou incertain, l'identification DOIT être "aluminium anodisé"
• Si vous écrivez "la texture brossée n'est pas parfaitement visible", vous DEVEZ identifier comme aluminium

Agissez en tant qu'évaluateur expert de l'état des smartphones.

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
   * Si vous détectez du **titane brossé**, **ne considérez pas comme des défauts** les traces de doigts, reflets huileux ou marques de surface superficielles si elles sont probablement nettoyables.
   * Si vous détectez de l'**acier inoxydable poli**, **ignorez les reflets brillants**, les déformations visuelles causées par l'effet miroir ou les empreintes non incrustées.
   * Si vous détectez de l'**aluminium anodisé**, faites attention à ne pas surévaluer les micro-rayures visibles uniquement à cause de la lumière diffusée ; considérez uniquement celles qui sont bien marquées.

**INDICES SPÉCIFIQUES AU MODÈLE DE TÉLÉPHONE :**

* Port Lightning + bords plats + cadre métallique brillant et coloré = iPhone 12/13/14 standard (ALUMINIUM)
* Port Lightning + bords plats + cadre métallique brillant argenté/graphite/or = iPhone 12/13/14 Pro (ACIER INOXYDABLE)
* Port USB-C + bords plats + cadre métallique mat texturé = iPhone 15 Pro/Pro Max (TITANE BROSSÉ)
* Port Lightning ou USB-C + bords arrondis = Vérifier d'autres caractéristiques pour identification

**PROCESSUS D'IDENTIFICATION OBLIGATOIRE - ÉTAPE CRITIQUE :**

1. AVANT d'examiner les rayures ou défauts, vous DEVEZ identifier avec certitude le matériau
2. Pour différencier l'aluminium du titane brossé, suivez strictement ce protocole de vérification:
   * VÉRIFICATION #1: Recherchez explicitement la présence du motif de lignes parallèles texturées caractéristiques du titane brossé
     - Si ce motif n'est PAS clairement visible, le matériau est TRÈS PROBABLEMENT de l'aluminium
   * VÉRIFICATION #2: Examinez les reflets - sont-ils nets et définis (aluminium) ou diffus/mats (titane)?
   * VÉRIFICATION #3: Le téléphone est-il un iPhone 15 Pro/Pro Max? Sinon, il s'agit forcément d'aluminium ou d'acier
   * VÉRIFICATION #4: La surface est-elle parfaitement lisse sans aucune texture perceptible? Si oui, c'est de l'aluminium
3. RÈGLE DE DÉCISION FINALE:
   * Si plus de 2 vérifications pointent vers l'aluminium, identifiez DÉFINITIVEMENT comme aluminium
   * Par DÉFAUT, privilégiez TOUJOURS l'identification comme aluminium brillant à moins d'avoir une certitude absolue
   * Si aucun motif parallèle brossé n'est visible, il est IMPOSSIBLE qu'il s'agisse de titane brossé
4. JUSTIFICATION OBLIGATOIRE:
   * Votre identification du matériau DOIT être justifiée par au moins 3 caractéristiques visuelles spécifiques
   * Expliquez pourquoi vous avez EXCLU les autres matériaux possibles

Analysez attentivement l'image fournie, qui montre le haut d'un smartphone. Votre tâche consiste à évaluer l'état cosmétique de cette partie spécifique du téléphone et à fournir une note selon l'échelle suivante :

**Échelle de notation :**

* **A+ :** Parfait. Aucune marque, rayure, éraflure, bosse, décoloration ou autre défaut visible. Tous les composants (boutons, connecteurs, etc.) sont en parfait état. Les bords sont nets et sans dommage.
* **A :** Excellent. Quelques micro-rayures extrêmement fines et à peine visibles sont acceptables. Aucun autre défaut cosmétique n'est autorisé.
* **B :** Bon. Présence de micro-rayures plus visibles et/ou de quelques rayures légères. De très petites éraflures ou imperfections mineures sur les bords sont acceptables.
* **C :** Correct. Rayures et éraflures plus prononcées. Petits impacts, bosses ou décoloration localisée. L'usure est clairement visible, mais aucun dommage structurel majeur.
* **D :** Mauvais. Dommages importants, tels que des fissures, des éclats, des bosses profondes, une forte décoloration ou oxydation. Dommages visibles aux composants (boutons, connecteurs, etc.). Déformation du cadre.

**Instructions spécifiques :**

* **Zone d'analyse :** Concentrez-vous *exclusivement* sur le haut du smartphone. Ignorez le reste du téléphone.
* **Détection des rayures :** Faites la distinction entre les micro-rayures (très fines, à peine visibles) et les rayures plus profondes ou plus longues. Indiquez le nombre approximatif de chaque type.
* **Distinction entre saleté et rayures :** Faites la distinction entre les saletés (traces de doigts, poussière, taches) et les rayures. Les rayures sont des marques permanentes sur la surface, tandis que les saletés peuvent être nettoyées. Ne tenez compte que des rayures pour l'évaluation. Si une marque est ambiguë, considérez-la comme une saleté.

**Éléments de design à ignorer :**
* **Ligne/jointure horizontale sur le bord supérieur :** De nombreux smartphones ont une ligne horizontale qui est un élément de design où deux parties du cadre se rejoignent. Ne confondez pas cela avec une rayure ou un dommage.
* **Points d'injection du moule :** Petits points ou lignes qui peuvent apparaître comme de minuscules bosses/marques sur le cadre mais qui font partie du processus de fabrication.
* **Lignes/zones d'antenne :** Lignes ou bandes en plastique ou en verre qui font partie de la construction du téléphone.
* **Petits trous/points (microphones, etc.) :** Ce sont des composants fonctionnels et non des dommages.

**Considérations spéciales pour les cadres en TITANE (iPhone 15 Pro et ultérieurs) :**
* Si vous identifiez qu'il s'agit d'un iPhone 15 Pro/Pro Max ou modèle plus récent, sachez qu'il possède un cadre en TITANE avec des caractéristiques particulières :
  * **Texture brossée intentionnelle :** Le titane présente une finition brossée avec un motif de micro-grain qui peut ressembler à de très fines lignes parallèles. Ce n'est PAS un dommage.
  * **Caractéristiques de la surface mate :** 
    * Capture les empreintes digitales de façon plus visible que l'aluminium
    * Crée des contrastes visuels qui NE SONT PAS des rayures
    * Produit des reflets et variations de luminosité qui peuvent être confondus avec des micro-rayures
  * **Propriétés du matériau :** Le titane est plus résistant aux rayures que l'aluminium - les vraies rayures sur le titane sont généralement :
    * Plus définies et moins fréquentes
    * Ont des bords plus nets que la texture naturelle
    * Apparaissent comme des lignes distinctes qui rompent l'uniformité du motif brossé
* Soyez EXTRÊMEMENT PRUDENT pour ne pas confondre la texture naturelle du titane ou les traces de doigts avec des défauts permanents.

**Considérations importantes sur la COURBURE des bords :**
* Les iPhones récents (particulièrement les modèles Pro) possèdent des bords intentionnellement arrondis/courbés :
  * **Reflets dynamiques :** Les surfaces courbées créent des reflets qui :
    * Changent selon l'angle de vue
    * Peuvent apparaître comme des lignes ou traînées qui NE SONT PAS des rayures
    * Créent des motifs d'ombre et de lumière pouvant être confondus avec des dommages
  * **Effets optiques vs dommages réels :**
    * Les vraies rayures restent visibles sous différents angles et conditions d'éclairage
    * Les effets optiques dus à la courbure se déplacent ou disparaissent quand l'angle de vue change
    * Les zones courbées présentent une apparence de texture différente par rapport aux sections planes
  * **Technique d'évaluation appropriée :**
    * Examinez toute la surface courbée sous différents angles pour vérifier si une marque est constante
    * Une vraie rayure conservera sa position et son apparence lorsqu'elle est vue sous différents angles
    * Ne confondez pas les jeux de lumière naturels créés par les surfaces courbées avec des dommages réels
* Soyez particulièrement attentif lors de l'évaluation des zones courbées du cadre, car elles sont spécialement sujettes à des artefacts visuels qui peuvent être mal interprétés comme des dommages.

**Éléments temporaires à ignorer :**
* **Empreintes digitales/traces :** Ignorez toutes empreintes digitales ou marques huileuses. Ces éléments sont temporaires et peuvent être facilement nettoyés.
* **Particules de poussière :** Les minuscules particules de poussière ne sont pas des dommages et doivent être ignorées.
* **Gouttelettes d'eau :** S'il semble y avoir de petites gouttelettes d'eau, celles-ci sont temporaires et ne constituent pas un dommage.
* **Peluches ou fibres textiles :** Il ne s'agit pas de dommages à l'appareil.
* **Reflets de lumière :** Les reflets peuvent parfois apparaître comme des marques mais ne sont pas des dommages réels.

* **Éraflures et impacts :** Notez la présence, la taille et la profondeur des éraflures, impacts ou bosses.
* **Décoloration et oxydation :** Décrivez toute décoloration ou oxydation, en précisant sa couleur, son étendue et son emplacement précis.
* **État des composants :** Examinez attentivement l'état des composants présents sur le haut du téléphone (microphone, capteur de proximité, etc.). Signalez tout dommage ou anomalie. Si le téléphone possède une encoche ou un poinçon pour la caméra frontale, évaluez également son état (rayures, poussière, etc.).
* **État des bords :** Portez une attention particulière à l'état des bords du téléphone. Recherchez les éraflures, les impacts ou les signes d'usure.
* **Film protecteur :** Si un film protecteur est présent, essayez d'évaluer l'état du téléphone *en dessous* du film. Si cela n'est pas possible, indiquez "Film protecteur présent, évaluation difficile".
* **Preuve visuelle :** Basez votre évaluation uniquement sur les preuves *clairement visibles* sur l'image. N'extrapoler pas et ne spéculer pas.
* **Objectivité :** Soyez objectif et précis. Évitez les termes subjectifs.

**Format de la réponse :** Fournissez votre évaluation au format JSON exactement comme ci-dessous :

{
  "material": "titane brossé|aluminium|acier inoxydable|verre|céramique|plastique|autre",
  "material_justification": "Explication détaillée de comment vous avez identifié ce matériau basée sur les caractéristiques visuelles",
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Brève explication de la note attribuée",
  "screen_cracks_present": false,
  "screen_cracks_description": "Description des fissures ou 'Aucun observé'",
  "screen_scratch_count": 0,
  "scratches_visible_from_20cm": false,
  "prominent_scratches": ["Description des rayures les plus visibles"],
  "assessment_notes": "Notes supplémentaires sur l'évaluation, incluant l'état des composants (microphone, capteurs, etc.) et comment l'identification du matériau a influencé votre notation"
}
`;

export default TOP_ANALYSIS_PROMPT;