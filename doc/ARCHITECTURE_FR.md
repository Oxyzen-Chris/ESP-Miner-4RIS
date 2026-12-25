# ESP-Miner (Argos) — Guide d'architecture et pistes de performance

> Firmware open source du Bitaxe. Cible : ESP32-S3, ESP-IDF v6.0.2, interface web Angular 19 (Axe-OS).

## 1. Idée centrale : qui calcule quoi ?

Le **ESP32-S3 ne cherche pas de hash**. La recherche de nonces (des milliards de SHA-256d par seconde) est faite par l'**ASIC** (BM1397 / BM1366 / BM1368 / BM1370 / BM1373). Le firmware est un **chef d'orchestre** :

1. se connecte au pool (Stratum V1 JSON-RPC, ou Stratum V2 binaire chiffré Noise) ;
2. reçoit les jobs (`mining.notify`) ;
3. construit des « travaux » (coinbase → racine de Merkle → midstates) ;
4. les envoie à l'ASIC par **UART** ;
5. lit les nonces candidats, **revérifie la difficulté**, et soumet les shares valides.

Deux nuances importantes par rapport à l'idée reçue « il n'y a pas de SHA-256 dans le code » :

- **Il y a du SHA-256 côté ESP32**, mais pour *préparer* le travail et *vérifier* les résultats : `double_sha256_bin()` (coinbase, Merkle, `test_nonce_value`) et `midstate_sha256_bin()` (compression SHA-256 du 1er bloc de 64 octets de l'en-tête, implémentée à la main dans `components/stratum/utils.c`). Voir `components/stratum/mining.c`.
- **Le firmware n'envoie pas de « plages de nonces »** à l'ASIC. Chaque job contient `starting_nonce = 0`, et l'ASIC balaie lui-même l'espace 2³² réparti entre ses cœurs. Le firmware règle seulement la taille de cet espace via le registre *Hash Counting Number* (`BMxxxx_set_nonce_space`) en fonction de la fréquence, du nombre de cœurs et de puces. L'unicité du travail vient de l'**extranonce2** (V1 / SV2 étendu) et du **version rolling** (4 midstates par job).

## 2. Correction du tableau de la « structure du projet »

| Fichier / dossier | Rôle réel |
|---|---|
| `main/main.c` | Point d'entrée `app_main()` : init, création des tâches FreeRTOS. ★★★★★ |
| `main/work_queue.c/.h` | **File FIFO générique** (12 slots, mutex + 2 variables de condition) entre la tâche Stratum (producteur) et `create_jobs_task` (consommateur). Ne génère **pas** de nonces. ★★★★ |
| `main/tasks/create_jobs_task.c` | **Vrai cœur de la génération de travail** : dépile, calcule extranonce2/coinbase/Merkle/midstates, appelle `ASIC_send_work()`. ★★★★★ |
| `main/tasks/asic_result_task.c` | Lit les nonces de l'ASIC, valide, soumet les shares. ★★★★★ |
| `components/asic/` | Pilotes ASIC (`bm13xx.c`), UART (`serial.c`), CRC, PLL, dispatcher `asic.c`. **C'est ici que se fait la communication ASIC.** ★★★★★ |
| `main/i2c_bitaxe.c` | Bus **I²C** vers les *périphériques* (régulateur de tension TPS546, DS4432U, INA260, capteurs/ventilateurs EMC21xx, TMP1075, écran). **Pas** vers l'ASIC. ★★★ |
| `components/stratum/` | Client Stratum V1, calcul coinbase/Merkle/midstate, décodage coinbase. ★★★★★ |
| `components/stratum_v2/` | Stratum V2 (Noise, protocole binaire). ★★★ |
| `main/tasks/stratum_v1_task.c`, `stratum_v2_task.c`, `protocol_coordinator.c` | Connexion pool, réception des jobs, bascule primaire/secours. ★★★★ |
| `main/http_server/` | API REST + WebSocket (C) ; `axe-os/` = frontend Angular. ★★★★ |
| `main/power`, `main/thermal`, `power_management_task.c`, `fan_controller_task.c` | Tension, fréquence, température, PID ventilateur. ★★★★ |
| `main/system.c`, `global_state.h` | État global partagé (`GlobalState`), stats, écran. ★★★ |

## 3. Démarrage (`app_main`)

Ordre dans `main/main.c` : hooks mémoire (cJSON en PSRAM) → `ASIC reset` maintenu bas → ADC → NVS → migration firmware / validation OTA → `device_config_init` (détection de la carte) → I²C → self-test → `SYSTEM_init_system` → Wi-Fi → périphériques (tension/thermique) → tâches power + fan → serveur REST → BAP → attente Wi-Fi (BLE de provisioning) → `queue_init(stratum_queue)` → `asic_initialize()` → création des tâches de minage → `protocol_coordinator`.

### Tâches FreeRTOS

| Tâche | Prio | Rôle |
|---|---|---|
| `create_jobs_task` ("stratum miner") | 20 | Fabrique et envoie les jobs à l'ASIC |
| `POWER_MANAGEMENT_task` | 10 | Tension, fréquence, protections thermiques |
| `self_test_task` | 10 | Auto-test usine |
| `ASIC_result_task` | 15 | Réception/validation/soumission des nonces |
| `FAN_CONTROLLER_task`, `hashrate_monitor`, `protocol_coordinator`, `stratum_v1/v2` | 5 | Ventilateur, hashrate, connexion pool |
| `statistics_task` | 3 | Historique |
| `cpu_monitor`, `task_monitor` | 1 | Diagnostic |

## 4. Flux de données complet

```
 Pool ──TCP/TLS──► stratum_v1_task / stratum_v2_task
                      │  mining.notify → mining_notify*
                      ▼
              queue_enqueue(stratum_queue)          (work_queue.c)
                      ▼
              create_jobs_task :  queue_dequeue_timeout(...)
                 extranonce2 → coinbase → Merkle root → midstates
                      ▼
              ASIC_send_work() → BM13xx_send_work()  (components/asic)
                      ▼  UART1 (TX17/RX18, 115200 puis baud max) paquet 55 AA + CRC16
                    ASIC  (SHA-256d matériel)
                      ▲  UART : nonce + job_id + version + CRC5
              ASIC_result_task : ASIC_process_work()
                 → test_nonce_value() → diff ≥ diff pool ? → submit share
                      ▼
 Pool ◄── mining.submit (JSON-RPC) / SubmitShares (SV2)
```

## 5. `work_queue.c` en détail

Fichier : `main/work_queue.c` / `.h`. Il s'agit d'un **tampon circulaire borné de pointeurs** (`void *buffer[12]`) protégé par :

- `pthread_mutex_t lock` ;
- `not_empty` : réveille le consommateur ;
- `not_full` : réveille le producteur.

| Fonction | Comportement |
|---|---|
| `queue_init` | `head = tail = count = 0`, `free_fn = NULL`, initialise mutex et conditions. |
| `queue_enqueue` | Verrouille ; **bloque tant que `count == 12`** ; écrit à `tail`, `tail = (tail+1) % 12` ; signale `not_empty`. |
| `queue_dequeue` | Verrouille ; **bloque tant que vide** ; lit à `head` ; signale `not_full`. |
| `queue_dequeue_timeout(ms)` | Comme ci-dessus mais `pthread_cond_timedwait` ; renvoie `NULL` au timeout. **Utilisé par `create_jobs_task`**, le timeout sert de *métronome* : il correspond à l'intervalle de renvoi de travail à l'ASIC (`ASIC_get_asic_job_frequency_ms`). |
| `queue_clear` | Vide la file en libérant chaque élément via `free_fn` (propre au protocole, ex. `STRATUM_V1_free_mining_notify`) sinon `free()`. Appelé sur `clean_jobs` ou reconnexion (`SYSTEM_clean_jobs_queue`). |

Points d'attention :

- La file contient des **jobs pool** (`mining_notify*`, `sv2_job_t*`, `sv2_ext_job_t*`), **pas** des nonces ni des jobs ASIC.
- Côté producteur (`stratum_v1_task.c`, case `MINING_NOTIFY`) : si `clean_jobs` → `SYSTEM_clean_jobs_queue()` ; si la file est pleine, le plus ancien job est jeté avant d'enfiler le nouveau (évite de bloquer la réception réseau).
- Le timeout ne doit pas être confondu avec un « timeout d'erreur » : un `NULL` signifie *« rien de nouveau, génère un nouveau travail à partir du job courant avec extranonce2+1 »*.
- Utilise `CLOCK_REALTIME` pour le timeout : sensible à un changement d'heure (NTP) ; `CLOCK_MONOTONIC` serait plus robuste.

## 6. Là où les jobs sont envoyés à l'ASIC

1. `create_jobs_task()` — `main/tasks/create_jobs_task.c`
   - boucle : `queue_dequeue_timeout()` → nouveau job ou timeout ;
   - `generate_work()` (V1) : `extranonce_2_generate` → `calculate_coinbase_tx_hash` → `calculate_merkle_root_hash` → `construct_bm_job` (4 midstates si version rolling) ;
   - `generate_work_sv2()` / `generate_work_sv2_ext()` pour Stratum V2 ;
   - appelle `ASIC_send_work(GLOBAL_STATE, next_job)`.
2. `ASIC_send_work()` — `components/asic/asic.c` : `switch` sur `asic.id` → `BM1370_send_work()` etc.
3. `BM1370_send_work()` — `components/asic/bm1370.c` :
   - `id = (id + 24) % 128` → identifiant de job 7 bits ;
   - remplit `BM1370_job` (nbits, ntime, merkle_root, prev_hash, version, starting_nonce) ;
   - **sous `valid_jobs_lock`** : libère l'ancien `active_jobs[id]`, enregistre le nouveau, `valid_jobs[id]=1` ;
   - `_send_BM1370(TYPE_JOB…)` : trame `55 AA | header | len | data | CRC16`.
4. `SERIAL_send()` — `components/asic/serial.c` → `uart_write_bytes(UART_NUM_1, …)`.

## 7. Réception des résultats

`ASIC_result_task` → `ASIC_process_work()` → `BM1370_process_work()` : lit 11 octets (`receive_work`), distingue réponse de registre (hashrate/erreurs) et réponse de job. Pour un job : `job_id`, `asic_nr`, `core_id` et `version_bits` sont décodés depuis le nonce/id ; la version « rollée » = version du job | bits ASIC. Puis dans `asic_result_task.c` :

1. snapshot du `bm_job` sous verrou (évite use-after-free) ;
2. `test_nonce_value()` : reconstruit l'en-tête 80 octets, `double_sha256`, convertit en difficulté ;
3. si `nonce_diff >= pool_diff` → `STRATUM_V1_submit_share()` ou `stratum_v2_submit_share*()` ;
4. mise à jour stats (`SYSTEM_notify_found_nonce`, `scoreboard_add`).

## 8. Communication ASIC (UART) vs I²C

- **UART1** : TX=GPIO17, RX=GPIO18, 115200 bauds à l'init puis montée au baud max (`ASIC_set_max_baud`, ~1 Mbaud). Trames : `0x55 0xAA`, type (job `0x20` / commande `0x40`), CRC16 pour les jobs, CRC5 pour les commandes.
- **I²C** (`i2c_bitaxe.c`, 400 kHz) : régulateur Vcore, ADC de courant, capteurs de température, ventilateurs, écran OLED.

## 9. Réglages ASIC clés

- `*_set_version_mask` : active le version rolling (BIP-320) → ×4 midstates.
- `*_set_nonce_space` : `HCN = NONCE_SPACE / cœurs / puces × FREQ_MULT / fréquence × 0,5 − erreur` (BM1370 : correctif d'errata 2×134).
- `do_frequency_transition` : rampe progressive de fréquence via PLL (`pll.c`).
- `ASIC_get_asic_job_frequency_ms` : cadence de renvoi des jobs.

## 10. Build, outils et environnement installés

| Élément | Valeur |
|---|---|
| ESP-IDF | `C:\esp\v6.0.2\esp-idf` (clone + sous-modules) |
| Outils (toolchain Xtensa, CMake, Ninja, OpenOCD, Python env) | `C:\Espressif` |
| Frontend | `main\http_server\axe-os\node_modules` (`npm ci`) |
| `libsecp256k1` | cloné dans `components\libsecp256k1\libsecp256k1` (sous-module manquant) |
| Extensions VS Code | ESP-IDF, C/C++, Angular Language Service, Docker, ESLint |
| Workspace | `Argos.code-workspace` (firmware + Axe-OS) |

### Commandes (PowerShell)

```powershell
$env:IDF_TOOLS_PATH='C:\Espressif'; $env:PYTHONUTF8='1'
C:\esp\v6.0.2\esp-idf\export.ps1
cd C:\Users\m20ncim\GiT\copilot\Argos

# Frontend seul
cd main\http_server\axe-os; npm run build; cd ..\..\..

# Firmware (le frontend est compilé automatiquement et embarqué)
idf.py set-target esp32s3     # une seule fois
idf.py build
idf.py -p COMx flash monitor

# Image « factory » fusionnée
python -m esptool --chip esp32s3 merge-bin -o build\esp-miner-merged.bin "@build\flash_args"
```

Sorties : `build\esp-miner.bin` (≈ 2,6 Mo, 35 % de l'espace libre dans la partition app de 4 Mo) et `build\esp-miner-merged.bin` (image complète flashable à l'offset 0x0). Tests : `idf.py build` dans `test\`, `npm run test:ci` (frontend). Docker : un `.devcontainer` existe (nécessite le démarrage de Docker Desktop).

> `PYTHONUTF8=1` est nécessaire sous Windows : sinon `idf.py` plante sur les caractères Unicode de la sortie Ninja.

## 11. Pistes pour rendre le programme plus performant

Le hashrate brut dépend de l'ASIC (fréquence, tension, refroidissement). Le firmware peut améliorer **le rendement réel, la latence et la stabilité** :

1. **Latence « nouveau bloc → ASIC »** : sur `clean_jobs`, la chaîne actuelle est réseau → file → timeout/dequeue → coinbase/Merkle/4 midstates (double SHA en logiciel) → UART. Mesurer (`esp_timer`) et réduire : pré-calculer la coinbase partielle, éviter `malloc/strdup` par job, signaler immédiatement l'ASIC.
2. **Allocations par job** : `bm_job` + 2 `strdup` à chaque envoi (plusieurs fois par seconde) → pool d'objets statique, fragmentation moindre.
3. **Calcul coinbase** (`calculate_coinbase_tx_hash`) : `hex2bin` du préfixe à chaque extranonce2 ; ne convertir qu'une fois par job et ne rehasher que la partie variable (midstate de la coinbase).
4. **Vérification des nonces** : `test_nonce_value` refait `double_sha256` de l'en-tête complet (TODO présent dans le code) → utiliser le midstate pour gagner un bloc SHA-256.
5. **Cadence de renvoi** (`ASIC_get_asic_job_frequency_ms`) : ajuster pour que l'ASIC ne tourne jamais à vide ni ne reçoive de doublons ; nonce space/HCN affinable par chip.
6. **UART** : ~1 Mbaud, DMA et `tx buffer 0` ; vérifier le débit utile, l'erreur CRC, l'usage de `uart_read_bytes` avec timeout court.
7. **Synchronisation** : `work_queue` en mutex+cond POSIX ; remplaçable par une `QueueHandle_t`/`xQueueSend` FreeRTOS (moins d'overhead) ; `CLOCK_MONOTONIC`.
8. **Fréquence / tension** : l'autotune (`power_management_task`, PID) peut optimiser J/TH plutôt que rester sur des profils fixes.
9. **Réseau** : déconnexions du pool, TLS, `TCP_NODELAY`, durée de soumission (`process_time`/`response_time` déjà mesurés dans `SystemModule`).
10. **Frontend** : bundle gzip embarqué ; surveiller la taille (`npm run bundle-report`) et lazy-loading.

Méthode recommandée : instrumenter d'abord (temps par étape, hashrate effectif vs théorique, taux d'erreur, shares rejetées), puis optimiser une chose à la fois en comparant sur au moins 1 h de minage.

## 12. Où aller lire ensuite

1. `main/main.c` → 2. `main/tasks/create_jobs_task.c` → 3. `components/stratum/mining.c` → 4. `components/asic/asic.c` + `bm1370.c` → 5. `main/tasks/asic_result_task.c` → 6. `main/work_queue.c` → 7. `main/tasks/stratum_v1_task.c` → 8. `main/http_server/http_server.c` + `openapi.yaml`.
