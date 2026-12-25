# Releases 4RIS

Chaque dossier contient le binaire OTA `esp-miner.bin`. Le détail complet est dans `CHANGELOG_4RIS.md` et, pour les nouvelles versions, dans `RELEASE.md` du dossier.

| Version | Résumé | Statut | SHA-256 de `esp-miner.bin` |
|---|---|---|---|
| v3.1.2-4RIS | Autotune, base de référence (+20 % de hashrate : 1016 → 1219 GH/s à 600 MHz) | validée (9 h+) | `7AFE498ADCA58722A86D98A5E8FB310381EB6F1A86AC08D98A19D78B6AB65DF4` |
| v3.1.3-4RIS | Plafond 690 MHz et ventilateur automatique (~1392 GH/s, +14 %) | suivi 24 h en cours sur le .41 | `886F6FBDCC120A6862686A8F6CC4504748A8E2D960CBC0C40692BABF8E110D45` |
| v3.1.4-4RIS | Descente de tension (−2 W, −2,4 °C sur le .40) | intermédiaire (incluse dans v3.1.5) | `91F85E4EE8936CFE6B38176F6486B3A2C7EB5B2F0AD9501BC881254B878DF125` |
| v3.1.5-4RIS | Mémoire des tensions, pas de 10 MHz, recalage 6 h | suivi 24 h en cours sur le .40 | `1CD4E75BF2138D5BDE2C907C9C4AA44A25785F2AACD6BE5E86495D1B9E57B1EB` |
| v3.1.6-4RIS | Ventilateur adaptatif, mémoire des échecs, plafond et J/TH par appareil | en test sur le .37 | `0114DAF78627D1B8C5B58C9D21C1FFD98DE28D635677ECD97AAE8A400D535553` |
| v3.1.7-4RIS | Interface : EnhancedDashBoard, logo 4RiS, courbes/statistiques autotune, sélecteur de tableau de bord | en test sur le .37 | `5D7C53B3C37E6C980A2D12D01DAE69D05537F88BE917D32AACDC78C2D6E9F640` |

Appareils : .41 = suivi long terme, .40 = suivi v3.1.5, .37 = développement.
Les binaires sont à publier (GitHub Releases) plutôt qu'à committer dans le dépôt, sauf choix contraire.

- v3.1.8-4RIS : ExtraBoard, i18n, Greetings, panneau Système (interface uniquement).

- v3.1.9-4RIS : correctif axe temps des graphiques ExtraBoard (interface uniquement).
