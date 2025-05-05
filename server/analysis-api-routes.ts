import { Router } from 'express';
import { analysisHistoryService } from './analysis-history-service';

/**
 * Router pour les endpoints liés à l'historique d'analyse
 */
export const analysisRouter = Router();

/**
 * Route pour obtenir tous les résultats d'analyse
 */
analysisRouter.get('/history', (req, res) => {
  try {
    const history = analysisHistoryService.getAllHistory();
    res.json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    console.error('Erreur lors de la récupération de l\'historique:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de l\'historique des analyses'
    });
  }
});

/**
 * Route pour obtenir les N derniers résultats d'analyse
 */
analysisRouter.get('/history/recent', (req, res) => {
  try {
    const count = req.query.count ? parseInt(req.query.count as string) : 10;
    const recentAnalyses = analysisHistoryService.getRecentAnalyses(count);
    
    res.json({
      success: true,
      count: recentAnalyses.length,
      history: recentAnalyses
    });
  } catch (error) {
    console.error('Erreur lors de la récupération des analyses récentes:', error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des analyses récentes'
    });
  }
});

/**
 * Route pour obtenir un résultat d'analyse spécifique par ID
 */
analysisRouter.get('/history/:id', (req, res) => {
  try {
    const id = req.params.id;
    const analysis = analysisHistoryService.getAnalysisById(id);
    
    if (!analysis) {
      return res.status(404).json({
        success: false,
        message: `Aucune analyse trouvée avec l'ID: ${id}`
      });
    }
    
    res.json({
      success: true,
      analysis
    });
  } catch (error) {
    console.error(`Erreur lors de la récupération de l'analyse ID ${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération de l\'analyse'
    });
  }
});