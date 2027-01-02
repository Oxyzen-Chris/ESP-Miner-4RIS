# v3.1.28-4RIS - Flotte : scan automatique du réseau local

- ExtraBoard > Flotte : détection automatique des mineurs du réseau local (sous-réseau /24, comme la page Swarm), au premier affichage dans un navigateur
- Bouton « Scanner le réseau » pour relancer la détection ; les appareils trouvés sont ajoutés à la liste (triée, mémorisée dans le navigateur)
- Les mineurs non 4RIS (ex. Napoleon3, Quantum en v1.1.3) sont inclus : le hashrate combiné passe à ~16,9 TH/s sur 7 appareils
- Si la page est ouverte par un nom d'hôte, le sous-réseau est déduit de l'IP de l'appareil
- Traductions FR/ES/PT ; aucun changement de firmware côté minage
- Testé : 7/7 appareils trouvés, 67 tests unitaires OK, déployé sur .41 .40 .37 .35 .38

SHA-256 esp-miner.bin : 6d5f51192d6f72b9ecb030b4f8e280d5f9e96f9400b4db6720c8f4b573ec4f26
