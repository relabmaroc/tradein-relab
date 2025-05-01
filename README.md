# Analyseur de Photos de Téléphones

Cette application Python permet d'analyser la qualité des photos de téléphones pour vérifier leur conformité avant un processus de grading automatique.

## Fonctionnalités

L'application analyse les images selon 5 critères principaux :

1. **Résolution** - Vérifie si l'image atteint une résolution minimale de 1080x1920 pixels
2. **Netteté** - Mesure la netteté de l'image en utilisant la variance de Laplacian
3. **Luminosité** - Vérifie si la luminosité moyenne est dans la plage acceptable (100-200)
4. **Reflets** - Détecte les zones surexposées (pixels > 240) et vérifie qu'elles ne dépassent pas 10% de l'image
5. **Cadrage** - Estime si le téléphone occupe au moins 60% de la surface de l'image

## Installation

L'application nécessite Python 3.6+ et les bibliothèques suivantes :
- OpenCV (opencv-python-headless)
- NumPy
- scikit-image
- imutils
- Pillow (PIL)

Vous pouvez installer les dépendances avec pip :

```bash
pip install opencv-python-headless numpy scikit-image imutils pillow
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

## Structure des fichiers

- `analyze_phone_photos.py` : Script de démarrage rapide
- `phone_analyzer/` : Module principal
  - `main.py` : Point d'entrée de l'application
  - `image_analyzer.py` : Logique d'analyse des images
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

Un rapport complet est également généré avec une synthèse de toutes les analyses.