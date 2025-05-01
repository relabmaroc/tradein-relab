#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
Script de démarrage rapide pour l'analyse de photos de téléphones
"""

import os
import sys

# Ajouter le répertoire courant au path pour permettre l'importation des modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Exécuter le script principal
from phone_analyzer.main import main

if __name__ == "__main__":
    main()