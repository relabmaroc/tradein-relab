import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, X, AlertTriangle, Shield, Cpu, Cog, CircleAlert } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface AnalysisResult {
  partType?: string;
  overall_grade?: string;
  grade?: string;
  grade_justification?: string;
  details?: string;
  screen_scratch_count?: number;
  microScratches?: number;
  normalScratches?: number;
  scratches_visible_from_20cm?: boolean;
  screen_cracks_present?: boolean;
  isCracked?: boolean;
  defects?: string[];
  [key: string]: any; // Pour d'autres propriétés possibles
}

interface ScreenAnalysisResultProps {
  result: AnalysisResult | undefined;
  isLoading?: boolean;
}

export default function ScreenAnalysisResult({ result, isLoading = false }: ScreenAnalysisResultProps) {
  if (isLoading) {
    return (
      <Card className="w-full border-blue-200 bg-blue-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-blue-700 flex items-center">
            <Cog className="h-5 w-5 mr-2 animate-spin" />
            Analyse en cours...
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Progress value={65} className="h-2 mb-4" />
          <p className="text-sm text-blue-600">
            L'IA analyse actuellement l'écran de l'appareil. Veuillez patienter...
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!result) {
    return (
      <Card className="w-full border-amber-200 bg-amber-50">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-amber-700 flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2" />
            Aucun résultat d'analyse
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-amber-600">
            Aucune analyse n'a été effectuée pour cette image. Veuillez réessayer l'analyse.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Récupérer des valeurs depuis le résultat
  const grade = result.overall_grade || result.grade || "?";
  const justification = result.grade_justification || result.details || "";
  const microScratches = result.microScratches || result.screen_scratch_count || 0;
  const normalScratches = result.normalScratches || 0;
  const hasVisibleScratches = result.scratches_visible_from_20cm || false;
  const isCracked = result.isCracked || result.screen_cracks_present || false;
  const defects = result.defects || [];

  // Déterminer la couleur de la note
  const getGradeColor = (grade: string) => {
    switch (grade) {
      case "A+":
        return "text-green-600 bg-green-50 border-green-200";
      case "A":
        return "text-green-600 bg-green-50 border-green-200";
      case "B":
        return "text-blue-600 bg-blue-50 border-blue-200";
      case "C":
        return "text-amber-600 bg-amber-50 border-amber-200";
      case "D":
        return "text-red-600 bg-red-50 border-red-200";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  // Déterminer l'état global de l'écran
  const getScreenState = () => {
    if (isCracked) {
      return {
        icon: <CircleAlert className="h-5 w-5 text-red-600" />,
        text: "Fissuré ou cassé",
        color: "text-red-600"
      };
    }

    if (normalScratches > 5 || hasVisibleScratches) {
      return {
        icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
        text: "Rayures visibles",
        color: "text-amber-600"
      };
    }

    if (microScratches > 10) {
      return {
        icon: <AlertTriangle className="h-5 w-5 text-amber-600" />,
        text: "Micro-rayures nombreuses",
        color: "text-amber-600"
      };
    }

    if (microScratches > 0) {
      return {
        icon: <Shield className="h-5 w-5 text-blue-600" />,
        text: "Quelques micro-rayures",
        color: "text-blue-600"
      };
    }

    return {
      icon: <Check className="h-5 w-5 text-green-600" />,
      text: "Parfait état",
      color: "text-green-600"
    };
  };

  const screenState = getScreenState();
  const gradeColorClass = getGradeColor(grade);

  return (
    <Card className="w-full">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-lg flex items-center">
          <Cpu className="h-5 w-5 mr-2 text-blue-600" />
          Analyse d'écran AI
        </CardTitle>
        <Badge className={`text-lg font-bold px-3 py-1 ${gradeColorClass}`}>
          {grade}
        </Badge>
      </CardHeader>
      {/* Score mis en évidence à gauche */}
      <div className="px-6 py-4 border-t border-b border-gray-100 bg-gray-50 flex items-center">
        <div className="h-20 w-20 rounded-full flex items-center justify-center border-4 border-gray-200 bg-white mr-4 flex-shrink-0">
          <span className={`text-3xl font-extrabold ${
            grade === "A+" ? "text-green-600" : 
            grade === "A" ? "text-green-500" : 
            grade === "B" ? "text-blue-600" : 
            grade === "C" ? "text-amber-600" : 
            "text-red-600"
          }`}>
            {grade}
          </span>
        </div>
        <div className="flex-1">
          <span className="text-sm text-gray-500 block mb-1">Évaluation de l'état</span>
          <div className={`text-2xl font-bold ${
            grade === "A+" ? "text-green-600" : 
            grade === "A" ? "text-green-500" : 
            grade === "B" ? "text-blue-600" : 
            grade === "C" ? "text-amber-600" : 
            "text-red-600"
          }`}>
            {grade === "A+" ? "Parfait" :
             grade === "A" ? "Excellent" :
             grade === "B" ? "Bon" :
             grade === "C" ? "Moyen" :
             "Mauvais"}
          </div>
          <p className="text-sm text-gray-600 mt-1">
            {grade === "A+" ? "Aucun défaut visible" :
             grade === "A" ? "Quelques micro-rayures uniquement" :
             grade === "B" ? "Rayures légères, non profondes" :
             grade === "C" ? "Rayures visibles mais pas de fissures" :
             "Écran fissuré ou cassé"}
          </p>
        </div>
      </div>
      <CardContent className="space-y-4 pt-4">
        {/* État général de l'écran */}
        <div className="flex items-center mb-2">
          {screenState.icon}
          <span className={`ml-2 font-medium ${screenState.color}`}>
            {screenState.text}
          </span>
        </div>

        {/* Compteur de rayures */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
            <p className="text-xs text-gray-500 mb-1">Micro-rayures</p>
            <p className="text-lg font-semibold">{microScratches}</p>
          </div>
          <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
            <p className="text-xs text-gray-500 mb-1">Rayures visibles</p>
            <p className="text-lg font-semibold">{normalScratches}</p>
          </div>
        </div>

        {/* Défauts spécifiques */}
        {defects.length > 0 && (
          <div className="mt-3">
            <h4 className="text-sm font-medium mb-1">Défauts détectés:</h4>
            <ul className="text-sm space-y-1">
              {defects.map((defect, index) => (
                <li key={index} className="flex items-start">
                  <X className="h-4 w-4 text-red-500 mr-1 mt-0.5 flex-shrink-0" />
                  <span>{defect}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Justification */}
        {justification && (
          <div className="mt-3 bg-blue-50 p-3 rounded-lg border border-blue-100">
            <h4 className="text-sm font-medium text-blue-700 mb-1">Détails d'analyse:</h4>
            <p className="text-sm text-blue-600">{justification}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}