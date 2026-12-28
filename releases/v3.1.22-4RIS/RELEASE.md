# v3.1.22-4RIS - Mode chasse au bloc et robustesse

- **Mode chasse au bloc** (autotune) : plafond configurable 690–800 MHz (défaut 750), limites douces 60 °C / VR 82 °C / 28 W, limite J/TH ignorée. Testé sur le .41 : 745 MHz / 1120 mV, ~+5 % de hashrate mesuré, 0 résultat périmé.
- Carte « Chances de bloc » et carte « Mode chasse » dans le tableau de bord avancé ; ligne « Résultats de job périmés » dans la carte Shares.
- Nouveaux compteurs API : asicJobResults, invalidJobResults, lowDiffResults, autotuneHunt, autotuneHuntMaxFreq.
- Sécurité Stratum V2 : rejet d'un extranonce_size nul ou > 32 octets (dépassement de tampon évité).
- Coinbase : validation stricte des longueurs hex ; un job invalide est ignoré au lieu d'être envoyé à l'ASIC.
- File de travail : destructeur par élément (pas de fuite ni de mauvaise libération lors d'un changement de protocole).
- UI : nettoyage des abonnements (Pool, Paramètres), wss:// en HTTPS, debounce du graphique de l'accueil, ordre des réponses du flux live, Chart.js allégé, validation du localStorage, alerte « bloc trouvé » accessible (aria-live).

SHA-256 esp-miner.bin : 19c739b7867270eec8c62f50ed89cf84f8c5d611d3b27e3bef97a347d76acd2a
