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
    parser.add_argument("--use-ai", "-a", action="store_true",
                      help="Utiliser l'API OpenAI pour analyser les images")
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
    
    # Si l'option --use-ai est activée mais pas de clé API
    if args.use_ai and not args.api_key and not os.environ.get("OPENAI_API_KEY"):
        print("Attention: L'option --use-ai est activée mais aucune clé API OpenAI n'a été fournie.")
        print("Vous pouvez définir la variable d'environnement OPENAI_API_KEY ou utiliser l'option --api-key.")
        user_input = input("Voulez-vous continuer sans analyse AI? (o/n): ")
        if user_input.lower() != 'o' and user_input.lower() != 'oui':
            print("Annulation de l'analyse.")
            sys.exit(0)
        args.use_ai = False
    
    # Analyser les images
    results = analyze_directory(
        args.input,
        args.output,
        use_ai=args.use_ai,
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