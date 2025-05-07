#!/bin/bash

# Variables
API_URL="http://localhost:5000"
TEST_IMAGE="./test_images/test_screen.jpg"

# Étape 1: Se connecter pour obtenir un cookie d'authentification
echo "Connexion à l'API..."
curl -c cookies.txt -X POST \
  -H "Content-Type: application/json" \
  -d '{"username":"client","password":"password123"}' \
  $API_URL/api/auth/login

sleep 1

# Étape 2: Télécharger l'image pour test
echo -e "\n\nTéléchargement de l'image pour la tester..."
curl -b cookies.txt \
  -F "photo=@$TEST_IMAGE" \
  $API_URL/api/analyze/screen-off > result.json

# Récupérer le nom du fichier téléchargé
FILENAME=$(cat result.json | grep -o '"filename":"[^"]*"' | cut -d'"' -f4)
echo "Nom du fichier téléchargé: $FILENAME"

# Étape 3: Tester l'endpoint d'analyse Gemini
echo -e "\n\nTest de l'analyse Gemini..."
curl -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"filePath\":\"/tmp/tradein-uploads/$FILENAME\", \"partType\":\"screen\"}" \
  $API_URL/api/gemini-analyze

echo -e "\n\nTest terminé."
