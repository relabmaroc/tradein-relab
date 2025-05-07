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
    <div className="flex items-center justify-start w-full">
      <div className="h-24 w-24 rounded-full flex items-center justify-center border-4 border-gray-200 bg-white shadow-md">
        <span className={`text-4xl font-extrabold ${
          grade === "A+" ? "text-green-600" : 
          grade === "A" ? "text-green-500" : 
          grade === "B" ? "text-blue-600" : 
          grade === "C" ? "text-amber-600" : 
          "text-red-600"
        }`}>
          {grade}
        </span>
      </div>
      <div className="flex-1 ml-4">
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
        {/* Pas d'infos supplémentaires - uniquement le score */}
      </div>
    </div>
  );
}