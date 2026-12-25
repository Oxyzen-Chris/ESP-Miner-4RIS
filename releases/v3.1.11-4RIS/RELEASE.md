# v3.1.11-4RIS — pistes 7 et 8

- Piste 7 : équilibre des 4 domaines de hash (`domainBalance`, `weakDomain`). Un équilibre moyen < 0,70 sur la fenêtre rend le point instable. Limite : une seule PLL et un seul Vcore, donc pas de réglage fréquence/tension par domaine.
- Piste 8 : modèle thermique (pente °C/min sur 6–10 min, prédiction à +10 min : `tempTrendCPerMin`, `tempPredicted10m`). Bloque la montée si la pente est positive et la prédiction dépasse 58 °C. Repli anticipé si prédiction ≥ 63 °C, ventilateur ≥ 95 %, au plus une fois / 20 min (`thermalBackoffs`). Pas de capteur ambiant : aucune estimation inventée.
- SHA-256 : `46B58690A13FCB355FD1F4054AB3955CD830103A4BB5AAACB4635FD11D61888F`
- Testé sur le .37 (600 MHz / 1090 mV) : équilibre 0,90 (domaine faible n°3), pente 0, prédiction 54,8 °C, 0 repli, erreurs 0 %, 1265 GH/s. Difficulté auto : 1024 appliquée par le pool.
