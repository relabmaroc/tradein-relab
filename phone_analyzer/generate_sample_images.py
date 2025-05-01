#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script pour générer des exemples d'images pour tester l'analyseur de photos
"""

import os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import random

def create_directory(directory):
    """Crée un répertoire s'il n'existe pas"""
    if not os.path.exists(directory):
        os.makedirs(directory)
        print(f"Répertoire créé: {directory}")


def generate_phone_image(width, height, file_path, quality_type='good', text=None):
    """
    Génère une image synthétique d'un téléphone
    
    Args:
        width (int): Largeur de l'image
        height (int): Hauteur de l'image
        file_path (str): Chemin pour sauvegarder l'image
        quality_type (str): Type de qualité ('good', 'low_res', 'blurry', 'dark', 'reflections', 'bad_framing')
        text (str): Texte à afficher sur l'image
    """
    # Créer une image vide
    image = np.ones((height, width, 3), dtype=np.uint8) * 240  # Fond légèrement gris
    
    # Paramètres du téléphone
    phone_width = int(width * 0.6)
    phone_height = int(height * 0.8)
    
    # Position du téléphone pour le centrer
    phone_x = (width - phone_width) // 2
    phone_y = (height - phone_height) // 2
    
    # Modifier le cadrage selon le type de qualité
    if quality_type == 'bad_framing':
        phone_width = int(width * 0.3)  # Téléphone trop petit
        phone_height = int(height * 0.4)
        phone_x = int(width * 0.1)  # Décalé vers le coin
        phone_y = int(height * 0.1)
    
    # Dessiner le téléphone
    cv2.rectangle(image, (phone_x, phone_y), (phone_x + phone_width, phone_y + phone_height), (30, 30, 30), -1)
    
    # Dessiner l'écran (légèrement plus petit que le téléphone)
    screen_margin = int(phone_width * 0.05)
    screen_x = phone_x + screen_margin
    screen_y = phone_y + screen_margin
    screen_width = phone_width - 2 * screen_margin
    screen_height = phone_height - 2 * screen_margin
    
    # Couleur de l'écran basée sur le type
    if quality_type == 'dark':
        screen_color = (20, 20, 20)  # Écran sombre
    elif quality_type == 'ecran_blanc':
        screen_color = (255, 255, 255)  # Écran blanc
    else:
        screen_color = (200, 200, 200)  # Écran gris clair
    
    cv2.rectangle(image, (screen_x, screen_y), (screen_x + screen_width, screen_y + screen_height), screen_color, -1)
    
    # Ajouter des reflets si nécessaire
    if quality_type == 'reflections':
        # Plusieurs zones de reflets blancs
        for _ in range(10):
            reflection_size = random.randint(20, 100)
            rx = random.randint(screen_x, screen_x + screen_width - reflection_size)
            ry = random.randint(screen_y, screen_y + screen_height - reflection_size)
            cv2.circle(image, (rx + reflection_size//2, ry + reflection_size//2), 
                      reflection_size//2, (255, 255, 255), -1)
    
    # Ajouter du flou si nécessaire
    if quality_type == 'blurry':
        image = cv2.GaussianBlur(image, (15, 15), 10)
    
    # Ajouter du texte si spécifié
    if text:
        # Conversion en image PIL pour utiliser ImageFont
        pil_image = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
        draw = ImageDraw.Draw(pil_image)
        
        # Définir la taille du texte en fonction de l'image
        font_size = int(width * 0.03)
        try:
            font = ImageFont.truetype("arial.ttf", font_size)
        except IOError:
            # Si arial n'est pas disponible, utiliser une police par défaut
            try:
                font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", font_size)
            except IOError:
                font = ImageFont.load_default()
        
        # Position du texte
        text_width = font_size * len(text) * 0.6  # estimation approximative
        text_x = (width - text_width) // 2
        text_y = height - int(height * 0.1)
        
        # Dessiner le texte
        draw.text((text_x, text_y), text, fill=(0, 0, 0), font=font)
        
        # Reconversion en image OpenCV
        image = cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)
    
    # Ajuster la taille si basse résolution
    if quality_type == 'low_res':
        scale = 0.3  # réduire à 30% de la résolution initiale
        new_width = int(width * scale)
        new_height = int(height * scale)
        image = cv2.resize(image, (new_width, new_height))
        # Puis redimensionner à la taille originale pour simuler une image basse résolution
        image = cv2.resize(image, (width, height))
    
    # Assombrir si nécessaire
    if quality_type == 'dark':
        image = (image * 0.4).astype(np.uint8)  # Réduire la luminosité de 60%
    
    # Enregistrer l'image
    cv2.imwrite(file_path, image)
    print(f"Image générée: {file_path}")


def generate_sample_dataset(output_dir, user_id="u123"):
    """
    Génère un ensemble d'images d'exemple pour tester l'analyseur
    
    Args:
        output_dir (str): Répertoire où sauvegarder les images
        user_id (str): Identifiant utilisateur pour les noms de fichiers
    """
    create_directory(output_dir)
    
    # Types de photos attendus
    photo_types = [
        'ecran_blanc',
        'coque_dos',
        'cote_bas',
        'cote_gauche',
        'cote_droit',
        'cote_haut',
        'audio_etat',
        'connectivite_etat'
    ]
    
    # Créer un jeu d'images de bonne qualité
    for photo_type in photo_types:
        file_path = os.path.join(output_dir, f"{user_id}_{photo_type}.jpg")
        generate_phone_image(1920, 2560, file_path, 'good', f"Photo {photo_type}")
    
    # Créer quelques images avec des problèmes spécifiques
    problems = {
        'low_res': 'basse_resolution',
        'blurry': 'flou',
        'dark': 'sombre',
        'reflections': 'reflets',
        'bad_framing': 'mauvais_cadrage'
    }
    
    for problem_type, problem_name in problems.items():
        file_path = os.path.join(output_dir, f"{user_id}_{problem_name}.jpg")
        generate_phone_image(1920, 2560, file_path, problem_type, f"Problème: {problem_name}")


if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Générateur d'images d'exemple pour l'analyseur de téléphones")
    parser.add_argument("--output", "-o", default=os.path.join("phone_analyzer", "input"),
                       help="Répertoire où sauvegarder les images d'exemple")
    parser.add_argument("--user-id", "-u", default="u123",
                       help="Identifiant utilisateur pour les noms de fichiers")
    
    args = parser.parse_args()
    
    generate_sample_dataset(args.output, args.user_id)
    print(f"Ensemble d'images d'exemple généré dans {args.output}")