# Analyseur de Photos de Téléphones

Cette application Python permet d'analyser la qualité des photos de téléphones pour vérifier leur conformité avant un processus de grading automatique.

## Fonctionnalités

L'application analyse les images selon 5 critères principaux :

1. **Résolution** - Vérifie si l'image atteint une résolution minimale de 1080x1920 pixels
2. **Netteté** - Mesure la netteté de l'image en utilisant la variance de Laplacian
3. **Luminosité** - Vérifie si la luminosité moyenne est dans la plage acceptable (100-200)
4. **Reflets** - Détecte les zones surexposées (pixels > 240) et vérifie qu'elles ne dépassent pas 10% de l'image
5. **Cadrage** - Estime si le téléphone occupe au moins 60% de la surface de l'image

### Analyse par Intelligence Artificielle (OpenAI)

En plus de l'analyse technique, l'application peut utiliser l'API OpenAI (GPT-4) pour analyser chaque image et fournir :

- Une évaluation détaillée de l'état du téléphone
- La détection de défauts (rayures, bosses, fissures)
- Des observations sur les problèmes potentiels
- Une analyse de la qualité de l'image

Pour utiliser cette fonctionnalité, vous devez disposer d'une clé API OpenAI et activer l'option `--use-ai`.

## Installation

L'application nécessite Python 3.6+ et les bibliothèques suivantes :
- OpenCV (opencv-python-headless)
- NumPy
- scikit-image
- imutils
- Pillow (PIL)
- OpenAI (pour l'analyse AI)

Vous pouvez installer les dépendances avec pip :

```bash
# Pour l'analyse d'image de base
pip install opencv-python-headless numpy scikit-image imutils pillow

# Pour l'analyse avec intelligence artificielle (optionnel)
pip install openai
```

## Utilisation

### Méthode simple

```bash
python analyze_phone_photos.py --input CHEMIN_ENTREE --output CHEMIN_SORTIE
```

### Générer des exemples

Pour tester l'application avec des images d'exemple générées automatiquement :

```bash
python analyze_phone_photos.py --generate-samples
```

### Options

- `--input`, `-i` : Répertoire contenant les images à analyser (par défaut: phone_analyzer/input)
- `--output`, `-o` : Répertoire où enregistrer les résultats (par défaut: phone_analyzer/output)
- `--generate-samples`, `-g` : Générer des images d'exemple et les analyser
- `--use-ai`, `-a` : Utiliser l'API OpenAI pour analyser les images avec ChatGPT
- `--api-key`, `-k` : Clé API OpenAI (si non définie dans la variable d'environnement OPENAI_API_KEY)

## Structure des fichiers

- `analyze_phone_photos.py` : Script de démarrage rapide
- `phone_analyzer/` : Module principal
  - `main.py` : Point d'entrée de l'application
  - `image_analyzer.py` : Logique d'analyse des images
  - `ai_analyzer.py` : Module d'analyse avec l'API OpenAI
  - `generate_sample_images.py` : Générateur d'images d'exemple
  - `input/` : Répertoire par défaut pour les images à analyser
  - `output/` : Répertoire par défaut pour les résultats d'analyse
  - `logs/` : Répertoire pour les journaux d'exécution

## Format des noms de fichiers

L'application attend des fichiers d'image nommés selon le format :
```
userID_type.jpg
```

Par exemple :
- `u123_ecran_blanc.jpg`
- `u123_coque_dos.jpg`
- `u123_cote_bas.jpg`

## Format de sortie

Pour chaque image analysée, l'application génère un fichier JSON contenant :
- Le nom du fichier
- Les résultats d'analyse pour chaque critère (OK ou Problème)
- Un score global sur 100
- Un message de feedback détaillé

Si l'option d'analyse AI est activée (`--use-ai`), le JSON contiendra également :
- Une section `ai_analysis` avec l'analyse détaillée de l'image par GPT-4
- Une évaluation complète de l'état du téléphone
- Des informations précises sur les défauts détectés

Un rapport complet est également généré avec une synthèse de toutes les analyses.