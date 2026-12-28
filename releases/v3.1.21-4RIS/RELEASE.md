# v3.1.21-4RIS - Fiabilité des shares, historique 24h/7j et santé

- Anti-doublon de shares : anneau de 64 empreintes (job, extranonce2, ntime, nonce, version) ; une share identique n'est plus soumise au pool. Compteur `duplicateSharesAvoided` affiché en rouge dans la carte Shares de l'ExtraBoard.
- Stratum : validation stricte de `mining.notify` (types, longueur du prev_block_hash, branches merkle) avant toute allocation ; job mal formé rejeté proprement. Tests unitaires ajoutés.
- Autotune : distinction erreurs ASIC / erreurs UART. Des erreurs UART seules provoquent un recul sans monter la tension ni marquer la tension comme mauvaise. Dernière action et raison exposées (`autotuneAction`, `autotuneReasonCode`).
- Historique long terme en PSRAM : 24 h (pas de 60 s) et 7 j (pas de 10 min), nouvelle API `GET /api/system/history?range=24h|7d` ; boutons 24H et 7D dans l'ExtraBoard (remis à zéro au redémarrage).
- Journal des événements pool (connexion, bascule secours/principal, pause, reprise, échec) : champ `poolEvents` et carte « Événements du pool ».
- ExtraBoard : carte Santé (score /100 et alertes), export de diagnostic JSON sans données personnelles, bandeau d'état rapide sur mobile, graphiques décimés, heures au format de la langue.
- Robustesse : mutex identify/écran LCD, comparaisons NVS protégées, enregistrement des routes HTTP vérifié (32 handlers max), fuite d'abonnements corrigée sur la page Mise à jour, garde sur le chargement de la police LCD.
- Mise à jour GitHub : cache 30 min des releases (mémoire + localStorage) pour éviter la limite de requêtes de l'API GitHub.
- Page Système : nombres au format de la langue choisie ; corrections NG8102 ; traductions FR/ES/PT des nouveaux libellés.

SHA-256 esp-miner.bin : 024747b33e57a7a360e7bdfeb331342c5793a9187d5c2e13453e86093bf34e33
