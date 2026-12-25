# v3.1.14-4RIS - Suivi du registre de delai d'horloge

- ExtraBoard, carte 5 : liste deroulante du registre de delai d'horloge (0x10 ou 0x08), valeur appliquee reellement (`asicClkDelayApplied`), activation Activer/Desactiver, popup de redemarrage Oui/Non.
- Nouvelle rubrique "5 - Suivi des registres de l'ASIC" : statistiques depuis le dernier redemarrage (duree, echantillons, erreurs moyenne/pic, hashrate moyen) et graphique erreurs / hashrate avec reference 1,38 %.
- API : nouveau champ `asicClkDelayApplied`.
- Mesure d'1 h avec 0x08 en cours sur le .37 (resultats dans la prochaine version).

SHA-256 esp-miner.bin : 97F2066BA3E3413AC3BA6F8FF0B3210242F343DB4596416DA165CFEFB817B188
