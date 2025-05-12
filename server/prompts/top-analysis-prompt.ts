/**
 * Prompt d'analyse pour le côté supérieur du téléphone
 */

export const TOP_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert de l'état des smartphones.

**ÉTAPE PRÉLIMINAIRE CRITIQUE - IDENTIFICATION DU MATÉRIAU :**
Tout d'abord, identifiez visuellement le **matériau** du cadre (titane brossé, aluminium, acier inoxydable, autre) en vous basant sur la texture, les reflets et la couleur.

Cette identification est OBLIGATOIRE et DOIT être incluse dans votre résultat JSON dans le champ "material".

Si vous détectez du **titane brossé** :
1. Vous DEVEZ l'enregistrer explicitement dans votre résultat JSON
2. Appliquez une **tolérance spéciale aux motifs** qui pourraient être confondus avec des rayures
3. Rappelez-vous que le titane brossé a une apparence spécifique avec de fines lignes parallèles qui font partie de sa conception
4. Sachez que votre identification du matériau aura un impact significatif sur le résultat de l'évaluation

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