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

# Étape 2: Tester l'endpoint d'analyse d'écran éteint avec le cookie de session
echo -e "\n\nTest de l'analyse d'écran éteint..."
curl -v -b cookies.txt \
  -F "photo=@$TEST_IMAGE" \
  $API_URL/api/analyze/screen-off

echo -e "\n\nTest terminé."
