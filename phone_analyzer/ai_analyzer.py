#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Module pour l'analyse d'images via l'API OpenAI
Ce module utilise GPT-4 Vision pour analyser des images de téléphones
"""

import os
import base64
import json
import logging
from openai import OpenAI
from datetime import datetime

# Configuration du logging
logger = logging.getLogger('phone_analyzer.ai_analyzer')

class AIImageAnalyzer:
    """
    Classe pour analyser les images de téléphones avec l'API OpenAI
    """
    
    def __init__(self, api_key=None):
        """
        Initialise l'analyseur d'images avec l'API OpenAI
        
        Args:
            api_key (str, optional): Clé API OpenAI. Si non fournie, cherche OPENAI_API_KEY dans les variables d'environnement
        """
        # Utiliser la clé API fournie ou récupérer celle des variables d'environnement
        self.api_key = api_key or os.environ.get("OPENAI_API_KEY")
        
        if not self.api_key:
            logger.warning("Aucune clé API OpenAI trouvée. L'analyse AI ne sera pas disponible.")
            self.client = None
        else:
            # Initialiser le client OpenAI
            self.client = OpenAI(api_key=self.api_key)
            logger.info("Client OpenAI initialisé avec succès")
    
    def is_available(self):
        """Vérifie si l'analyse AI est disponible"""
        return self.client is not None
    
    def _encode_image(self, image_path):
        """
        Convertit une image en base64 pour l'API OpenAI
        
        Args:
            image_path (str): Chemin vers l'image à encoder
            
        Returns:
            str: Image encodée en base64
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image non trouvée: {image_path}")
            
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode('utf-8')
    
    def analyze_image(self, image_path, phone_type):
        """
        Analyse une image avec GPT-4 Vision
        
        Args:
            image_path (str): Chemin vers l'image à analyser
            phone_type (str): Type d'image de téléphone (écran, coque, etc.)
            
        Returns:
            dict: Résultat de l'analyse AI
        """
        if not self.is_available():
            logger.error("L'analyse AI n'est pas disponible (clé API manquante)")
            return {
                "error": "Clé API OpenAI non configurée",
                "ai_analysis": None
            }
        
        try:
            # Encoder l'image
            base64_image = self._encode_image(image_path)
            
            # Définir le prompt en fonction du type d'image
            prompt = self._create_prompt_for_type(phone_type)
            
            # le modèle le plus récent est "gpt-4o" qui a été publié le 13 mai 2024. Ne pas changer ceci sauf si demandé explicitement par l'utilisateur
            response = self.client.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {
                        "role": "system",
                        "content": "Tu es un expert en analyse visuelle de qualité d'appareils électroniques. "
                                  "Ton rôle est d'analyser des photos de téléphones pour détecter les défauts, "
                                  "évaluer la qualité d'image, et fournir une évaluation objective de l'état "
                                  "du dispositif. Concentre-toi sur l'état physique (rayures, bosses, fissures), "
                                  "la fonctionnalité apparente, et tout signe de dommage. Sois précis et détaillé "
                                  "dans ton analyse."
                    },
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "text", 
                                "text": prompt
                            },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{base64_image}"
                                }
                            }
                        ]
                    }
                ],
                max_tokens=800
            )
            
            # Extraire et retourner la réponse
            ai_analysis = response.choices[0].message.content
            
            # Journal pour le suivi
            logger.info(f"Analyse AI réussie pour {image_path}")
            
            # Essayer de structurer la réponse au format JSON
            try:
                # Si la réponse est déjà au format JSON, la parser directement
                if ai_analysis.strip().startswith('{') and ai_analysis.strip().endswith('}'):
                    structured_result = json.loads(ai_analysis)
                else:
                    # Sinon, créer une structure simple
                    structured_result = {
                        "analysis": ai_analysis,
                        "type": phone_type,
                        "timestamp": datetime.now().isoformat()
                    }
            except json.JSONDecodeError:
                # En cas d'échec du parsing JSON, retourner le texte brut
                structured_result = {
                    "analysis": ai_analysis,
                    "type": phone_type,
                    "timestamp": datetime.now().isoformat()
                }
            
            return {
                "ai_analysis": structured_result
            }
            
        except Exception as e:
            logger.exception(f"Erreur lors de l'analyse AI de {image_path}: {str(e)}")
            return {
                "error": f"Erreur lors de l'analyse: {str(e)}",
                "ai_analysis": None
            }
    
    def _create_prompt_for_type(self, phone_type):
        """
        Crée un prompt spécifique en fonction du type d'image
        
        Args:
            phone_type (str): Type d'image de téléphone
            
        Returns:
            str: Prompt adapté au type d'image
        """
        base_prompt = "Analyse cette photo de téléphone et fournis une évaluation détaillée de l'état. "
        
        type_prompts = {
            "ecran_blanc": base_prompt + "Cette image montre l'écran du téléphone allumé sur fond blanc. "
                          "Vérifie s'il y a des pixels morts, des rayures, des fissures, ou des zones tactiles "
                          "visiblement endommagées. Évalue la clarté et l'uniformité de l'affichage.",
            
            "coque_dos": base_prompt + "Cette image montre la coque arrière du téléphone. "
                        "Vérifie l'état général, les rayures, les bosses, les éclats, la décoloration "
                        "ou tout autre dommage visible. Examine également l'état des caméras arrière.",
            
            "cote_bas": base_prompt + "Cette image montre le bord inférieur du téléphone. "
                      "Examine l'état du port de charge, des haut-parleurs et des microphones. "
                      "Vérifie s'il y a des signes d'usure, d'oxydation ou de dommages.",
            
            "cote_gauche": base_prompt + "Cette image montre le côté gauche du téléphone. "
                         "Examine l'état des boutons, des ports ou des tiroirs SIM de ce côté. "
                         "Vérifie s'il y a des dommages, de l'usure ou des éléments manquants.",
            
            "cote_droit": base_prompt + "Cette image montre le côté droit du téléphone. "
                        "Examine l'état des boutons (comme volume et alimentation). "
                        "Vérifie s'il y a des dommages, de l'usure ou des éléments manquants.",
            
            "cote_haut": base_prompt + "Cette image montre le bord supérieur du téléphone. "
                       "Examine l'état des ports, microphones ou autres éléments présents. "
                       "Vérifie s'il y a des dommages, de l'usure ou des parties manquantes.",
            
            "audio_etat": base_prompt + "Cette image est liée au test audio du téléphone. "
                        "Examine visuellement les haut-parleurs, les microphones et tout autre "
                        "élément lié à l'audio qui est visible. Évalue leur état apparent.",
            
            "connectivite_etat": base_prompt + "Cette image est liée à la connectivité du téléphone. "
                               "Examine les antennes visibles, les ports, et tout autre élément "
                               "lié à la connectivité (Wi-Fi, Bluetooth, cellulaire). Évalue leur état."
        }
        
        # Retourner le prompt spécifique ou le prompt par défaut
        return type_prompts.get(phone_type, base_prompt + f"C'est une image de type '{phone_type}'. Analyse l'état général et les défauts visibles.")

    def analyze_multiple_images(self, image_paths_with_types):
        """
        Analyse plusieurs images en séquence
        
        Args:
            image_paths_with_types (list): Liste de tuples (chemin_image, type_image)
            
        Returns:
            dict: Résultats d'analyse pour toutes les images
        """
        results = {}
        
        for image_path, phone_type in image_paths_with_types:
            file_name = os.path.basename(image_path)
            logger.info(f"Analyse de l'image {file_name} de type {phone_type}")
            
            results[file_name] = self.analyze_image(image_path, phone_type)
        
        return results


def parse_image_type_from_filename(filename):
    """
    Extrait le type d'image à partir du nom de fichier
    
    Args:
        filename (str): Nom du fichier (ex: u123_ecran_blanc.jpg)
        
    Returns:
        str: Type d'image extrait
    """
    # Enlever l'extension
    base_name = os.path.splitext(os.path.basename(filename))[0]
    
    # Diviser par '_' et prendre les éléments après le premier (userID)
    parts = base_name.split('_')
    if len(parts) < 2:
        return "unknown"
    
    # Si le format est simple (u123_type.jpg)
    if len(parts) == 2:
        return parts[1]
    
    # Si le format est plus complexe (u123_type1_type2.jpg), joindre les parties après userID
    return "_".join(parts[1:])


# Fonction principale pour une utilisation en ligne de commande
def main():
    """Fonction principale pour l'utilisation en ligne de commande"""
    import argparse
    
    parser = argparse.ArgumentParser(description="Analyseur d'images AI pour téléphones")
    parser.add_argument("--image", "-i", required=True, help="Chemin vers l'image à analyser")
    parser.add_argument("--type", "-t", help="Type d'image (écran, coque, etc.)")
    parser.add_argument("--output", "-o", help="Fichier de sortie JSON (optionnel)")
    parser.add_argument("--api-key", "-k", help="Clé API OpenAI (si non définie dans OPENAI_API_KEY)")
    
    args = parser.parse_args()
    
    # Configurer le logging
    logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
    
    # Déterminer le type d'image
    image_type = args.type
    if not image_type:
        image_type = parse_image_type_from_filename(args.image)
        logging.info(f"Type d'image déterminé automatiquement: {image_type}")
    
    # Créer l'analyseur
    analyzer = AIImageAnalyzer(api_key=args.api_key)
    
    if not analyzer.is_available():
        logging.error("Clé API OpenAI requise. Définissez OPENAI_API_KEY ou utilisez --api-key")
        return
    
    # Analyser l'image
    result = analyzer.analyze_image(args.image, image_type)
    
    # Afficher le résultat
    if args.output:
        with open(args.output, 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=2, ensure_ascii=False)
        logging.info(f"Résultat enregistré dans {args.output}")
    else:
        print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()