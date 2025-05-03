/**
 * Service de gestion des uploads d'images
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Request } from 'express';

// Définition des types
export interface UploadResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  message?: string;
  error?: string;
}

/**
 * Classe pour gérer les uploads d'images
 */
export class ImageUploadService {
  private uploadDir: string;
  
  /**
   * Initialise le service d'upload
   * @param uploadDir Répertoire où sauvegarder les images (relatif à la racine)
   */
  constructor(uploadDir: string = 'uploads') {
    this.uploadDir = uploadDir;
    this.ensureUploadDirExists();
  }
  
  /**
   * S'assure que le répertoire d'upload existe
   */
  private ensureUploadDirExists(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }
  
  /**
   * Enregistre un fichier téléchargé
   * @param file Fichier téléchargé (via multer)
   * @param partType Type de partie du téléphone (pour l'organisation des fichiers)
   * @returns Résultat de l'opération
   */
  async saveUploadedFile(file: Express.Multer.File, partType: string): Promise<UploadResult> {
    try {
      if (!file) {
        return { success: false, error: 'Aucun fichier téléchargé' };
      }
      
      // Générer un nom de fichier unique
      const uniqueId = crypto.randomBytes(8).toString('hex');
      const fileExt = path.extname(file.originalname);
      const fileName = `${partType}_${uniqueId}${fileExt}`;
      
      // Créer un sous-répertoire par type de partie
      const partTypeDir = path.join(this.uploadDir, partType);
      if (!fs.existsSync(partTypeDir)) {
        fs.mkdirSync(partTypeDir, { recursive: true });
      }
      
      // Chemin complet du fichier
      const filePath = path.join(partTypeDir, fileName);
      
      // Si le fichier est déjà dans un répertoire temporaire, le déplacer
      if (file.path && fs.existsSync(file.path)) {
        fs.copyFileSync(file.path, filePath);
      } 
      // Sinon, écrire le buffer directement
      else if (file.buffer) {
        fs.writeFileSync(filePath, file.buffer);
      } else {
        return { success: false, error: 'Impossible de sauvegarder le fichier' };
      }
      
      // Construire un chemin relatif pour l'URL
      const relativeFilePath = path.join(partType, fileName);
      
      return { 
        success: true, 
        filePath: relativeFilePath, 
        fileName,
        message: `Fichier ${fileName} enregistré avec succès` 
      };
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du fichier:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Erreur inconnue lors de l\'upload' 
      };
    }
  }
  
  /**
   * Supprime un fichier téléchargé
   * @param filePath Chemin du fichier à supprimer
   * @returns Résultat de l'opération
   */
  async deleteFile(filePath: string): Promise<UploadResult> {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, error: 'Fichier introuvable' };
      }
      
      fs.unlinkSync(filePath);
      return { success: true, message: 'Fichier supprimé avec succès' };
    } catch (error) {
      console.error('Erreur lors de la suppression du fichier:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Erreur inconnue lors de la suppression' 
      };
    }
  }
  
  /**
   * Supprime toutes les anciennes images d'un type spécifique, sauf la dernière téléchargée
   * @param partType Type de partie du téléphone
   * @param keepFileName Nom du fichier à conserver
   * @returns Résultat de l'opération
   */
  async deleteOldFiles(partType: string, keepFileName: string): Promise<UploadResult> {
    try {
      const dirPath = path.join(this.uploadDir, partType);
      
      console.log(`Suppression des anciennes images dans le répertoire: ${dirPath}`);
      console.log(`Fichier à conserver: ${keepFileName}`);
      
      if (!fs.existsSync(dirPath)) {
        console.error(`Le répertoire ${dirPath} n'existe pas`);
        return {
          success: false,
          message: 'Répertoire non trouvé',
          error: `Le répertoire ${partType} n'existe pas`
        };
      }
      
      const files = fs.readdirSync(dirPath);
      console.log(`Fichiers trouvés dans ${dirPath}:`, files);
      
      let deletedCount = 0;
      
      for (const file of files) {
        // Ne pas supprimer le fichier indiqué à conserver
        if (file !== keepFileName) {
          const filePath = path.join(dirPath, file);
          console.log(`Suppression du fichier: ${filePath}`);
          fs.unlinkSync(filePath);
          deletedCount++;
        } else {
          console.log(`Conservation du fichier: ${file}`);
        }
      }
      
      console.log(`${deletedCount} ancien(s) fichier(s) supprimé(s) avec succès`);
      
      return {
        success: true,
        message: `${deletedCount} ancien(s) fichier(s) supprimé(s) avec succès`,
        fileName: keepFileName
      };
    } catch (error) {
      console.error('Erreur lors de la suppression des anciens fichiers:', error);
      return {
        success: false,
        message: 'Erreur lors de la suppression des anciens fichiers',
        error: error instanceof Error ? error.message : 'Erreur inconnue'
      };
    }
  }
  
  /**
   * Liste tous les fichiers dans un sous-répertoire spécifique
   * @param partType Type de partie (sous-répertoire)
   * @returns Liste des fichiers
   */
  async listFiles(partType?: string): Promise<string[]> {
    try {
      // Si aucun type spécifique n'est fourni, liste tous les fichiers de tous les sous-répertoires
      if (!partType || partType === 'all') {
        const dirPath = this.uploadDir;
        
        if (!fs.existsSync(dirPath)) {
          return [];
        }
        
        // Récupérer la liste des sous-répertoires
        const subDirs = fs.readdirSync(dirPath, { withFileTypes: true })
          .filter(dirent => dirent.isDirectory())
          .map(dirent => dirent.name);
        
        // Pour chaque sous-répertoire, lister les fichiers
        let allFiles: string[] = [];
        for (const dir of subDirs) {
          const subDirPath = path.join(dirPath, dir);
          const files = fs.readdirSync(subDirPath)
            .map(file => ({ name: file, type: dir }))
            .map(fileObj => `${fileObj.type}/${fileObj.name}`);
          
          allFiles = [...allFiles, ...files];
        }
        
        return allFiles;
      }
      
      // Sinon, liste uniquement les fichiers du type spécifié
      const dirPath = path.join(this.uploadDir, partType);
      
      if (!fs.existsSync(dirPath)) {
        return [];
      }
      
      return fs.readdirSync(dirPath);
    } catch (error) {
      console.error('Erreur lors de la lecture du répertoire:', error);
      return [];
    }
  }
}

// Instance par défaut du service
export const imageUploadService = new ImageUploadService();