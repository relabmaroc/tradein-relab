/**
 * Routes pour la vérification du statut iCloud
 * Utilisées pour permettre aux clients de vérifier si iCloud a été désactivé
 */

import type { Express, Request, Response } from "express";
import { icloudVerificationService } from './icloud-verification-service.js';

export function setupiCloudRoutes(app: Express) {
  
  /**
   * Endpoint pour vérifier le statut iCloud d'un appareil
   * Utilisé dans le workflow de désactivation iCloud
   */
  app.post('/api/check-icloud-status', async (req: Request, res: Response) => {
    try {
      const { identifier, type } = req.body;

      if (!identifier || !type) {
        return res.status(400).json({
          success: false,
          error: 'Identifiant et type requis (IMEI ou Serial)'
        });
      }

      console.log(`[iCloudVerification] Vérification demandée pour ${type}: ${identifier}`);

      // Utiliser le service de vérification iCloud existant
      let result;

      if (type === 'imei') {
        result = await icloudVerificationService.verifyiCloudStatus(identifier);
      } else if (type === 'serial') {
        // Pour un numéro de série, on peut essayer de récupérer l'IMEI d'abord
        // ou utiliser directement le service si il supporte les numéros de série
        result = await icloudVerificationService.verifyiCloudStatus(identifier);
      } else {
        return res.status(400).json({
          success: false,
          error: 'Type d\'identifiant non supporté. Utilisez "imei" ou "serial"'
        });
      }

      if (result.error) {
        console.log(`[iCloudVerification] Erreur lors de la vérification: ${result.error}`);
        return res.status(500).json({
          success: false,
          error: 'Impossible de vérifier le statut iCloud pour le moment',
          details: result.error
        });
      }

      console.log(`[iCloudVerification] Résultat: ${result.isLocked ? 'Verrouillé' : 'Libre'} (Source: ${result.source})`);
      
      res.json({
        success: true,
        isLocked: result.isLocked,
        findMyEnabled: result.findMyEnabled,
        status: result.status,
        source: result.source,
        deviceModel: result.deviceModel
      });

    } catch (error) {
      console.error('[iCloudVerification] Erreur:', error);
      res.status(500).json({
        success: false,
        error: 'Erreur lors de la vérification du statut iCloud',
        details: error instanceof Error ? error.message : 'Erreur inconnue'
      });
    }
  });

  console.log('Routes de vérification iCloud initialisées');
}