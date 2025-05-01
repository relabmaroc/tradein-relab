#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script de démarrage rapide pour l'analyse de photos de téléphones
"""

import os
import sys

# Ajouter le répertoire courant au path pour permettre l'importation des modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Vérifier si une clé API OpenAI est disponible
if not os.environ.get("OPENAI_API_KEY"):
    print("\n⚠️  ATTENTION: Variable d'environnement OPENAI_API_KEY non définie")
    print("L'analyse AI est obligatoire et nécessite une clé API OpenAI.")
    print("Vous pouvez spécifier une clé via l'option --api-key ou définir la variable d'environnement.")
    print("Exemple: export OPENAI_API_KEY=votre-clé-api-openai\n")

# Exécuter le script principal
from phone_analyzer.main import main

if __name__ == "__main__":
    main()