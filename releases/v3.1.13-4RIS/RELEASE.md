# v3.1.13-4RIS - Piste 5 experimentale (registres ASIC)

- Nouveau reglage opt-in `asicRegTune` (0/1) + `asicClkDelay` (defaut 0x08), BM1370 uniquement. Applique a l'initialisation de l'ASIC : redemarrage requis.
- ExtraBoard, carte 5 : liste Activer/Desactiver, etat affiche, popup "Redemarrer maintenant ? Oui/Non".
- ExtraBoard : carte 6 (rapport de fin de suivi) retiree.
- Test sur le .37 (690 MHz / 1080 mV, autotune actif, 5 min par valeur, un seul passage) :

| Delai d'horloge | GH/s moyen | Erreurs % |
|---|---|---|
| 0x10 (defaut firmware) | 1380 | 2,19 |
| 0x08 | 1407 | 1,38 |
| 0x18 | 778 | 5,78 |
| 0x20 | 1391 | 10,80 |

Mesure courte, bruitee (l'autotune tourne) : gain de 0x08 indicatif, non confirme. Desactive par defaut.

SHA-256 esp-miner.bin : 5994B1DD24903216A12317D6B13EC7F9B51ACB513FABAE688168677E95B052ED
