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

# Étape 2: Télécharger une image pour test via la route d'analyse screen-off
echo -e "\n\nTéléchargement d'une image de test..."
curl -b cookies.txt \
  -F "photo=@$TEST_IMAGE" \
  $API_URL/api/analyze/screen-off > uploaded_image.json

echo -e "\nImage téléchargée et analysée avec /api/analyze/screen-off"
cat uploaded_image.json | jq .

sleep 1

# Étape 3: Utilisons l'image de test directement
echo -e "\n\nTest de l'analyse Gemini avec image de test..."
curl -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"filePath\":\"$TEST_IMAGE\", \"partType\":\"screen\"}" \
  $API_URL/api/gemini-analyze > gemini_result.json

echo -e "\nRésultat de l'analyse Gemini:"
cat gemini_result.json | jq .

echo -e "\n\nTest terminé."
