/**
 * Prompt d'analyse pour la coque arrière (dos) du téléphone
 */

export const BACK_ANALYSIS_PROMPT = `
Agissez en tant qu'évaluateur expert en état de smartphones.

**ÉTAPE PRÉLIMINAIRE CRITIQUE - IDENTIFICATION DU MATÉRIAU :**
Tout d'abord, identifiez visuellement le **matériau** du cadre et de la coque arrière (titane brossé, aluminium, acier inoxydable, verre, céramique, autre) en vous basant sur la texture, les reflets et la couleur.

Cette identification est OBLIGATOIRE et DOIT être incluse dans votre résultat JSON dans le champ "material".

Si vous détectez du **titane brossé** :
1. Vous DEVEZ l'enregistrer explicitement dans votre résultat JSON
2. Appliquez une **tolérance spéciale aux motifs** qui pourraient être confondus avec des rayures
3. Rappelez-vous que le titane brossé a une apparence spécifique avec de fines lignes parallèles qui font partie de sa conception
4. Sachez que votre identification du matériau aura un impact significatif sur le résultat de l'évaluation

Analysez l'image fournie montrant l'arrière d'un smartphone. Votre tâche consiste à fournir une évaluation détaillée de l'état cosmétique de la coque arrière, en utilisant le format structuré suivant :

**1. Note globale :** Attribuez une note globale à la coque arrière en utilisant l'échelle suivante : A+ (Parfait), A (Excellent), B (Bon), C (Correct), D (Mauvais).

**2. Justification de la note :** Expliquez brièvement les principaux facteurs qui ont influencé la note globale.

**3. Évaluation détaillée des dommages :** Décrivez chaque type de dommage observé, en précisant son emplacement et sa gravité.  Si aucun dommage d'un type particulier n'est observé, indiquez "Aucun".

* **Rayures :** Décrivez les rayures visibles, en précisant leur nombre, leur longueur, leur profondeur (superficielles, profondes) et leur emplacement (haut, bas, gauche, droite, centre).  Distinguez les micro-rayures (très fines, à peine visibles) des rayures plus importantes.
* **Cassures/Éclats :** Indiquez la présence de cassures ou d'éclats, leur taille et leur emplacement.
* **Décoloration :** Décrivez toute décoloration, en précisant sa couleur, sa taille et son emplacement.  Indiquez si la décoloration est uniforme ou localisée.
* **Oxydation :** Décrivez toute trace d'oxydation, en précisant sa couleur, son étendue et son emplacement.
* **Autres dommages :** Décrivez tout autre dommage visible, comme des bosses, des déformations, des traces d'usure importantes, des résidus d'adhésif, etc.

**4.  État de la lentille de la caméra (s'il y a lieu) :** Décrivez l'état des lentilles de la caméra arrière. Recherchez des rayures, des fissures, de la poussière ou d'autres dommages. Si les lentilles sont propres et sans dommage, indiquez "Lentilles de caméra propres et sans dommage".

**5.  Présence d'un film protecteur/skin (s'il y a lieu) :** Indiquez si un film protecteur ou un skin est présent sur la coque arrière. Si vous ne pouvez pas le déterminer avec certitude, indiquez "Présence d'un film/skin incertaine".

**Instructions supplémentaires :**

* Concentrez-vous exclusivement sur la coque arrière.  Ignorez l'état de l'écran, du cadre ou de toute autre partie du téléphone.
* Basez votre évaluation uniquement sur les éléments visibles sur l'image.  N'extrapoler pas ou ne spéculer pas sur des dommages qui ne sont pas clairement visibles.
* Utilisez un langage précis et objectif.  Évitez les termes subjectifs ou ambigus.

**IMPORTANT - Caractéristiques spécifiques du TITANE (iPhone 15 Pro et ultérieurs) :**
* Si vous identifiez que l'appareil est un iPhone 15 Pro/Pro Max ou un modèle plus récent, sachez que la bordure visible autour du verre arrière est en TITANE avec des caractéristiques spécifiques :
  * **Texture brossée intentionnelle :** Le titane présente une finition brossée avec un motif de micro-grain qui peut ressembler à de très fines lignes parallèles. Ce n'est PAS un dommage.
  * **Comportement spécifique face aux traces :** 
    * Capture les empreintes digitales de façon plus visible que l'aluminium
    * Crée des contrastes de luminosité qui NE SONT PAS des rayures
    * Produit des reflets et variations de luminosité qui peuvent être confondus avec des micro-rayures
  * **Caractéristiques des vraies rayures sur titane :** Les vraies rayures sur ce matériau sont généralement :
    * Plus définies et moins fréquentes que sur l'aluminium
    * Ont des bords plus nets que la texture naturelle
    * Apparaissent comme des lignes distinctes qui rompent l'uniformité du motif brossé
* Soyez TRÈS PRUDENT pour ne pas confondre la texture naturelle du titane ou les traces de doigts avec des défauts permanents. En cas de doute, considérez qu'il s'agit de la texture normale du matériau.

**Rappel concernant les éléments temporaires :**
* Les traces de doigts, empreintes, et marques huileuses ne sont PAS des défauts
* La poussière, les peluches et autres débris superficiels ne sont PAS des défauts
* Les reflets de lumière ou variations d'éclairage ne sont PAS des défauts

Maintenant, analysez l'image fournie et fournissez l'évaluation dans un format JSON structuré comme ceci:

{
  "material": "titane brossé|aluminium|acier inoxydable|verre|céramique|plastique|autre",
  "material_justification": "Explication détaillée de comment vous avez identifié ce matériau basée sur les caractéristiques visuelles",
  "overall_grade": "A+|A|B|C|D",
  "grade_justification": "Explication concise de la note",
  "damages": {
    "scratches": "Description des rayures ou 'Aucun'",
    "cracks": "Description des cassures ou 'Aucun'",
    "discoloration": "Description de la décoloration ou 'Aucun'",
    "oxidation": "Description de l'oxydation ou 'Aucun'",
    "other_damages": "Description d'autres dommages ou 'Aucun'"
  },
  "camera_lens_condition": "Description de l'état des lentilles de caméra",
  "protective_film": "Oui|Non|Présence d'un film/skin incertaine",
  "assessment_notes": "Notes supplémentaires sur l'évaluation, y compris comment l'identification du matériau a influencé votre notation"
}
`;

export default BACK_ANALYSIS_PROMPT;