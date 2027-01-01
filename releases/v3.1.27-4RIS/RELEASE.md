# v3.1.27-4RIS - Flotte : hashrate combiné de tous les appareils

- ExtraBoard : nouvelle section « Flotte · Hashrate combiné » : appareils en ligne, hashrate combiné (instantané et moyenne 1 h), puissance totale, J/TH moyen, temps moyen par bloc et chance par jour / mois / an de la flotte
- Tableau par appareil : nom, IP, fréquence / tension, GH/s, ASIC / VR, puissance, erreurs, version, mode chasse ; lignes en rouge si hors ligne ou trop chaud
- Liste des appareils (IP ou hôte séparés par des virgules) mémorisée dans le navigateur ; le navigateur interroge directement chaque appareil (CORS réseau local déjà autorisé), rafraîchissement toutes les 10 s
- Précision : chaque ASIC tire indépendamment, les chances de la flotte sont celles du hashrate additionné (aucun gain supplémentaire à « fusionner » les machines) ; chaque appareil reçoit son propre extranonce, aucun travail dupliqué
- Aucun changement de firmware côté minage
- Testé sur les 5 appareils : 7,24 TH/s combinés, 112 W, 15,5 J/TH, ~2 344 ans par bloc

SHA-256 esp-miner.bin : 822eb4a36a99e8785684729bddd1fe877e93c0ef44fee6a3b75273670054d6b3