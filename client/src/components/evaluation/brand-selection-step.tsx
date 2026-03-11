import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SiApple, SiSamsung } from 'react-icons/si';

interface BrandSelectionStepProps {
  onSelect: (brand: 'Apple' | 'Samsung') => void;
}

export default function BrandSelectionStep({ onSelect }: BrandSelectionStepProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8 px-4">
      <div className="text-center space-y-3">
        <h2 className="text-2xl font-bold text-gray-900">Sélectionnez la marque</h2>
        <p className="text-gray-500 max-w-sm mx-auto">
          Choisissez la marque de l'appareil à évaluer. Le processus d'identification adaptera les étapes en conséquence.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl">
        <Card
          className="cursor-pointer border-2 border-transparent hover:border-blue-500 hover:shadow-lg transition-all duration-200 group"
          onClick={() => onSelect('Apple')}
        >
          <CardContent className="flex flex-col items-center justify-center gap-5 py-12 px-8">
            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
              <SiApple className="w-10 h-10 text-gray-800" />
            </div>
            <div className="text-center">
              <p className="text-xl font-semibold text-gray-900">Apple</p>
              <p className="text-sm text-gray-500 mt-1">iPhone / iPad</p>
            </div>
            <Button
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              onClick={(e) => { e.stopPropagation(); onSelect('Apple'); }}
            >
              Sélectionner Apple
            </Button>
          </CardContent>
        </Card>

        <Card
          className="cursor-pointer border-2 border-transparent hover:border-blue-400 hover:shadow-lg transition-all duration-200 group"
          onClick={() => onSelect('Samsung')}
        >
          <CardContent className="flex flex-col items-center justify-center gap-5 py-12 px-8">
            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
              <SiSamsung className="w-12 h-12 text-blue-700" />
            </div>
            <div className="text-center">
              <p className="text-xl font-semibold text-gray-900">Samsung</p>
              <p className="text-sm text-gray-500 mt-1">Galaxy / A-Series / Note</p>
            </div>
            <Button
              className="w-full bg-blue-700 hover:bg-blue-800 text-white"
              onClick={(e) => { e.stopPropagation(); onSelect('Samsung'); }}
            >
              Sélectionner Samsung
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
