# v3.1.26-4RIS - Référence stable, chasse à 775 MHz, plafond manuel 900 MHz

- Mémoire de configuration stable (NVS at_ref, champ API autotuneRef) : meilleur point ayant tourné proprement 3 fenêtres d'affilée (~9 min : erreurs <= 1 %, aucune limite douce atteinte) ; fréquence, tension, températures ASIC/VR, puissance, hashrate, J/TH, date
- ExtraBoard : carte "Référence stable" avec bouton "Revenir à la référence" (applique fréquence et tension et plafonne la chasse à cette fréquence)
- Mode chasse : la recherche de sous-tension n'est plus faite au démarrage ; l'appareil monte d'abord en fréquence, la recherche de sous-tension se fait au plafond (re-tune périodique existant)
- Plafond de chasse par défaut 775 MHz (bon compromis validé sur le .38 : 1,6 TH/s, 0 % d'erreurs, ASIC ~63 °C) ; réglable jusqu'à 900 MHz à la main (liste/champ ExtraBoard), tension max chasse 1250 mV, limites de puissance chasse 32/35 W
- Au-delà de 775-785 MHz le .38 (Kryonaut + Noctua NF-A4x20) perd du hashrate réel : 800 MHz = 4 % d'erreurs et VR 81 °C
- L'affichage de la carte Autotune montre le plafond de chasse quand la chasse est active
- Corrections : message de limite du plafond traduit (690-900 MHz)

SHA-256 esp-miner.bin : d27908d40170877dfb1450e84549053c04b88f499cccbd8709477223de8c4904
## Détail de la version

- Plafond de chasse : 775 MHz par défaut et appliqué aux 5 appareils ; le champ de l'ExtraBoard accepte toujours jusqu'à 900 MHz
- Montée avant sous-tension : en mode chasse, l'appareil monte d'abord en fréquence ; la recherche de sous-tension se fait ensuite au plafond
- Référence stable en mémoire : le firmware enregistre dans l'appareil le meilleur point ayant tourné proprement environ 9 minutes (erreurs <= 1 %, aucune limite douce atteinte) : fréquence, tension, températures ASIC et VR, puissance, hashrate, J/TH et date ; elle survit aux redémarrages
- Nouvelle carte ExtraBoard « Référence stable » avec le bouton « Revenir à la référence » : applique la fréquence et la tension enregistrées et plafonne la chasse à cette fréquence
- Autres changements : limite ASIC de chasse inchangée par défaut ; le 775 MHz du .38 se remplit tout seul après ~9 min propres ; traductions, API et documentation mises à jour
- Les 5 appareils (.41, .40, .37, .35, .38) sont passés en mode chasse

## État des machines juste après le déploiement

| Machine | Fréquence / tension | Hashrate | ASIC |
|---------|---------------------|----------|---------|
| .38 | 775 MHz / 1150 mV | 1572 GH/s | 63,8 °C |
| .41 | 750 MHz / 1120 mV | 1471 GH/s | 61,1 °C |
| .37 | 710 MHz / 1090 mV | 1444 GH/s | 61,1 °C |
| .35 | 720 MHz / 1140 mV | 1084 GH/s | 59,8 °C |
| .40 | 685 MHz / 1130 mV | 1312 GH/s | 58,9 °C |