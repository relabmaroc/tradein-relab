import fs from 'fs';
import path from 'path';
import util from 'util';
import { v4 as uuidv4 } from 'uuid';

const mkdir = util.promisify(fs.mkdir);
const readdir = util.promisify(fs.readdir);
const stat = util.promisify(fs.stat);

// Base directory for uploads
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

/**
 * Service pour la gestion des uploads d'images
 */
class UploadService {
  constructor() {
    // Créer le répertoire d'uploads s'il n'existe pas
    this.ensureDirectoryExists(UPLOADS_DIR);
  }

  /**
   * S'assure qu'un répertoire existe ou le crée
   */
  async ensureDirectoryExists(dir: string): Promise<void> {
    try {
      await stat(dir);
    } catch (error: unknown) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        await mkdir(dir, { recursive: true });
      } else {
        throw error;
      }
    }
  }

  /**
   * Sauvegarde un fichier depuis un buffer (pour memoryStorage)
   */
  async saveFileFromBuffer(file: Express.Multer.File, partType: string): Promise<{
    filePath: string,
    fileName: string,
    partType: string
  }> {
    // Créer le répertoire spécifique au type de partie
    const partTypeDir = path.join(UPLOADS_DIR, partType);
    await this.ensureDirectoryExists(partTypeDir);

    // Générer un nom unique pour le fichier
    const fileExt = path.extname(file.originalname);
    const uniqueFileName = `${uuidv4()}${fileExt}`;
    const destPath = path.join(partTypeDir, uniqueFileName);
    
    try {
      console.log(`Écriture du buffer en fichier à ${destPath}...`);
      // Écrire directement le buffer en fichier sans passer par des streams
      await fs.promises.writeFile(destPath, file.buffer);
      console.log(`Buffer écrit avec succès dans le fichier ${destPath}`);
      
      return {
        filePath: `uploads/${partType}/${uniqueFileName}`,
        fileName: uniqueFileName,
        partType
      };
    } catch (err) {
      console.error(`Erreur lors de l'écriture du buffer en fichier:`, err);
      throw err;
    }
  }
  
  /**
   * Sauvegarde un fichier uploadé (à partir du système de fichiers)
   */
  async saveFile(file: Express.Multer.File, partType: string): Promise<{
    filePath: string,
    fileName: string,
    partType: string
  }> {
    // Créer le répertoire spécifique au type de partie
    const partTypeDir = path.join(UPLOADS_DIR, partType);
    await this.ensureDirectoryExists(partTypeDir);

    // Générer un nom unique pour le fichier
    const fileExt = path.extname(file.originalname);
    const uniqueFileName = `${uuidv4()}${fileExt}`;
    const destPath = path.join(partTypeDir, uniqueFileName);
    
    // Créer un flux d'écriture et copier le fichier
    const writeStream = fs.createWriteStream(destPath);
    
    return new Promise((resolve, reject) => {
      try {
        const readStream = fs.createReadStream(file.path);
        
        readStream.on('error', (err) => {
          console.error(`Erreur de lecture du fichier source: ${file.path}`, err);
          reject(err);
        });
        
        writeStream.on('error', (err) => {
          console.error(`Erreur d'écriture vers le fichier de destination: ${destPath}`, err);
          reject(err);
        });
        
        writeStream.on('finish', () => {
          // Vérifier que le fichier a bien été écrit
          try {
            if (fs.existsSync(destPath)) {
              console.log(`Fichier correctement enregistré à ${destPath}`);
              
              // Supprimer le fichier temporaire
              try {
                fs.unlink(file.path, (unlinkErr) => {
                  if (unlinkErr) {
                    console.warn(`Impossible de supprimer le fichier temporaire ${file.path}:`, unlinkErr);
                  }
                });
              } catch (unlinkErr) {
                console.warn(`Exception lors de la suppression du fichier temporaire ${file.path}:`, unlinkErr);
              }
              
              resolve({
                filePath: `uploads/${partType}/${uniqueFileName}`,
                fileName: uniqueFileName,
                partType
              });
            } else {
              reject(new Error(`Le fichier n'a pas été correctement écrit à ${destPath}`));
            }
          } catch (checkErr) {
            console.error(`Erreur lors de la vérification du fichier écrit: ${destPath}`, checkErr);
            reject(checkErr);
          }
        });
        
        readStream.pipe(writeStream);
      } catch (err) {
        console.error(`Exception lors du traitement de l'upload:`, err);
        reject(err);
      }
    });
  }

  /**
   * Liste les fichiers uploadés
   */
  async listFiles(partType?: string): Promise<string[]> {
    if (partType) {
      // Liste les fichiers d'un type spécifique
      const partTypeDir = path.join(UPLOADS_DIR, partType);
      
      try {
        await this.ensureDirectoryExists(partTypeDir);
        const files = await readdir(partTypeDir);
        return files.map(file => `${partType}/${file}`);
      } catch (error) {
        console.error(`Erreur lors de la lecture du répertoire ${partTypeDir}:`, error);
        return [];
      }
    } else {
      // Liste tous les fichiers de tous les types
      try {
        await this.ensureDirectoryExists(UPLOADS_DIR);
        const partTypes = await readdir(UPLOADS_DIR);
        
        let allFiles: string[] = [];
        
        // Pour chaque type de partie, lister les fichiers
        for (const type of partTypes) {
          const typePath = path.join(UPLOADS_DIR, type);
          const typeStat = await stat(typePath);
          
          if (typeStat.isDirectory()) {
            const files = await readdir(typePath);
            const filesWithPath = files.map(file => `${type}/${file}`);
            allFiles = [...allFiles, ...filesWithPath];
          }
        }
        
        return allFiles;
      } catch (error) {
        console.error(`Erreur lors de la lecture du répertoire racine:`, error);
        return [];
      }
    }
  }

  /**
   * Obtient le chemin absolu d'un fichier
   */
  getAbsolutePath(relativePath: string): string {
    // Si le chemin commence par "uploads/", le convertir en chemin absolu
    if (relativePath.startsWith('uploads/')) {
      return path.join(process.cwd(), relativePath);
    }
    
    // Sinon, vérifier s'il est dans un sous-dossier de uploads
    return path.join(UPLOADS_DIR, relativePath);
  }
}

// Exporter une instance unique du service
export const uploadService = new UploadService();