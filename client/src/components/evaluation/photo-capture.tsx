import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Camera, Upload, Trash2, ArrowRight } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { preprocessImage } from '@/lib/ocr';

interface PhotoCaptureProps {
  onPhotoCapture: (file: File) => void;
  onContinue: () => void;
}

export default function PhotoCapture({ onPhotoCapture, onContinue }: PhotoCaptureProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setIsLoading(true);
      try {
        const selectedFile = e.target.files[0];
        
        // Preprocess the image (resize/compress) if it's large
        const processedFile = await preprocessImage(selectedFile);
        
        // Create a preview URL
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            setPreviewUrl(event.target.result as string);
          }
        };
        reader.readAsDataURL(processedFile);
        
        setFile(processedFile);
      } catch (error) {
        console.error('Error processing image:', error);
        toast({
          title: 'Error processing image',
          description: 'Please try a different image or try again.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setIsLoading(true);
      try {
        const droppedFile = e.dataTransfer.files[0];
        
        // Check if it's an image
        if (!droppedFile.type.match('image.*')) {
          toast({
            title: 'Invalid file type',
            description: 'Please upload an image file (PNG, JPG, GIF).',
            variant: 'destructive',
          });
          return;
        }
        
        // Preprocess the image
        const processedFile = await preprocessImage(droppedFile);
        
        // Create a preview URL
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            setPreviewUrl(event.target.result as string);
          }
        };
        reader.readAsDataURL(processedFile);
        
        setFile(processedFile);
      } catch (error) {
        console.error('Error processing dropped image:', error);
        toast({
          title: 'Error processing image',
          description: 'Please try a different image or try again.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleRemovePhoto = () => {
    setPreviewUrl(null);
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleContinue = () => {
    if (file) {
      onPhotoCapture(file);
      onContinue();
    } else {
      toast({
        title: 'No photo selected',
        description: 'Please take or upload a photo to continue.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div>
      <h3 className="text-lg leading-6 font-medium text-gray-900">Photo Capture</h3>
      <div className="mt-2 max-w-xl text-sm text-gray-500">
        <p>Take clear photos of your trade-in item or upload existing images.</p>
      </div>
      
      <div className="mt-5">
        <div className="flex flex-col sm:flex-row gap-4">
          <div
            className="flex-1 bg-gray-50 p-6 rounded-lg border-2 border-dashed border-gray-300 cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
          >
            <div className="text-center">
              <Camera className="mx-auto h-12 w-12 text-gray-400" />
              <div className="mt-2 text-sm text-gray-600">
                <label htmlFor="photo-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500 focus-within:outline-none">
                  <span>Upload a photo</span>
                  <input
                    id="photo-upload"
                    name="photo-upload"
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept="image/*"
                    onChange={handleFileChange}
                  />
                </label>
                <p className="pl-1">or drag and drop</p>
              </div>
              <p className="text-xs text-gray-500 mt-1">PNG, JPG, GIF up to 10MB</p>
            </div>
          </div>
          
          <div className="flex-1 flex items-center justify-center bg-gray-50 rounded-lg relative">
            {isLoading ? (
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
                <p className="mt-2 text-sm text-gray-500">Processing image...</p>
              </div>
            ) : previewUrl ? (
              <div className="relative w-full h-full">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-48 object-cover rounded-lg shadow-md"
                />
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute top-2 right-2 bg-gray-800 bg-opacity-75 text-white rounded-full p-1 hover:bg-opacity-90"
                  onClick={handleRemovePhoto}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <p className="text-center text-gray-400">Preview will appear here</p>
            )}
          </div>
        </div>
        
        <div className="mt-6 text-right">
          <Button
            onClick={handleContinue}
            disabled={!file || isLoading}
            className="inline-flex items-center px-4 py-2"
          >
            Continue
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
