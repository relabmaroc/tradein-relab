#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script principal pour l'analyse de photos de téléphones
"""

import os
import sys
import argparse
import json
from phone_analyzer.image_analyzer import analyze_directory


def main():
    """Fonction principale"""
    parser = argparse.ArgumentParser(description="Analyseur de photos de téléphones")
    parser.add_argument("--input", "-i", help="Répertoire contenant les images à analyser")
    parser.add_argument("--output", "-o", help="Répertoire où enregistrer les résultats")
    parser.add_argument("--generate-samples", "-g", action="store_true", 
                      help="Générer des images d'exemple et les analyser")
    parser.add_argument("--api-key", "-k", help="Clé API OpenAI (si non définie dans OPENAI_API_KEY)")
    
    args = parser.parse_args()
    
    # Définir les chemins par défaut
    if not args.input:
        args.input = os.path.join("phone_analyzer", "input")
    
    if not args.output:
        args.output = os.path.join("phone_analyzer", "output")
    
    # Générer des exemples si demandé
    if args.generate_samples:
        from phone_analyzer.generate_sample_images import generate_sample_dataset
        generate_sample_dataset(args.input)
    
    # Vérifier si le répertoire d'entrée existe
    if not os.path.exists(args.input):
        print(f"Erreur: Le répertoire d'entrée '{args.input}' n'existe pas.")
        sys.exit(1)
    
    # Vérifier si une clé API OpenAI est disponible
    if not args.api_key and not os.environ.get("OPENAI_API_KEY"):
        print("Erreur: Une clé API OpenAI est requise pour l'analyse des images.")
        print("Vous pouvez définir la variable d'environnement OPENAI_API_KEY ou utiliser l'option --api-key.")
        sys.exit(1)
    
    # Analyser les images (l'analyse AI est maintenant obligatoire)
    results = analyze_directory(
        args.input,
        args.output,
        use_ai=True,  # Toujours utiliser l'AI
        openai_api_key=args.api_key
    )
    
    # Afficher un résumé des résultats
    print("\n=== Résumé de l'analyse ===")
    print(f"Nombre d'images analysées: {results.get('nombre_images', 0)}")
    print(f"Score moyen: {results.get('score_moyen', 0):.2f}/100")
    print(f"Statut global: {results.get('statut_global', 'Inconnu')}")
    
    # Afficher les détails de chaque image
    print("\n=== Détails par image ===")
    for result in results.get("resultats_detailles", []):
        print(f"\nFichier: {result.get('nom_fichier', 'Inconnu')}")
        print(f"Score: {result.get('score', 0):.2f}/100")
        
        # Afficher les résultats par critère
        for critere, statut in result.get("resultats", {}).items():
            print(f"  {critere}: {statut}")
        
        # Afficher le feedback
        print(f"Feedback: {result.get('feedback', 'Aucun')}")
    
    print(f"\nLes résultats détaillés ont été enregistrés dans: {args.output}")
    print(f"Rapport complet: {os.path.join(args.output, 'rapport_complet.json')}")


if __name__ == "__main__":
    main()