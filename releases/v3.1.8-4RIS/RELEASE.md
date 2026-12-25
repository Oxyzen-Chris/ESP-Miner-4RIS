# v3.1.8-4RIS - ExtraBoard, i18n, Greetings, Système

SHA-256 esp-miner.bin : 683995E5A4E3600A61763749362977403DEE0463108630C94FB5B22F0EC1DF6B
Installée sur le .37 (25/12/2026). Base : v3.1.7-4RIS (retour possible).

## Demande
Carte Pool d'ExtraBoard (difficulté, connecté depuis, rejetées, ping, perte, crayon vers /pool), renommage EnhancedDashBoard en ExtraBoard, panneau Aperçu dans Système (redémarrage), page Greetings (don BTC), sélecteur de langue FR/EN/US/ES/PT (topbar + Theme).

## Détails
- Firmware : champ API poolConnectedSeconds.
- Pas de bouton Arrêt : l'ESP32 n'a pas d'extinction sûre (VR/ASIC/ventilateur) ; la pause du minage existe déjà.
- Don : lien bitcoin: (MetaMask ne gère pas Bitcoin) + bouton Copier.
- Perte % = approximation (shares en attente) ; le firmware ne mesure pas la perte de paquets.
- Langue stockée dans le navigateur ; textes longs absents du dictionnaire restent en anglais.
