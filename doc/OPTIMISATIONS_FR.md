# ESP-Miner : optimisations du firmware (pistes 14 à 23)

> **Important** : aucune de ces modifications n'a pu être testée sur un Bitaxe réel (pas de matériel disponible).
> Le firmware compile (`esp-miner.bin` = 0x296690 octets, 35 % libre dans la partition de 4 Mo).
> Les gains annoncés sont des **estimations à valider** par mesure (voir « Protocole de mesure »).

## Méthode

1. Instrumenter (temps par étape, latence clean job → ASIC, erreurs UART, hashrate effectif vs attendu).
2. Optimiser des points sûrs, sans changer le comportement fonctionnel.
3. Documenter honnêtement ce qui n'est **pas** modifié (risque > gain sans matériel).

## Synthèse

| # | Piste | Statut |
|---|-------|--------|
| 14 | Latence nouveau bloc → ASIC | Instrumenté + coinbase pré-calculée |
| 15 | Allocations par job | Implémenté (plus de `strdup`) |
| 16 | Calcul coinbase | Implémenté (template + hex2bin une fois par job) |
| 17 | `test_nonce_value` + midstate | Proposition uniquement |
| 18 | Cadence de renvoi / HCN | Proposition uniquement |
| 19 | UART | Compteurs d'erreurs + log périodique |
| 20 | Synchronisation work_queue | Correctif de robustesse ; remplacement non fait |
| 21 | Autotune fréquence/tension | Proposition uniquement |
| 22 | Réseau | Déjà en place (TCP_NODELAY, keepalive) ; rien à changer |
| 23 | Frontend | Mesuré : 570 Ko non compressé, aucune action requise |

## Piste 14 : latence « nouveau bloc → ASIC »

**Problème** : sur `clean_jobs`, la chaîne est réseau → file → dequeue → coinbase/Merkle/midstates → UART.

**Fait** (`main/tasks/create_jobs_task.c`) :
- `job_timing_t` / `timing_record()` : moyenne et maximum du temps de construction et d'envoi UART, journalisés tous les 200 jobs (`Job timing`).
- Mesure `esp_timer` entre le dequeue d'un job clean et la fin de l'envoi UART : log `Clean job -> ASIC latency`.
- La réduction du coût de construction passe par les pistes 15 et 16. Un job clean n'attend déjà pas le timeout d'envoi.

**Mesure** : comparer les deux logs avant/après sur du matériel.

## Piste 15 : allocations par job

**Avant** : `malloc(bm_job)` + 2 `strdup` (jobid, extranonce2) par job, plus les `free` correspondants.

**Après** : `bm_job.jobid` (`BM_JOBID_MAX` = 64) et `bm_job.extranonce2` (`BM_EXTRANONCE2_MAX` = 65) sont des tableaux inline. `bm_job_set_ids()` copie avec contrôle de taille. `free_bm_job` = `free(job)`. `asic_result_task.c` copie le job par valeur, sans allocation.

**Effet** : moins de fragmentation du tas, moins d'appels malloc par job (3 → 1).

**Risque** : un `job_id` V1 de plus de 63 caractères fait ignorer le job (log d'erreur). Les pools courants utilisent des identifiants courts. Si besoin, augmenter `BM_JOBID_MAX`.

## Piste 16 : calcul de la coinbase

**Avant** : `calculate_coinbase_tx_hash` reconvertissait tout le préfixe hex → binaire à chaque extranonce2.

**Après** : `coinbase_template_t` (`components/stratum/mining.c`) convertit **une seule fois par job** `coinbase_1 | extranonce | slot en2 | coinbase_2`. Par item de travail, seuls les octets de l'extranonce2 sont réécrits, puis un `double_sha256_bin`.
- Le template est invalidé quand le job courant est libéré, et reconstruit si `extranonce` ou la taille de en2 change.
- Repli automatique sur `calculate_coinbase_tx_hash` si l'allocation échoue.
- Non fait : midstate de la partie fixe de la coinbase (la zone variable est au milieu, le gain serait faible).

**Tests** : `components/stratum/test/test_mining.c` compare le template à l'ancienne fonction pour plusieurs valeurs de en2, et teste la borne des ids.

## Piste 17 : vérification des nonces (midstate)

**Constat** : `test_nonce_value` refait un double SHA-256 de l'en-tête de 80 octets (TODO existant).

**Non modifié, volontairement** : les shares sont rares, et SHA-256 passe par l'accélérateur matériel (PSA). Gain faible, risque de régression (continuation SHA personnalisée).
**Proposition** : réutiliser le midstate du job pour ne hasher que le second bloc de 64 octets, si les mesures montrent que la validation pèse.

## Piste 18 : cadence de renvoi et espace de nonces

`ASIC_get_asic_job_frequency_ms` : `timeout par défaut / next_pow2(nombre d'ASIC)` pour BM1366/68/70/73, `calculate_bm_timeout_ms` pour BM1397. L'espace de nonce est dérivé de la fréquence et du nombre de coeurs.
**Non modifié** : régler cela sans matériel risquerait d'affamer l'ASIC (hashrate perdu) ou de créer des doublons.
**Proposition** : mesurer `Job timing` + hashrate effectif/attendu, puis tester −5 % / −10 % sur le timeout, un changement à la fois, sur 1 h minimum.

## Piste 19 : UART

**Fait** : `asic_rx_stats_t` / `asic_get_rx_stats()` (`components/asic/asic_common.c`) comptent trames valides, erreurs CRC, préambule, longueur et erreurs UART. `hashrate_monitor_task.c` journalise toutes les 5 min :
`Diag: hashrate … (expected …, …%), HW err …%, UART rx ok=… crc=… preamble=… len=… uart=…`

Le comportement de lecture n'est pas modifié (trames de 11 octets, ~1 Mbaud, TX buffer 0). Un taux de CRC/préambule non nul indique un problème de câblage ou de débit.

## Piste 20 : synchronisation

**Fait** (`main/work_queue.c`) : `queue_dequeue_timeout` clampait mal les timeouts négatifs, ce qui donnait un `timespec` invalide, `pthread_cond_timedwait` renvoyait `EINVAL` et l'appelant bouclait en busy-loop. Maintenant : timeout négatif ramené à 0, échéance calculée une fois, tout réveil sans élément retourne NULL.

**Non fait** : passage à `QueueHandle_t` ou `CLOCK_MONOTONIC`. `stratum_v1_task.c` lit `stratum_queue.count` et utilise `free_fn`/`queue_clear`. Cela imposerait de réécrire ces usages pour un gain d'overhead négligeable à quelques jobs par seconde.

## Piste 21 : autotune fréquence/tension

Proposition uniquement. L'autotune (`power_management_task`, PID) vise une température. Une évolution possible est une recherche de fréquence/tension minimisant J/TH, avec bornes de sécurité, détection d'erreurs matérielles et retour au dernier réglage stable. Trop risqué (matériel) pour être codé sans banc de test. Le log `Diag` fournit la donnée de base (hashrate effectif vs attendu, erreurs).

## Piste 22 : réseau

`components/stratum/stratum_socket.c` configure déjà `TCP_NODELAY`, les timeouts et le keepalive. `process_time` et `response_time` sont déjà mesurés dans `SystemModule`. Rien à changer. Axes futurs : reconnexion plus rapide au pool de secours, session TLS reprise.

## Piste 23 : frontend

`dist` = 570 Ko non compressé, embarqué en gzip dans le firmware. Aucun changement. Pour surveiller : `npm run bundle-report` dans `main/http_server/axe-os`. Lazy-loading envisageable si le bundle grossit.

## Fichiers modifiés

- `components/stratum/include/mining.h`, `components/stratum/mining.c`
- `components/stratum/test/test_mining.c`
- `components/asic/asic_common.c`, `components/asic/include/asic_common.h`
- `main/tasks/create_jobs_task.c`, `main/tasks/asic_result_task.c`, `main/tasks/hashrate_monitor_task.c`
- `main/work_queue.c`

## Protocole de mesure sur matériel

1. Flasher l'ancien firmware, minage 1 h : relever `Diag`, `Job timing`, `Clean job -> ASIC latency`, shares acceptées/rejetées.
2. Flasher le nouveau firmware, mêmes conditions (pool, fréquence, tension, température).
3. Comparer : latence clean job, temps de construction moyen/max, ratio hashrate effectif/attendu, taux d'erreurs UART, shares rejetées.
4. Ne conserver que ce qui est mesuré favorable.

## Limites connues

- Non testé sur un Bitaxe réel ; tests unitaires ajoutés mais le projet `test/` n'a pas été exécuté.
- `libsecp256k1` a été cloné depuis master, pas depuis le commit épinglé du submodule.

## Mise à jour v3.1.2-4RIS : autotune, mesures sur matériel (Bitaxe Gamma 601, BM1370)

Tests réalisés sur le matériel réel (192.168.1.41). Le Bitaxe minait sur le pool 2 (`eusolo.ckpool.org`, difficulté 1000) pendant ces essais, d'où le grand nombre de shares.

### Piste 21 : autotune (implémenté, désactivé par défaut)

Fichiers : `main/tasks/autotune.c/.h`, appelé depuis `power_management_task.c`. Activation : champ `autotune` de l'API (`PATCH /api/system`). État exposé : `autotuneState` (0 off, 1 stabilisation, 2 mesure, 3 maintien, 4 défaut), `autotuneErrorPct`, `autotuneJth`, `targetFrequency`.

Principe, par paliers de 5 MHz :
1. 45 s de stabilisation, puis fenêtre de mesure de 180 s (erreurs matérielles, ratio hashrate effectif/attendu, puissance, températures, erreurs UART).
2. Stable (erreurs < 1,8 %) : +5 MHz. Marginal (1,8 à 3 %) : +10 mV (3 fois maximum par palier). Instable (> 3 %, ratio < 0,92 ou erreur UART) : tension, sinon repli de 5 MHz et plafond abaissé.
3. Limites dures (64 °C ASIC, 88 °C régulateur, 26 W) : repli immédiat. Limites souples (58 °C, 80 °C, 24 W, 17,5 J/TH) : arrêt de la montée.
4. Le dernier point stable est enregistré en NVS. Après une surchauffe, le plafond n'est plus relevé.
5. Plafond de fréquence 600 MHz, tension maximale 1200 mV.

Résultat (505 MHz / 1050 mV de départ, 20 paliers, 0 erreur UART) :

| Point | Hashrate | Erreurs HW | Puissance | J/TH | Temp. ASIC |
|---|---|---|---|---|---|
| 505 MHz / 1050 mV | ~1016 GH/s | 1,2 % | 13,9 W | 13,5 | 44 °C |
| 600 MHz / 1070 mV (plafond) | ~1219 GH/s (moy. 1 h) | 0,8 % | 16,9 W | 13,8 | 49 °C |

Soit +20 % de hashrate, des erreurs matérielles plus basses grâce aux paliers de tension, et un rendement quasi inchangé. Le tuner s'est stabilisé à 600 MHz / 1070 mV et y est resté plus de 9 h (uptime 10,5 h, erreurs 0,8 %). Le plafond de 600 MHz est un choix de prudence : l'ASIC est à 49 °C et le module à 17 W sur 40 W.

### Piste 17 : mesurée, sans action utile

Mesure `Nonce verification` : 272 µs par vérification (500 résultats), soit environ 0,4 % d'un cœur. Avec le version rolling du BM1370, l'en-tête change à chaque résultat, donc un midstate ne ferait presque rien gagner. Aucun changement de code.

### Shares rejetées

10 rejetées sur 10 381 (0,1 %), toutes « Stale » : shares trouvées juste avant un changement de bloc, inévitables et normales.

### Stabilité du pool

Une coupure du pool a été observée (`Connection closed by peer`), la reconnexion prend environ 1 s. Elle vient du pool et n'a pas de cause côté firmware.

### Pistes restantes

- Piste 18 (cadence des jobs) : le temps de construction (0,7 ms) est très inférieur à l'intervalle d'envoi, aucun gain attendu.
- Plafond de fréquence au-delà de 600 MHz (option 690 MHz) : à décider avec vous, la marge thermique existe.
- Ventilateur : actuellement en manuel à 100 %. Le régler en automatique à 60 °C réduirait le bruit sans perte de performance.
- Autotune J/TH : essayer de baisser la tension à fréquence fixe pour améliorer le rendement.

## v3.1.3-4RIS : plafond 690 MHz et ventilateur automatique (en cours d'essai)

**Archivage / retour arrière.** Chaque version est conservée dans `releases\<version>\` et décrite dans `CHANGELOG_4RIS.md`. La v3.1.2-4RIS (600 MHz / 1070 mV, ~1219 GH/s, 0,8 % d'erreurs, 16,9 W, 49 °C, 13,8 J/TH, ventilateur manuel 100 %) est la base de référence : si une évolution est moins bonne, on retéléverse `releases\v3.1.2-4RIS\esp-miner.bin`.

**Changements.**
1. `AT_F_MAX_MHZ` 600 → 690 MHz dans `main/tasks/autotune.c`. Les limites de sécurité sont inchangées (souples 58 °C / 80 °C VR / 24 W / 17,5 J/TH, dures 64 °C / 88 °C / 26 W). Le tuner repart de 600 MHz et monte par paliers de 5 MHz, soit environ 4 min par palier (~70 min pour atteindre 690).
2. Ventilateur en automatique : `autofanspeed=1`, cible 55 °C, minimum 25 % (PID du firmware existant, aucune modification du code du ventilateur). La cible est volontairement sous la limite souple du tuner (58 °C), pour que la montée ne soit pas bloquée par la chaleur.
3. Correction du build : `version.txt` est maintenant une dépendance de configuration CMake (`CMakeLists.txt`). Avant, modifier le numéro sans reconfigurer laissait l'ancienne version dans le binaire.
4. `scripts\autotune_supervisor.ps1` applique les réglages du ventilateur, journalise ventilateur %/tr/min, et en cas d'arrêt de sécurité revient à 600 MHz / 1070 mV avec ventilateur manuel 100 %.

**Premières observations (12h57).** À 600 MHz / 1070 mV avec ventilateur automatique : ventilateur ~47 % (~4500 tr/min, contre 100 % et 7230 tr/min), ASIC 55 °C (contre 49 °C), puissance 17,7 W, erreurs ~0,5 %, hashrate sans changement. Résultats de la montée : à compléter après le suivi de 2 h (`doc\autotune_v313.csv`, `doc\wslog_v313.log`).

### Résultats v3.1.3-4RIS (suivi du 24/12, 12h57 → 15h10)

Le tuner est monté de 600 à 690 MHz en 18 paliers de 5 MHz, avec deux montées de tension de 10 mV (1070 → 1080 mV à 640 MHz, → 1090 mV à 660 MHz) puis 1100 mV au dernier palier. Il est en maintien à **690 MHz / 1100 mV**. Aucune erreur UART, aucun repli, aucune surchauffe.

| Mesure | v3.1.2 (600 MHz / 1070 mV) | v3.1.3 (690 MHz / 1100 mV) |
|---|---|---|
| Hashrate (moyenne 1 h) | ~1219 GH/s | ~1392 GH/s (+14 %) |
| Erreurs matérielles | 0,8 % | 0,6 % |
| Puissance | 16,9 W | 20,5 W |
| Rendement | 13,8 J/TH | ~14,7 J/TH |
| Température ASIC / VR | 49 / 52 °C | 55 / 60 °C |
| Ventilateur | 100 % (7230 tr/min) | auto, 72 % (7000 tr/min) |

Shares rejetées : 1 sur 2543. La température ASIC est tenue à la cible de 55 °C par le ventilateur, qui monte à 72 % à 690 MHz. Le suivi automatique s'est interrompu à 14h07 (arrêt de session) ; le tuner a continué seul et l'état a été relu à 15h10.

## Notes d'exploitation (24/12)

- **Température ambiante** : la température de l'ASIC dépend de la pièce et des équipements voisins, que le firmware ne connaît pas. Le ventilateur automatique (cible 55 °C) compense, mais il peut monter à ~99 % (7190 tr/min) quand l'environnement est chaud (observé à 18h36 sur le .41, contre 72 % à 15h). Interpréter les mesures de ventilateur et de température avec cette réserve.
- **Second Bitaxe 192.168.1.40 ("Mario")** : Gamma 601 / BM1370, passé de v2.15.4 à v3.1.3-4RIS le 24/12 à 18h54. Réglages conservés : 605 MHz / 1150 mV, ventilateur auto, pool `eu2.solopool.org:8002`, autotune désactivé. Avant la mise à jour : 1299 GH/s, 23,4 W, ASIC 59,9 °C, régulateur 77 °C. Sauvegarde : `doc\backup_192.168.1.40\info_v2.15.4.json`. Retour arrière possible par OTA d'un binaire v2.15.4.
- **Suivi reprenable** : `scripts\monitor_resumable.ps1` et `scripts\register_monitor_task.ps1`. Tâches planifiées `Argos-Monitor-41_24h` (1440 mesures, avec sécurité) et `Argos-Monitor-40_2h` (120 mesures, observation seule). Elles se relancent à l'ouverture de session et toutes les 10 min ; les mesures déjà écrites dans le CSV sont comptées, donc le temps où le PC est éteint ne compte pas. À la fin, la tâche se supprime et un fichier `.done` est créé.

## v3.1.4-4RIS — recherche de sous-tension (développée et testée sur le .40)

- `main/tasks/autotune.c` : au démarrage du tuner (hors reprise après surchauffe), phase de descente : tant que les erreurs matérielles restent ≤ 1,0 % sur une fenêtre de 180 s, la tension est baissée de 10 mV (plancher 1000 mV). Au premier palier qui dépasse 1,0 %, la tension précédente est rétablie et la montée en fréquence habituelle reprend. Une fenêtre instable arrête aussi la descente (le comportement existant relève alors la tension).
- Objectif : moins de puissance et de chaleur au même hashrate (meilleur J/TH), donc plus de marge pour monter en fréquence. Premier cas visé : le .40, qui tourne à 605 MHz / 1150 mV alors que le .41 tient 690 MHz à 1100 mV.
- Point de retour du .40 avant cette version : v3.1.3-4RIS, 605 MHz / 1150 mV, ~1240 GH/s (moy. 1 h), 0 % d'erreurs, ~23 W, ASIC ~58 °C, régulateur ~74 °C.
- Le retour automatique vers le pool principal existe déjà dans le firmware (battement de coeur du `protocol_coordinator`). Le passage sur le pool de secours observé plus tôt venait du réglage `useFallbackStratum`.


Résultat v3.1.4 sur le .40 : la descente a trouvé **1090 mV** à 605 MHz (1150 mV auparavant), avec 0,98 % d'erreurs, puis 4,5 % à 1080 mV (instable, tension rétablie automatiquement). Puissance 22,5 → 20,6 W, 18,2 → 16,7 J/TH, ASIC 57,8 → 55,4 °C, régulateur 72 → 70 °C, hashrate inchangé.

Limite constatée : la tension n'est enregistrée en mémoire permanente (NVS) qu'en état « maintien ». Un redémarrage pendant la montée repart de la tension précédente. La v3.1.5 corrige l'impact avec la table des tensions (`at_vmap`) : le point 610 MHz / 1090 mV a été mémorisé dès la première fenêtre après l'OTA.


## v3.1.5-4RIS — mémoire des tensions, montée par pas de 10 MHz, recalage périodique

Développée sur le .40 à partir de la v3.1.4 (retour arrière possible vers `releases\v3.1.4-4RIS\esp-miner.bin`).

1. **Mémoire des tensions par fréquence** (`main/tasks/autotune.c`, clé NVS `at_vmap`, texte `fréquence:tension,...`). À chaque fenêtre stable (erreurs ≤ 1,0 %), la plus basse tension validée à cette fréquence est mémorisée. Quand le tuner monte à une fréquence déjà connue, il applique directement cette tension. Si la fenêtre est instable ou marginale (> 1,8 %) avec la tension mémorisée, l'entrée est effacée (température ou vieillissement). La table survit aux redémarrages.
2. **Montée par pas de 10 MHz** quand le plafond est à 20 MHz ou plus et que la fenêtre a des erreurs ≤ 1,0 %, puis pas de 5 MHz près du plafond. En cas de repli, le tuner revient au dernier point validé (et non à un point intermédiaire jamais testé), avec un plafond abaissé de 5 MHz sous la fréquence en échec pour affiner.
3. **Recalage périodique de la tension** : toutes les 6 h, une fois au plafond de fréquence et stable, le tuner refait la descente de tension (même règle que v3.1.4 : -10 mV tant que les erreurs ≤ 1,0 %, retour au palier précédent au premier dépassement). Le coût est borné à quelques fenêtres de 3 min.



## v3.1.6-4RIS — pistes simples 1, 2, 3 (développée sur le .37, Gamma 602)

Troisième appareil de développement : **192.168.1.37** (Gamma 602, BM1370, ESP-IDF v5.5.3, MAC E4:B0:63:BB:BF:A0). Il était en v2.14.2 (575 MHz / 1070 mV) ; mis à jour en v3.1.5 (OTA validée, mêmes réglages conservés), puis en v3.1.6. Sauvegarde : `doc\backup_192.168.1.37\info_before.json`. Autotune, ventilateur auto (55 °C, min 25 %) et suivi sécurisé activés comme sur les autres appareils.

Rôles : .37 = développement (v3.1.6+), .40 = v3.1.5 en suivi 24 h, .41 = v3.1.3 en suivi 24 h.

1. **Ventilateur** : si le PID reste ≥ 95 % pendant 10 min et que l'ASIC est à moins de 3 °C au-dessus de la consigne, la consigne est relâchée de 1 °C (maximum +3 °C, jamais au-dessus de 57 °C). Motif : le .40 est à 99 % avec 56 °C pour une consigne de 55 °C qu'il n'atteint pas même ventilateur à fond. La consigne effective est exposée dans l'API (`fanSetpointEff`). Elle revient à la consigne de base si `temptarget` change.
2. **Mémoire des échecs** : clé NVS `at_vfail` (fréquence:tension la plus basse ayant échoué la descente). La descente ne retente plus ces tensions après un redémarrage. Le recalage de 6 h efface l'entrée de la fréquence au plafond pour retenter (vieillissement, température).
3. **Plafond et limite J/TH par appareil** : `autotuneMaxFreq` (MHz, défaut 690, 400–690) et `autotuneMaxJthX10` (dixièmes de J/TH, défaut 175 = 17,5), modifiables par `PATCH /api/system` sans reflasher. Abaisser le plafond sous la fréquence courante arrête simplement la montée (pas de baisse forcée).

Valeurs par défaut identiques à la v3.1.5 : aucun changement de comportement sur les appareils existants tant que ces réglages ne sont pas modifiés. Archive : `releases\v3.1.6-4RIS\esp-miner.bin`. Les pistes moyennes (4, 5, 6) et complexes (7, 8, 9) restent à développer.



## v3.1.7-4RIS — interface web (EnhancedDashBoard)

Nouveau tableau de bord /enhanced, sélecteur du tableau de bord par défaut (en haut à droite), logo 4RiS, courbes fréquence/erreurs/J·TH et cartes autotune, mémoire de tension, UART et latence des jobs. Détails, SHA-256 et retour arrière : CHANGELOG_4RIS.md et eleases\v3.1.7-4RIS\RELEASE.md. Version sans changement du minage.


## v3.1.8-4RIS - ExtraBoard, i18n, Greetings, Système

Carte Pool (difficulté, connecté depuis, rejetées, ping, perte, crayon vers la configuration), panneau Aperçu dans Système (redémarrage, pas d'arrêt : pas d'extinction sûre), page Greetings (don via bitcoin:), langues FR/EN/US/ES/PT. Interface uniquement, sans impact sur le hashrate.



## v3.1.9-4RIS - Correctif axe temps ExtraBoard

L'axe X des graphiques couvre exactement la période choisie (de maintenant moins 1/2/3 h jusqu'à maintenant), avec des repères répartis de bord à bord. Interface uniquement.

