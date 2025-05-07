#!/bin/bash

# Script de test pour l'API d'analyse simplifiée du bas du téléphone

# Utilisez une image de test existante
TEST_IMAGE="test_images/bottom/bottom_test1.jpg"

# Si l'image de test n'existe pas, sortir avec erreur
if [ ! -f "$TEST_IMAGE" ]; then
  echo "Erreur: L'image de test $TEST_IMAGE n'existe pas."
  exit 1
fi

# Faire la requête à l'API
echo "Test de l'analyse simplifiée du bas avec l'image: $TEST_IMAGE"
curl -X POST http://localhost:5000/api/bottom-grade \
  -H "Content-Type: application/json" \
  -d "{\"filePath\": \"$TEST_IMAGE\"}" | jq

echo "Test terminé"