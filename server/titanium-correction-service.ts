/**
 * Service de correction pour les analyses de surfaces en titanium
 * Vérifie et corrige automatiquement les erreurs d'interprétation concernant les traces de doigts sur titanium
 */

type GeminiAnalysisResult = any;

export class TitaniumCorrectionService {
  /**
   * Vérifie et corrige les résultats d'analyse pour les surfaces en titanium
   * Empêche le déclassement à cause de traces de doigts ou marques d'huiles temporaires
   */
  correctTitaniumAnalysis(result: GeminiAnalysisResult, partType: string): GeminiAnalysisResult {
    // Si le matériau n'est pas du titanium, ne rien changer
    if (!this.isTitaniumMaterial(result)) {
      return result;
    }

    // Créer une copie pour éviter de modifier l'original
    const correctedResult = { ...result };
    
    // Inspecter si la justification de grade mentionne des traces de doigts ou marques grasses
    if (this.mentionsFingerprints(result) && this.hasLowerGradeThanA(result)) {
      // Améliorer le grade si diminué à cause de traces de doigts ou marques grasses
      correctedResult.overall_grade = this.upgradeGrade(result.overall_grade);
      correctedResult.grade = this.upgradeGrade(result.grade);
      
      // Ajouter une note dans la justification pour expliquer la correction
      correctedResult.grade_justification = this.addCorrectionNote(result.grade_justification);
      
      // Supprimer la "discoloration" si elle est mentionnée et liée aux traces de doigts
      if (correctedResult.damages && correctedResult.damages.discoloration) {
        if (this.isTemporaryDiscoloration(correctedResult.damages.discoloration)) {
          correctedResult.damages.discoloration = "Aucun - marques temporaires de manipulation uniquement";
        }
      }
      
      // Ajouter une note d'analyse expliquant la correction
      correctedResult.assessment_notes = (correctedResult.assessment_notes || "") +
        "\nNOTE IMPORTANTE: La surface en titanium présente des traces de doigts/marques grasses qui sont normales " +
        "et temporaires. Ces marques n'affectent pas la qualité réelle du matériau et ont été exclues de l'évaluation.";
    }
    
    return correctedResult;
  }
  
  /**
   * Vérifie si le matériau est du titanium selon différents champs possibles
   */
  private isTitaniumMaterial(result: GeminiAnalysisResult): boolean {
    const materialField = result.material?.toLowerCase() || "";
    return materialField.includes("titan") || 
           materialField.includes("titane") ||
           (result.material_justification || "").toLowerCase().includes("titan") ||
           (result.assessment_notes || "").toLowerCase().includes("titan");
  }
  
  /**
   * Vérifie si l'analyse mentionne des traces de doigts ou marques grasses
   */
  private mentionsFingerprints(result: GeminiAnalysisResult): boolean {
    const justification = (result.grade_justification || "").toLowerCase();
    const notes = (result.assessment_notes || "").toLowerCase();
    const damageInfo = JSON.stringify(result.damages || {}).toLowerCase();
    
    const fingerprints = [
      "trace de doigt", "traces de doigt", 
      "empreinte", "marque huil", 
      "marque grasse", "tache grasse",
      "huile", "graisse", "gras"
    ];
    
    return fingerprints.some(term => 
      justification.includes(term) || 
      notes.includes(term) || 
      damageInfo.includes(term)
    );
  }
  
  /**
   * Vérifie si le grade est inférieur à A
   */
  private hasLowerGradeThanA(result: GeminiAnalysisResult): boolean {
    const grade = result.overall_grade || result.grade || "";
    return !["A+", "A"].includes(grade);
  }
  
  /**
   * Améliore le grade en fonction de la valeur actuelle
   */
  private upgradeGrade(currentGrade: string): string {
    // Tableau de progression des grades
    const gradeProgression = ["D", "C", "B", "A", "A+"];
    
    // Trouver l'index du grade actuel (premier caractère seulement)
    const currentGradeBase = currentGrade.charAt(0);
    const currentIndex = gradeProgression.indexOf(currentGradeBase);
    
    // Si le grade n'est pas reconnu ou déjà A ou A+, le laisser tel quel
    if (currentIndex < 0 || currentGradeBase === "A") return currentGrade;
    
    // Si c'est B, passer à A
    if (currentGradeBase === "B") return "A";
    
    // Si c'est C ou D, passer à B
    return "B";
  }
  
  /**
   * Ajoute une note à la justification pour expliquer la correction
   */
  private addCorrectionNote(justification: string): string {
    const correctionNote = "\n[CORRECTION AUTOMATIQUE: Les traces de doigts et marques huileuses sur " +
      "le titanium brossé sont normales et temporaires. Elles ne constituent pas des défauts permanents " +
      "et n'affectent pas la qualité réelle de l'appareil. Le grade a été ajusté en conséquence.]";
      
    return (justification || "") + correctionNote;
  }
  
  /**
   * Vérifie si la décoloration mentionnée semble être des traces temporaires
   */
  private isTemporaryDiscoloration(description: string): boolean {
    const lowerDesc = description.toLowerCase();
    const temporaryTerms = [
      "trace", "doigt", "empreinte", "huil", "gras", "marque", 
      "manipul", "nettoy", "tempor", "essuy"
    ];
    
    return temporaryTerms.some(term => lowerDesc.includes(term));
  }
}

// Exporter une instance singleton du service
export const titaniumCorrectionService = new TitaniumCorrectionService();