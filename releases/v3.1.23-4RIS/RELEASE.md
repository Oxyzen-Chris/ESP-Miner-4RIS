# v3.1.23-4RIS - Marge thermique chasse, robustesse et vue flotte

- Mode chasse : limite ASIC réglable de 60 à 66 °C (62 °C par défaut, limite dure +4 °C), clé NVS `at_htemp` / API `autotuneHuntTemp`. Le .41 tient 750 MHz (1508 GH/s sur 1 h, 15,4 J/TH, ASIC 60 °C)
- Redémarrage ASIC : nouvelles tentatives avec attente croissante (30 s à 10 min) si l'ASIC ne repart pas après une pause ou une surchauffe ; compteur `asicRestartFailures`
- Serveur HTTP : lecture complète des corps de requête reçus en plusieurs morceaux (PATCH système, pools, boot, thème)
- Remise à zéro d'extranonce2 atomique entre les tâches Stratum et la création des jobs
- Swarm : vue de la flotte (part de hashrate, mesuré/théorique, J/TH, ASIC/VR, mode chasse, score de santé, chances de bloc)
- Enhanced dashboard : graphiques « hashrate effectif vs théorique » et « température vs fréquence », sélecteur de limite ASIC chasse, alerte si les statistiques sont indisponibles
- Interface plus légère : classement rafraîchi toutes les 30 s (en pause si onglet masqué), plus de double requête initiale, journal et historique bornés
- Menus déroulants lisibles (couleurs du thème au lieu de texte blanc sur fond blanc)

SHA-256 esp-miner.bin : d258a5fac41057a98a360b769ac0be9f92fbc1c4daec056782f7c1ae3cc2da09
