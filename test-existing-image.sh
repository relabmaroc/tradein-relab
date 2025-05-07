#!/bin/bash

# Variables
API_URL="http://localhost:5000"
EXISTING_IMAGE="/tmp/tradein-uploads/59823d31-fab9-4f5a-8df1-6bbbf7d1dd27.jpeg"

# Étape 1: Se connecter pour obtenir un cookie d'authentification
echo "Connexion à l'API..."
curl -c cookies.txt -X POST \
  -H "Content-Type: application/json" \
  -d '{"username":"client","password":"password123"}' \
  $API_URL/api/auth/login

sleep 1

# Étape 2: Tester l'endpoint d'analyse Gemini avec l'image existante
echo -e "\n\nTest de l'analyse Gemini avec image existante..."
curl -b cookies.txt \
  -H "Content-Type: application/json" \
  -d "{\"filePath\":\"$EXISTING_IMAGE\", \"partType\":\"screen\"}" \
  $API_URL/api/gemini-analyze

echo -e "\n\nTest terminé."
