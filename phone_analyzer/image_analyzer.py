#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Module d'analyse d'images de téléphones pour grading automatique
Ce module fournit des fonctions pour vérifier la qualité des photos de téléphones
"""

import cv2
import numpy as np
import os
from skimage.metrics import structural_similarity as ssim
from imutils import paths
import json
import logging
from datetime import datetime

# Configuration du logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(os.path.join('phone_analyzer', 'logs', 'analysis.log')),
        logging.StreamHandler()
    ]
)

logger = logging.getLogger('phone_analyzer')


class ImageAnalyzer:
    """
    Classe pour analyser la qualité des images de téléphones.
    Vérifie la résolution, la netteté, la luminosité, les reflets et le cadrage.
    """

    def __init__(self):
        """Initialise l'analyseur d'images avec les paramètres par défaut"""
        self.min_resolution = (1080, 1920)  # Résolution minimale requise (largeur, hauteur)
        self.min_sharpness = 100            # Seuil minimal de netteté (variance de Laplacian)
        self.min_brightness = 100           # Luminosité minimale acceptable
        self.max_brightness = 200           # Luminosité maximale acceptable
        self.max_reflection_percent = 10    # Pourcentage maximal de pixels avec reflets
        self.min_subject_coverage = 60      # Pourcentage minimal de couverture du sujet
        
        logger.info(f"Analyseur initialisé avec paramètres: min_resolution={self.min_resolution}, "
                   f"min_sharpness={self.min_sharpness}, brightness=[{self.min_brightness}, {self.max_brightness}], "
                   f"max_reflection={self.max_reflection_percent}%, min_coverage={self.min_subject_coverage}%")

    def analyze_image(self, image_path):
        """
        Analyse complète d'une image avec tous les critères
        
        Args:
            image_path (str): Chemin vers l'image à analyser
            
        Returns:
            dict: Résultats d'analyse par critère et résultat global
        """
        logger.info(f"Analyse de l'image: {image_path}")
        
        # Vérifier si le fichier existe
        if not os.path.exists(image_path):
            logger.error(f"Image non trouvée: {image_path}")
            return {
                "nom_fichier": os.path.basename(image_path),
                "resultats": {
                    "fichier_existe": "Problème - Fichier non trouvé"
                },
                "score": 0,
                "feedback": "Image non trouvée"
            }
        
        try:
            # Chargement de l'image
            image = cv2.imread(image_path)
            if image is None:
                logger.error(f"Impossible de lire l'image: {image_path}")
                return {
                    "nom_fichier": os.path.basename(image_path),
                    "resultats": {
                        "fichier_valide": "Problème - Format non supporté ou fichier corrompu"
                    },
                    "score": 0,
                    "feedback": "Format d'image non supporté ou fichier corrompu"
                }
            
            # Exécuter toutes les analyses
            resolution_result = self.check_resolution(image)
            sharpness_result = self.check_sharpness(image)
            brightness_result = self.check_brightness(image)
            reflection_result = self.check_reflections(image)
            coverage_result = self.check_subject_coverage(image)
            
            # Compilation des résultats
            results = {
                "nom_fichier": os.path.basename(image_path),
                "resultats": {
                    "resolution": "OK" if resolution_result["valid"] else "Problème",
                    "netteté": "OK" if sharpness_result["valid"] else "Problème",
                    "luminosité": "OK" if brightness_result["valid"] else "Problème",
                    "reflets": "OK" if reflection_result["valid"] else "Problème",
                    "cadrage": "OK" if coverage_result["valid"] else "Problème"
                },
                "details": {
                    "resolution": {
                        "largeur": resolution_result["width"],
                        "hauteur": resolution_result["height"],
                        "minimum_requis": f"{self.min_resolution[0]}x{self.min_resolution[1]}"
                    },
                    "netteté": {
                        "valeur": round(sharpness_result["value"], 2),
                        "minimum_requis": self.min_sharpness
                    },
                    "luminosité": {
                        "valeur": round(brightness_result["value"], 2),
                        "plage_acceptable": f"{self.min_brightness}-{self.max_brightness}"
                    },
                    "reflets": {
                        "pourcentage": round(reflection_result["percentage"], 2),
                        "maximum_acceptable": f"{self.max_reflection_percent}%"
                    },
                    "cadrage": {
                        "couverture_estimée": f"{round(coverage_result['percentage'], 2)}%",
                        "minimum_requis": f"{self.min_subject_coverage}%"
                    }
                },
                "feedback": self._generate_feedback(
                    resolution_result, 
                    sharpness_result, 
                    brightness_result, 
                    reflection_result, 
                    coverage_result
                )
            }
            
            # Calcul du score
            valid_criteria = sum(1 for result in [
                resolution_result["valid"], 
                sharpness_result["valid"], 
                brightness_result["valid"],
                reflection_result["valid"], 
                coverage_result["valid"]
            ] if result)
            
            # Score sur 100 points (20 points par critère)
            results["score"] = (valid_criteria / 5) * 100
            
            logger.info(f"Analyse terminée pour {image_path}. Score: {results['score']}")
            return results
            
        except Exception as e:
            logger.exception(f"Erreur lors de l'analyse de {image_path}: {str(e)}")
            return {
                "nom_fichier": os.path.basename(image_path),
                "resultats": {
                    "erreur": f"Problème - {str(e)}"
                },
                "score": 0,
                "feedback": f"Erreur lors de l'analyse: {str(e)}"
            }

    def check_resolution(self, image):
        """
        Vérifie si la résolution de l'image est suffisante
        
        Args:
            image (numpy.ndarray): Image OpenCV à analyser
            
        Returns:
            dict: Résultat avec dimensions et validité
        """
        height, width = image.shape[:2]
        valid = width >= self.min_resolution[0] and height >= self.min_resolution[1]
        
        logger.info(f"Vérification résolution: {width}x{height}, Valide: {valid}")
        
        return {
            "width": width,
            "height": height,
            "valid": valid
        }

    def check_sharpness(self, image):
        """
        Vérifie la netteté de l'image en utilisant la variance de Laplacian
        
        Args:
            image (numpy.ndarray): Image OpenCV à analyser
            
        Returns:
            dict: Résultat avec valeur de netteté et validité
        """
        # Convertir en niveaux de gris si nécessaire
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        # Calculer la variance de Laplacian
        laplacian = cv2.Laplacian(gray, cv2.CV_64F)
        sharpness_value = np.var(laplacian)
        valid = sharpness_value >= self.min_sharpness
        
        logger.info(f"Vérification netteté: {sharpness_value}, Valide: {valid}")
        
        return {
            "value": sharpness_value,
            "valid": valid
        }

    def check_brightness(self, image):
        """
        Vérifie si la luminosité de l'image est dans la plage acceptable
        
        Args:
            image (numpy.ndarray): Image OpenCV à analyser
            
        Returns:
            dict: Résultat avec valeur de luminosité et validité
        """
        # Convertir en niveaux de gris si nécessaire
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        # Calculer la luminosité moyenne
        brightness = np.mean(gray)
        valid = self.min_brightness <= brightness <= self.max_brightness
        
        logger.info(f"Vérification luminosité: {brightness}, Valide: {valid}")
        
        return {
            "value": brightness,
            "valid": valid
        }

    def check_reflections(self, image):
        """
        Détecte les zones de reflets (pixels très lumineux)
        
        Args:
            image (numpy.ndarray): Image OpenCV à analyser
            
        Returns:
            dict: Résultat avec pourcentage de reflets et validité
        """
        # Convertir en niveaux de gris si nécessaire
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        # Compter les pixels avec une valeur > 240 (proches du blanc)
        reflection_threshold = 240
        reflection_pixels = np.sum(gray > reflection_threshold)
        total_pixels = gray.size
        reflection_percentage = (reflection_pixels / total_pixels) * 100
        valid = reflection_percentage <= self.max_reflection_percent
        
        logger.info(f"Vérification reflets: {reflection_percentage}%, Valide: {valid}")
        
        return {
            "percentage": reflection_percentage,
            "valid": valid
        }

    def check_subject_coverage(self, image):
        """
        Estime le pourcentage de l'image occupé par le sujet principal (téléphone)
        
        Args:
            image (numpy.ndarray): Image OpenCV à analyser
            
        Returns:
            dict: Résultat avec pourcentage de couverture et validité
        """
        # Convertir en niveaux de gris si nécessaire
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image
            
        # Appliquer un flou gaussien pour réduire le bruit
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        
        # Appliquer un seuillage adaptatif
        thresh = cv2.adaptiveThreshold(
            blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, 
            cv2.THRESH_BINARY_INV, 11, 2
        )
        
        # Trouver les contours
        contours, _ = cv2.findContours(
            thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        
        # S'il n'y a pas de contours, on considère que l'image est vide
        if not contours:
            return {
                "percentage": 0,
                "valid": False
            }
        
        # Trouver le plus grand contour (supposé être l'objet principal)
        largest_contour = max(contours, key=cv2.contourArea)
        largest_area = cv2.contourArea(largest_contour)
        
        # Calculer le pourcentage de couverture
        image_area = gray.shape[0] * gray.shape[1]
        coverage_percentage = (largest_area / image_area) * 100
        
        # Limiter le pourcentage à 100 (parfois les contours peuvent dépasser les limites réelles)
        coverage_percentage = min(100, coverage_percentage)
        
        # Correction empirique car la détection de contours peut sous-estimer la taille réelle
        # Facteur d'ajustement basé sur des tests (à calibrer selon les besoins)
        adjustment_factor = 1.3
        adjusted_coverage = min(100, coverage_percentage * adjustment_factor)
        
        valid = adjusted_coverage >= self.min_subject_coverage
        
        logger.info(f"Vérification cadrage: {adjusted_coverage}%, Valide: {valid}")
        
        return {
            "percentage": adjusted_coverage,
            "valid": valid
        }

    def _generate_feedback(self, resolution_result, sharpness_result, 
                         brightness_result, reflection_result, coverage_result):
        """
        Génère un message de feedback basé sur les résultats d'analyse
        
        Args:
            resolution_result (dict): Résultat de l'analyse de résolution
            sharpness_result (dict): Résultat de l'analyse de netteté
            brightness_result (dict): Résultat de l'analyse de luminosité
            reflection_result (dict): Résultat de l'analyse des reflets
            coverage_result (dict): Résultat de l'analyse du cadrage
            
        Returns:
            str: Message de feedback
        """
        feedback = []
        
        # Vérifier chaque critère et ajouter des conseils appropriés
        if not resolution_result["valid"]:
            feedback.append(f"Résolution insuffisante ({resolution_result['width']}x{resolution_result['height']}). "
                          f"Utilisez une caméra avec au moins {self.min_resolution[0]}x{self.min_resolution[1]} pixels.")
            
        if not sharpness_result["valid"]:
            feedback.append(f"Image pas assez nette (score: {round(sharpness_result['value'], 2)}). "
                          f"Touchez l'écran pour faire la mise au point et évitez de bouger.")
            
        if not brightness_result["valid"]:
            if brightness_result["value"] < self.min_brightness:
                feedback.append(f"Image trop sombre (luminosité: {round(brightness_result['value'], 2)}). "
                              f"Améliorez l'éclairage.")
            else:
                feedback.append(f"Image trop lumineuse (luminosité: {round(brightness_result['value'], 2)}). "
                              f"Évitez la lumière directe ou les sources trop intenses.")
                
        if not reflection_result["valid"]:
            feedback.append(f"Trop de reflets détectés ({round(reflection_result['percentage'], 2)}% de l'image). "
                          f"Évitez les sources de lumière directes qui créent des reflets.")
            
        if not coverage_result["valid"]:
            feedback.append(f"Le téléphone n'occupe pas assez d'espace dans l'image "
                          f"({round(coverage_result['percentage'], 2)}%). "
                          f"Rapprochez-vous du sujet pour qu'il occupe au moins {self.min_subject_coverage}% de l'image.")
        
        # S'il n'y a pas de problème, retourner un message positif
        if not feedback:
            return "L'image est de bonne qualité et répond à tous les critères requis."
            
        return " ".join(feedback)


def analyze_directory(input_dir, output_dir=None, use_ai=False, openai_api_key=None):
    """
    Analyse toutes les images dans un répertoire
    
    Args:
        input_dir (str): Chemin vers le répertoire contenant les images
        output_dir (str, optional): Répertoire où sauvegarder les résultats
        use_ai (bool, optional): Utiliser l'analyse par intelligence artificielle
        openai_api_key (str, optional): Clé API OpenAI pour l'analyse AI
            
    Returns:
        dict: Résultats d'analyse pour toutes les images
    """
    if output_dir is None:
        output_dir = os.path.join('phone_analyzer', 'output')
        
    # Créer le répertoire de sortie s'il n'existe pas
    os.makedirs(output_dir, exist_ok=True)
    
    # Initialiser l'analyseur d'image
    analyzer = ImageAnalyzer()
    
    # Initialiser l'analyseur AI si demandé
    ai_analyzer = None
    if use_ai:
        try:
            from phone_analyzer.ai_analyzer import AIImageAnalyzer, parse_image_type_from_filename
            ai_analyzer = AIImageAnalyzer(api_key=openai_api_key)
            if ai_analyzer.is_available():
                logger.info("Analyseur AI initialisé avec succès")
            else:
                logger.warning("Analyseur AI initialisé mais pas disponible (clé API manquante)")
        except ImportError as e:
            logger.error(f"Impossible d'importer l'analyseur AI: {str(e)}")
            logger.warning("L'analyse AI ne sera pas utilisée")
            use_ai = False
    
    # Récupérer la liste des images
    image_paths = list(paths.list_images(input_dir))
    
    if not image_paths:
        logger.warning(f"Aucune image trouvée dans {input_dir}")
        return {"error": "Aucune image trouvée"}
    
    logger.info(f"Analyse de {len(image_paths)} images dans {input_dir}")
    
    # Analyser chaque image
    all_results = []
    summary = {
        "date_analyse": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "nombre_images": len(image_paths),
        "resultats_detailles": []
    }
    
    total_score = 0
    
    for image_path in image_paths:
        # Analyse standard
        result = analyzer.analyze_image(image_path)
        
        # Ajouter l'analyse AI si demandée et disponible
        if use_ai and ai_analyzer and ai_analyzer.is_available():
            try:
                # Extraire le type d'image à partir du nom de fichier
                image_type = parse_image_type_from_filename(image_path)
                
                # Effectuer l'analyse AI
                logger.info(f"Analyse AI de {image_path} (type: {image_type})")
                ai_result = ai_analyzer.analyze_image(image_path, image_type)
                
                # Ajouter le résultat AI à l'analyse standard
                result["ai_analysis"] = ai_result.get("ai_analysis")
                
                # Si l'analyse a échoué, enregistrer l'erreur
                if "error" in ai_result:
                    result["ai_error"] = ai_result["error"]
                    logger.warning(f"Erreur lors de l'analyse AI: {ai_result['error']}")
            except Exception as e:
                logger.exception(f"Erreur lors de l'analyse AI de {image_path}: {str(e)}")
                result["ai_error"] = f"Exception: {str(e)}"
        
        all_results.append(result)
        
        # Ajouter le résultat au résumé
        summary["resultats_detailles"].append(result)
        
        # Mettre à jour le score total
        total_score += result.get("score", 0)
        
        # Enregistrer le résultat individuel
        base_name = os.path.splitext(os.path.basename(image_path))[0]
        result_path = os.path.join(output_dir, f"{base_name}_analyse.json")
        
        with open(result_path, 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=2, ensure_ascii=False)
            
        logger.info(f"Résultat enregistré: {result_path}")
    
    # Calculer le score moyen
    if len(image_paths) > 0:
        summary["score_moyen"] = total_score / len(image_paths)
    else:
        summary["score_moyen"] = 0
    
    # Déterminer le statut global
    summary["statut_global"] = "OK" if summary["score_moyen"] >= 80 else "Problème"
    
    # Ajouter des informations sur l'utilisation de l'AI
    summary["analyse_ai_utilisee"] = use_ai and ai_analyzer and ai_analyzer.is_available()
    
    # Enregistrer le résumé
    summary_path = os.path.join(output_dir, "rapport_complet.json")
    with open(summary_path, 'w', encoding='utf-8') as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
        
    logger.info(f"Rapport complet enregistré: {summary_path}")
    
    return summary


if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Analyseur de qualité d'images de téléphones")
    parser.add_argument("--input", "-i", required=True, help="Répertoire contenant les images à analyser")
    parser.add_argument("--output", "-o", help="Répertoire où enregistrer les résultats (par défaut: phone_analyzer/output)")
    
    args = parser.parse_args()
    
    results = analyze_directory(args.input, args.output)
    
    print(f"Analyse terminée. Score moyen: {results.get('score_moyen', 0):.2f}/100")
    print(f"Statut global: {results.get('statut_global', 'Inconnu')}")
    print(f"Résultats détaillés enregistrés dans: {args.output or 'phone_analyzer/output'}")