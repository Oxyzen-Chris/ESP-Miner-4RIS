# v3.1.6-4RIS — pistes simples 1, 2, 3

- **Date** : 25/12/2026
- **Base** : v3.1.5-4RIS (ESP-Miner, Bitaxe Gamma, BM1370, ESP-IDF v6.0.2)
- **Appareil de développement** : 192.168.1.37 (Gamma 602, MAC E4:B0:63:BB:BF:A0, IDF d'origine v5.5.3)
- **Statut** : en test (quelques minutes seulement au moment de la rédaction). Ne pas la classer « meilleure release » avant les résultats du suivi.

## Fichier et intégrité

| Fichier | Taille | SHA-256 |
|---|---|---|
| `esp-miner.bin` (mise à jour OTA) | 2 720 080 octets | `0114DAF78627D1B8C5B58C9D21C1FFD98DE28D635677ECD97AAE8A400D535553` |

## Contenu de la release

1. **Ventilateur adaptatif** (`main/tasks/fan_controller_task.c`)
   - Si la sortie du PID reste ≥ 95 % pendant 10 min et que la température ASIC est à moins de 3 °C au-dessus de la consigne, la consigne est relâchée de 1 °C.
   - Maximum +3 °C, jamais au-dessus de 57 °C. Retour à la consigne de base si `temptarget` change.
   - Motif : le .40 sature à 99 % avec 56 °C pour une consigne de 55 °C inatteignable.
   - Nouveau champ API en lecture : `fanSetpointEff`.
2. **Mémoire des échecs de tension** (`main/tasks/autotune.c`)
   - Nouvelle clé NVS `at_vfail` (`fréquence:tension`, tension la plus basse ayant échoué la descente, par pas de 5 MHz).
   - La descente de tension ne retente pas ces valeurs après un redémarrage.
   - Le recalage périodique de 6 h efface l'entrée de la fréquence au plafond pour retenter (vieillissement, température).
3. **Plafond de fréquence et limite J/TH par appareil**
   - Nouvelles clés NVS modifiables par `PATCH /api/system` : `autotuneMaxFreq` (MHz, défaut 690, plage 400–690) et `autotuneMaxJthX10` (dixièmes de J/TH, défaut 175, plage 100–300).
   - Changer `autotuneMaxFreq` relance le tuner. Un plafond sous la fréquence courante arrête la montée, sans baisse forcée.
   - Lecture dans `GET /api/system/info`.

Les valeurs par défaut sont celles de la v3.1.5 : aucun changement de comportement tant que ces réglages ne sont pas modifiés.

## Fichiers modifiés

`main/tasks/autotune.c`, `main/tasks/fan_controller_task.c`, `main/tasks/power_management_task.h`, `main/nvs_config.c`, `main/nvs_config.h`, `main/http_server/system_api_json.c`, `version.txt`.
(`autotune.c` a été converti de CRLF en LF.)

## Tests effectués

- Compilation ESP-IDF v6.0.2 : OK (binaire 35 % sous la taille de partition).
- OTA .37 : v2.14.2 → v3.1.5 → v3.1.6, mises à jour validées, réglages conservés.
- .37 après installation : 575 MHz / 1070 mV, environ 1200 GH/s, 0 % d'erreurs, nouveaux champs API présents (`autotuneMaxFreq` 690, `autotuneMaxJthX10` 175, `fanSetpointEff` 55).
- Non encore observés : relâchement du ventilateur (il faut 10 min de saturation), mémoire des échecs après un redémarrage, recalage de 6 h.
- Suivi 2 h en cours sur le .37 (`doc\monitoring_37_dev_2h.csv`, journal `doc\wslog_37_dev_2h.log`), avec repli de sécurité à 600 MHz / 1070 mV.

## Retour arrière

Réinstaller `releases/v3.1.5-4RIS/esp-miner.bin` par OTA (`scripts\ota_update.ps1 -Ip <ip> -Bin releases\v3.1.5-4RIS\esp-miner.bin`). Les clés NVS ajoutées sont ignorées par la v3.1.5.

## Installation

Interface Axe-OS : Système → Mise à jour du firmware, ou `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\ota_update.ps1 -Ip <ip>` (le script vérifie la version attendue, lue dans `version.txt`).

## Suite

Pistes moyennes (4 difficulté de partage, 5 registres ASIC, 6 rapport automatique) et complexes (7 autotune par domaine, 8 modèle thermique, 9 export Prometheus/Grafana) : voir `CHANGELOG_4RIS.md`, section « Suite prévue ».
