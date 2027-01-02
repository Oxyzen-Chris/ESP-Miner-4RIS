# Journal des versions 4RIS

Chaque version est archivée dans `releases\<version>\` (`esp-miner.bin` pour l'OTA, `esp-miner-merged.bin` pour un flash USB complet). Pour revenir en arrière : téléverser le `esp-miner.bin` voulu via l'interface (Mise à jour du firmware) ou `scripts\ota_update.ps1`, puis remettre les réglages de la version dans l'interface.

## v3.1.2-4RIS — BASE DE RÉFÉRENCE (autotune)

Binaire : `releases\v3.1.2-4RIS\esp-miner.bin`. Matériel : Bitaxe Gamma 601, BM1370.

Le tuner fonctionne : le Bitaxe est passé de 505 MHz à 600 MHz et s'y maintient depuis plus de 9 h, à environ 1219 GH/s, soit 20 % de plus qu'au départ.

| Mesure | Départ (505 MHz / 1050 mV) | v3.1.2 (600 MHz / 1070 mV) |
|---|---|---|
| Hashrate (moyenne 1 h) | ~1016 GH/s | ~1219 GH/s |
| Erreurs matérielles | 1,2 % | 0,8 % |
| Puissance | 13,9 W | 16,9 W |
| Rendement | 13,5 J/TH | 13,8 J/TH |
| Température ASIC | 44 °C | 49 °C |
| Ventilateur | manuel 100 % (7230 tr/min) | manuel 100 % |

- Tension : le tuner l'a montée deux fois de 10 mV, de 1050 à 1070 mV, quand les erreurs devenaient limites.
- Aucune erreur de communication UART, aucun repli.
- Plafond : 600 MHz fixé par prudence, atteint par le tuner. Marge thermique (49 °C) et de puissance (17 W sur 40 W).
- Shares rejetées : 10 sur 10 381 (0,1 %), toutes « Stale ».
- Réglages pour le retrouver : `autotune=1`, `frequency=600`, `coreVoltage=1070`, `autofanspeed=0`, `manualFanSpeed=100`.

## v3.1.3-4RIS — plafond 690 MHz + ventilateur automatique

- `AT_F_MAX_MHZ` 600 → 690 MHz (fréquence maximale proposée par le Bitaxe). Les limites de sécurité du tuner sont inchangées (souples 58 °C / 80 °C VR / 24 W / 17,5 J/TH, dures 64 °C / 88 °C / 26 W).
- Ventilateur en mode automatique (PID du firmware existant) avec cible 55 °C, minimum 25 %, réglé par `scripts\autotune_supervisor.ps1`.
- Résultats : voir `doc\OPTIMISATIONS_FR.md` (section v3.1.3). Si ils sont moins bons que la v3.1.2, revenir à la v3.1.2 ci-dessus.

- Résultat v3.1.3 : 690 MHz / 1100 mV, ~1392 GH/s (+14 % vs v3.1.2), erreurs 0,6 %, 20,5 W, ~14,7 J/TH, ASIC 55 °C, VR 60 °C, ventilateur auto ~72 %. Stable, aucun repli.

## Notes d'exploitation (24/12)

- **Température ambiante** : la température de l'ASIC dépend de la pièce et des équipements voisins, que le firmware ne connaît pas. Le ventilateur automatique (cible 55 °C) compense, mais il peut monter à ~99 % (7190 tr/min) quand l'environnement est chaud (observé à 18h36 sur le .41, contre 72 % à 15h). Interpréter les mesures de ventilateur et de température avec cette réserve.
- **Second Bitaxe 192.168.1.40 ("Mario")** : Gamma 601 / BM1370, passé de v2.15.4 à v3.1.3-4RIS le 24/12 à 18h54. Réglages conservés : 605 MHz / 1150 mV, ventilateur auto, pool `eu2.solopool.org:8002`, autotune désactivé. Avant la mise à jour : 1299 GH/s, 23,4 W, ASIC 59,9 °C, régulateur 77 °C. Sauvegarde : `doc\backup_192.168.1.40\info_v2.15.4.json`. Retour arrière possible par OTA d'un binaire v2.15.4.
- **Suivi reprenable** : `scripts\monitor_resumable.ps1` et `scripts\register_monitor_task.ps1`. Tâches planifiées `Argos-Monitor-41_24h` (1440 mesures, avec sécurité) et `Argos-Monitor-40_2h` (120 mesures, observation seule). Elles se relancent à l'ouverture de session et toutes les 10 min ; les mesures déjà écrites dans le CSV sont comptées, donc le temps où le PC est éteint ne compte pas. À la fin, la tâche se supprime et un fichier `.done` est créé.

## v3.1.4-4RIS — recherche de sous-tension (développée et testée sur le .40)

- `main/tasks/autotune.c` : au démarrage du tuner (hors reprise après surchauffe), phase de descente : tant que les erreurs matérielles restent ≤ 1,0 % sur une fenêtre de 180 s, la tension est baissée de 10 mV (plancher 1000 mV). Au premier palier qui dépasse 1,0 %, la tension précédente est rétablie et la montée en fréquence habituelle reprend. Une fenêtre instable arrête aussi la descente (le comportement existant relève alors la tension).
- Objectif : moins de puissance et de chaleur au même hashrate (meilleur J/TH), donc plus de marge pour monter en fréquence. Premier cas visé : le .40, qui tourne à 605 MHz / 1150 mV alors que le .41 tient 690 MHz à 1100 mV.
- Point de retour du .40 avant cette version : v3.1.3-4RIS, 605 MHz / 1150 mV, ~1240 GH/s (moy. 1 h), 0 % d'erreurs, ~23 W, ASIC ~58 °C, régulateur ~74 °C.
- Le retour automatique vers le pool principal existe déjà dans le firmware (battement de coeur du `protocol_coordinator`). Le passage sur le pool de secours observé plus tôt venait du réglage `useFallbackStratum`.

## v3.1.5-4RIS — mémoire des tensions, montée par pas de 10 MHz, recalage périodique

Développée sur le .40 à partir de la v3.1.4 (retour arrière possible vers `releases\v3.1.4-4RIS\esp-miner.bin`).

1. **Mémoire des tensions par fréquence** (`main/tasks/autotune.c`, clé NVS `at_vmap`, texte `fréquence:tension,...`). À chaque fenêtre stable (erreurs ≤ 1,0 %), la plus basse tension validée à cette fréquence est mémorisée. Quand le tuner monte à une fréquence déjà connue, il applique directement cette tension. Si la fenêtre est instable ou marginale (> 1,8 %) avec la tension mémorisée, l'entrée est effacée (température ou vieillissement). La table survit aux redémarrages.
2. **Montée par pas de 10 MHz** quand le plafond est à 20 MHz ou plus et que la fenêtre a des erreurs ≤ 1,0 %, puis pas de 5 MHz près du plafond. En cas de repli, le tuner revient au dernier point validé (et non à un point intermédiaire jamais testé), avec un plafond abaissé de 5 MHz sous la fréquence en échec pour affiner.
3. **Recalage périodique de la tension** : toutes les 6 h, une fois au plafond de fréquence et stable, le tuner refait la descente de tension (même règle que v3.1.4 : -10 mV tant que les erreurs ≤ 1,0 %, retour au palier précédent au premier dépassement). Le coût est borné à quelques fenêtres de 3 min.

Résultat v3.1.4 sur le .40 : la descente a trouvé **1090 mV** à 605 MHz (1150 mV auparavant), avec 0,98 % d'erreurs, puis 4,5 % à 1080 mV (instable, tension rétablie automatiquement). Puissance 22,5 → 20,6 W, 18,2 → 16,7 J/TH, ASIC 57,8 → 55,4 °C, régulateur 72 → 70 °C, hashrate inchangé.

Limite constatée : la tension n'est enregistrée en mémoire permanente (NVS) qu'en état « maintien ». Un redémarrage pendant la montée repart de la tension précédente. La v3.1.5 corrige l'impact avec la table des tensions (`at_vmap`) : le point 610 MHz / 1090 mV a été mémorisé dès la première fenêtre après l'OTA.

## v3.1.6-4RIS — pistes simples 1, 2, 3 (développée sur le .37, Gamma 602)

Troisième appareil de développement : **192.168.1.37** (Gamma 602, BM1370, ESP-IDF v5.5.3, MAC E4:B0:63:BB:BF:A0). Il était en v2.14.2 (575 MHz / 1070 mV) ; mis à jour en v3.1.5 (OTA validée, mêmes réglages conservés), puis en v3.1.6. Sauvegarde : `doc\backup_192.168.1.37\info_before.json`. Autotune, ventilateur auto (55 °C, min 25 %) et suivi sécurisé activés comme sur les autres appareils.

Rôles : .37 = développement (v3.1.6+), .40 = v3.1.5 en suivi 24 h, .41 = v3.1.3 en suivi 24 h.

1. **Ventilateur** : si le PID reste ≥ 95 % pendant 10 min et que l'ASIC est à moins de 3 °C au-dessus de la consigne, la consigne est relâchée de 1 °C (maximum +3 °C, jamais au-dessus de 57 °C). Motif : le .40 est à 99 % avec 56 °C pour une consigne de 55 °C qu'il n'atteint pas même ventilateur à fond. La consigne effective est exposée dans l'API (`fanSetpointEff`). Elle revient à la consigne de base si `temptarget` change.
2. **Mémoire des échecs** : clé NVS `at_vfail` (fréquence:tension la plus basse ayant échoué la descente). La descente ne retente plus ces tensions après un redémarrage. Le recalage de 6 h efface l'entrée de la fréquence au plafond pour retenter (vieillissement, température).
3. **Plafond et limite J/TH par appareil** : `autotuneMaxFreq` (MHz, défaut 690, 400–690) et `autotuneMaxJthX10` (dixièmes de J/TH, défaut 175 = 17,5), modifiables par `PATCH /api/system` sans reflasher. Abaisser le plafond sous la fréquence courante arrête simplement la montée (pas de baisse forcée).

Valeurs par défaut identiques à la v3.1.5 : aucun changement de comportement sur les appareils existants tant que ces réglages ne sont pas modifiés. Archive : `releases\v3.1.6-4RIS\esp-miner.bin`. Les pistes moyennes (4, 5, 6) et complexes (7, 8, 9) restent à développer.

## v3.1.7-4RIS — interface web : EnhancedDashBoard, logo 4RiS, statistiques des évolutions (développée sur le .37)

Aucun changement du réglage ASIC ni de l'autotune : version purement visibilité (pas de risque de régression de minage). SHA-256 : `5D7C53B3C37E6C980A2D12D01DAE69D05537F88BE917D32AACDC78C2D6E9F640`. Archive : `releases\v3.1.7-4RIS\esp-miner.bin`.

- **Nouveaux champs API** (`/api/system/info`, `openapi.yaml`, optionnels) : `autotune`, `autotuneState`, `autotuneErrorPct`, `autotuneJth`, `autotuneMaxFreq`, `autotuneMaxJthX10`, `autotuneVmap`, `autotuneVfail`, `targetFrequency`, `fanSetpointEff`, `uartFramesOk`, `uartCrcErrors`, `uartPreambleErrors`, `uartLengthErrors`, `cleanJobLatencyUs`, `jobBuildAvgUs`, `jobSendAvgUs` (mesures de `create_jobs_task.c`, moyenne sur 200 jobs).
- **Menu** : « Dashboard » (classique, route `/dashboard`) et nouveau « EnhancedDashBoard » (`/enhanced`). La racine `/` redirige vers le tableau de bord choisi par défaut.
- **Sélecteur en haut à droite** (pastille Online/Offline + liste déroulante) : choisit le tableau de bord par défaut (classique ou Enhanced), mémorisé dans le navigateur (`localStorage`, clé `axeos.defaultDashboard`).
- **EnhancedDashBoard** : 4 cartes (hashrate/attendu, shares/rejets/difficulté, J/TH, meilleure difficulté), courbe « Performance over time » (hashrate, ASIC, VR) avec boutons 1H/2H/3H, rafraîchissement auto et masquage, cartes Pool, Power, Heat (jauges), Performance, Uptime/Host.
- **Section 4RiS** : courbe fréquence / erreurs % / J/TH, état et consigne de l'autotune, mémoire des tensions (`at_vmap`), échecs mémorisés (`at_vfail`), consigne effective du ventilateur, compteurs UART (CRC, préambule, longueur), latence « clean job → ASIC » et temps de construction/envoi des jobs. Historique conservé 3 h dans le navigateur, complété par `/api/system/statistics`.
- **Logo 4RiS** à côté d'AxeOS (tracé vectoriel de la police gothique libre UnifrakturCook, licence OFL, intégré en SVG, aucune ressource externe).
- Vérifié sur le .37 : version v3.1.7-4RIS, champs API présents (vmap `575:1030,585:1030,590:1060`, vfail `575:1020`, UART 0 erreur CRC, latence clean job 1,26 ms, build 0,995 ms, envoi 0,302 ms). Rendu visuel à confirmer par l'utilisateur dans le navigateur (http://192.168.1.37/).

## Suite prévue (à reproposer après le rapport des suivis 24 h)

Suivis en cours (démarrés le 24/12/2026) : .41 (v3.1.3, 24 h) et .40 (v3.1.5, 24 h). À la fin, produire le rapport, confirmer ou non : pas de 10 MHz (sur le .41), mémoire des tensions `at_vmap`, recalage des 6 h. Puis **reproposer ces pistes** à l'utilisateur :

- **Simples** : 1. réglage fin du ventilateur / cible de température (le .40 sature à 99 %, régulateur 75 °C) ; 2. mémoriser aussi les échecs (tension instable par fréquence) ; 3. plafond ou limite J/TH propre à chaque appareil (.40 : 23,8 W contre 20,4 W sur le .41 à 690 MHz).
- **Moyennes** : 4. difficulté de partage adaptée au pool (solo à 250 000) ; 5. réglage fin des registres de l'ASIC (domaines de tension, seuils) ; 6. rapport automatique de fin de suivi.
- **Complexes** : 7. autotune par domaine de l'ASIC ; 8. modèle thermique anticipant la température ambiante ; 9. export des mesures vers Prometheus / Grafana.

Prochaine version : v3.1.6-4RIS (développée sur le .40).

## v3.1.8-4RIS (25/12/2026) - ExtraBoard, i18n, Greetings, Système
Carte Pool enrichie, menu ExtraBoard, panneau Aperçu (Système), page Greetings, langues FR/EN/US/ES/PT. Voir releases\v3.1.8-4RIS\RELEASE.md. Pas de gain de hashrate (interface uniquement).


## v3.1.9-4RIS (25/12/2026) - Correctif axe temps ExtraBoard
Axe X borné exactement à la période choisie (1H/2H/3H). Voir releases\v3.1.9-4RIS\RELEASE.md. Interface uniquement.


## v3.1.10-4RIS — pistes 4, 6, 9 (difficulté auto, rapport auto, /metrics Prometheus)
## v3.1.11-4RIS — pistes 7, 8 (équilibre des domaines, modèle thermique)
Voir releases\v3.1.10-4RIS et v3.1.11-4RIS (RELEASE.md). Reste : piste 5 (registres ASIC, v3.1.12).

## v3.1.12-4RIS — statistiques pistes 1-9 (ExtraBoard), menu ChangeLog, mise à jour via GitHub Oxyzen-Chris/ESP-Miner-4RIS. Interface uniquement. SHA-256 90A5C89A2EBE9484E98E218EE6F6E04B05C4C08E118677835D9BB6D2A4C2E871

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

# v3.1.14-4RIS - Suivi du registre de delai d'horloge

- ExtraBoard, carte 5 : liste deroulante du registre de delai d'horloge (0x10 ou 0x08), valeur appliquee reellement (`asicClkDelayApplied`), activation Activer/Desactiver, popup de redemarrage Oui/Non.
- Nouvelle rubrique "5 - Suivi des registres de l'ASIC" : statistiques depuis le dernier redemarrage (duree, echantillons, erreurs moyenne/pic, hashrate moyen) et graphique erreurs / hashrate avec reference 1,38 %.
- API : nouveau champ `asicClkDelayApplied`.
- Mesure d'1 h avec 0x08 en cours sur le .37 (resultats dans la prochaine version).

SHA-256 esp-miner.bin : 97F2066BA3E3413AC3BA6F8FF0B3210242F343DB4596416DA165CFEFB817B188

# v3.1.15-4RIS - Carte "Divers" (hashes et blocs) dans ExtraBoard

- Nouvelle carte "Divers" a droite de "9 - Export Prometheus" : hashes totaux (2^x), bloc en cours, blocs parcourus depuis le demarrage, hashes sur ce bloc, jobs envoyes, difficulte reseau, shares acceptes, blocs trouves.
- Entete du job en cours (equation SHA256(SHA256(entete)) <= cible) : version, bloc precedent, racine de Merkle, heure, nBits, job id / extranonce2 (Stratum V1).
- API : blockHashes, blocksWorked, blockJobs, jobPrevHash, jobMerkleRoot, jobVersion, jobNbits, jobNtime, jobId, jobExtranonce2.
- Mesure 0x08 sur ~53 min (.37, 690 MHz / 1080 mV, 213 echantillons) : erreurs moyennes 0,99 % (mediane 0,89 %, pic 2,55 %), 1406 GH/s. Test de 5 min precedent : 1,38 %.

SHA-256 esp-miner.bin : CEFB21EEF841E6EF178370A440DAB06B5DFA290282C9285AC11E37F9C833DC73

# v3.1.16-4RIS - Info-bulles sur la carte Divers

- Carte "Divers" : au survol de "Hashes totaux" (2^x) et "Hashes sur ce bloc", la valeur complete s'affiche en info-bulle.
- Le registre de delai d'horloge reste a 0x08 (active) sur le .37 pour observation.

SHA-256 esp-miner.bin : 18586F52FC658AB0323C0679C075D926CDEDFFA8B145BBD0E1D2AB98099B86D1

# v3.1.17-4RIS - Lien vers l'explorateur de blocs

- Carte "Divers" : lien "Dernier bloc mine" vers mempool.space (page du bloc precedent : mineur/pool et adresse de recompense).

SHA-256 esp-miner.bin : 6CE060461D7954FABDDCE41FBACF7C80589054812414FB2D017D29DA27CE9E9C

# v3.1.18-4RIS - Choix du pool depuis ExtraBoard

- ExtraBoard, carte Pool : liste deroulante Principal/Secours pour changer de pool (comme le tableau de bord classique) ; une fenetre propose de redemarrer (Oui/Non).
- Le message 'Using fallback pool' venait du reglage 'useFallbackStratum' reste sur Secours : il disparait en repassant sur Principal.

SHA-256 esp-miner.bin : 2BF9461866CBAD697662D4803FD6830ACA8C0AB9B185F41E37C0CFF53E21D2B2

# v3.1.20-4RIS - Ecran LCD personnalisable (gothique)

- Texte d'identification : '4RiS Mine' en police gothique (UnifrakturCook) au lieu de 'Hi', taille auto-ajustee a l'ecran.
- Page Systeme : nouvelle carte 'Ecran a cristaux liquides' avec ecran virtuel, texte (16 car. max), taille de police (16-28) et envoi vers l'ecran reel.
- Texte defilant (64 car. max, 8 s max) avec option d'activation au demarrage.
- Nouveaux reglages API : lcdText, lcdFontSize, lcdScrollText, lcdScrollEnabled ; POST /api/system/identify?mode=scroll.

SHA-256 esp-miner.bin : 0BA3669FDAD8F475299AF5A27C40BEEE0A1E20DF4FDBC88D2151C3B346725E78

# v3.1.21-4RIS - Fiabilité des shares, historique 24h/7j et santé

- Anti-doublon de shares : anneau de 64 empreintes (job, extranonce2, ntime, nonce, version) ; une share identique n'est plus soumise au pool. Compteur `duplicateSharesAvoided` affiché en rouge dans la carte Shares de l'ExtraBoard.
- Stratum : validation stricte de `mining.notify` (types, longueur du prev_block_hash, branches merkle) avant toute allocation ; job mal formé rejeté proprement. Tests unitaires ajoutés.
- Autotune : distinction erreurs ASIC / erreurs UART. Des erreurs UART seules provoquent un recul sans monter la tension ni marquer la tension comme mauvaise. Dernière action et raison exposées (`autotuneAction`, `autotuneReasonCode`).
- Historique long terme en PSRAM : 24 h (pas de 60 s) et 7 j (pas de 10 min), nouvelle API `GET /api/system/history?range=24h|7d` ; boutons 24H et 7D dans l'ExtraBoard (remis à zéro au redémarrage).
- Journal des événements pool (connexion, bascule secours/principal, pause, reprise, échec) : champ `poolEvents` et carte « Événements du pool ».
- ExtraBoard : carte Santé (score /100 et alertes), export de diagnostic JSON sans données personnelles, bandeau d'état rapide sur mobile, graphiques décimés, heures au format de la langue.
- Robustesse : mutex identify/écran LCD, comparaisons NVS protégées, enregistrement des routes HTTP vérifié (32 handlers max), fuite d'abonnements corrigée sur la page Mise à jour, garde sur le chargement de la police LCD.
- Mise à jour GitHub : cache 30 min des releases (mémoire + localStorage) pour éviter la limite de requêtes de l'API GitHub.
- Page Système : nombres au format de la langue choisie ; corrections NG8102 ; traductions FR/ES/PT des nouveaux libellés.

SHA-256 esp-miner.bin : 024747b33e57a7a360e7bdfeb331342c5793a9187d5c2e13453e86093bf34e33

# v3.1.22-4RIS - Mode chasse au bloc et robustesse

- **Mode chasse au bloc** (autotune) : plafond configurable 690–800 MHz (défaut 750), limites douces 60 °C / VR 82 °C / 28 W, limite J/TH ignorée. Testé sur le .41 : 745 MHz / 1120 mV, ~+5 % de hashrate mesuré, 0 résultat périmé.
- Carte « Chances de bloc » et carte « Mode chasse » dans le tableau de bord avancé ; ligne « Résultats de job périmés » dans la carte Shares.
- Nouveaux compteurs API : asicJobResults, invalidJobResults, lowDiffResults, autotuneHunt, autotuneHuntMaxFreq.
- Sécurité Stratum V2 : rejet d'un extranonce_size nul ou > 32 octets (dépassement de tampon évité).
- Coinbase : validation stricte des longueurs hex ; un job invalide est ignoré au lieu d'être envoyé à l'ASIC.
- File de travail : destructeur par élément (pas de fuite ni de mauvaise libération lors d'un changement de protocole).
- UI : nettoyage des abonnements (Pool, Paramètres), wss:// en HTTPS, debounce du graphique de l'accueil, ordre des réponses du flux live, Chart.js allégé, validation du localStorage, alerte « bloc trouvé » accessible (aria-live).

SHA-256 esp-miner.bin : 19c739b7867270eec8c62f50ed89cf84f8c5d611d3b27e3bef97a347d76acd2a

# v3.1.23-4RIS - Marge thermique chasse, robustesse et vue flotte

- Mode chasse : limite ASIC réglable de 60 à 66 °C (62 °C par défaut, limite dure +4 °C), clé NVS `at_htemp` / API `autotuneHuntTemp`. Le .41 tient 750 MHz (1508 GH/s sur 1 h, 15,4 J/TH, ASIC 60 °C)
- Redémarrage ASIC : nouvelles tentatives avec attente croissante (30 s à 10 min) si l'ASIC ne repart pas après une pause ou une surchauffe ; compteur `asicRestartFailures`
- Serveur HTTP : lecture complète des corps de requête reçus en plusieurs morceaux (PATCH système, pools, boot, thème)
- Remise à zéro d'extranonce2 atomique entre les tâches Stratum et la création des jobs
- Swarm : vue de la flotte (part de hashrate, mesuré/théorique, J/TH, ASIC/VR, mode chasse, score de santé, chances de bloc)
- Enhanced dashboard : graphiques « hashrate effectif vs théorique » et « température vs fréquence », sélecteur de limite ASIC chasse, alerte si les statistiques sont indisponibles
- Interface plus légère : classement rafraîchi toutes les 30 s (en pause si onglet masqué), plus de double requête initiale, journal et historique bornés
- Menus déroulants lisibles (couleurs du thème au lieu de texte blanc sur fond blanc)

SHA-256 esp-miner.bin : d258a5fac41057a98a360b769ac0be9f92fbc1c4daec056782f7c1ae3cc2da09


# v3.1.24-4RIS - Menus autotune et share automatique, nom de fichier OTA

- Tableau de bord : menus Activer/Désactiver pour l'autotune et pour la difficulté de share automatique (ils n'existaient qu'en lecture seule)
- Page « Mettre à jour » : accepte les fichiers renommés par le navigateur (`esp-miner (1).bin`)
- Menus déroulants lisibles : couleurs du thème (v3.1.23 y est déjà corrigé côté CSS)

SHA-256 esp-miner.bin : 92258ea3abe55461be879dd7762c1c39eea6edebf0e33da355e01df8e81583aa


# v3.1.25-4RIS - Coinbase décodée, preuve du meilleur share, briques déplaçables

- ExtraBoard rubrique 6 : transaction coinbase décodée (hauteur, signature du pool, sorties, adresse du portefeuille, scriptPubKey hex et décodé, transaction complète)
- ExtraBoard rubrique 7 : preuve du meilleur share de la session, recalcul des SHA-256 dans le navigateur (coinbase, chaîne merkle, en-tête 80 octets, hash, difficulté)
- Nouvel endpoint GET /api/system/proof (template de bloc courant et instantané du meilleur share)
- ExtraBoard : toutes les briques (cartes et graphiques) se déplacent à la souris au sein de leur groupe, disposition mémorisée, bouton de remise à zéro
- Limite : le meilleur share est perdu au redémarrage ; la coinbase du share peut être indisponible si le template a changé

SHA-256 esp-miner.bin : f520830a687188286808f2a879d8ff35c5a97dd50cea130cf70ef06b6fd753b2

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
# v3.1.27-4RIS - Flotte : hashrate combiné de tous les appareils

- ExtraBoard : nouvelle section « Flotte · Hashrate combiné » : appareils en ligne, hashrate combiné (instantané et moyenne 1 h), puissance totale, J/TH moyen, temps moyen par bloc et chance par jour / mois / an de la flotte
- Tableau par appareil : nom, IP, fréquence / tension, GH/s, ASIC / VR, puissance, erreurs, version, mode chasse ; lignes en rouge si hors ligne ou trop chaud
- Liste des appareils (IP ou hôte séparés par des virgules) mémorisée dans le navigateur ; le navigateur interroge directement chaque appareil (CORS réseau local déjà autorisé), rafraîchissement toutes les 10 s
- Précision : chaque ASIC tire indépendamment, les chances de la flotte sont celles du hashrate additionné (aucun gain supplémentaire à « fusionner » les machines) ; chaque appareil reçoit son propre extranonce, aucun travail dupliqué
- Aucun changement de firmware côté minage
- Testé sur les 5 appareils : 7,24 TH/s combinés, 112 W, 15,5 J/TH, ~2 344 ans par bloc

SHA-256 esp-miner.bin : 822eb4a36a99e8785684729bddd1fe877e93c0ef44fee6a3b75273670054d6b3
# v3.1.28-4RIS - Flotte : scan automatique du réseau local

- ExtraBoard > Flotte : détection automatique des mineurs du réseau local (sous-réseau /24, comme la page Swarm), au premier affichage dans un navigateur
- Bouton « Scanner le réseau » pour relancer la détection ; les appareils trouvés sont ajoutés à la liste (triée, mémorisée dans le navigateur)
- Les mineurs non 4RIS (ex. Napoleon3, Quantum en v1.1.3) sont inclus : le hashrate combiné passe à ~16,9 TH/s sur 7 appareils
- Si la page est ouverte par un nom d'hôte, le sous-réseau est déduit de l'IP de l'appareil
- Traductions FR/ES/PT ; aucun changement de firmware côté minage
- Testé : 7/7 appareils trouvés, 67 tests unitaires OK, déployé sur .41 .40 .37 .35 .38

SHA-256 esp-miner.bin : 6d5f51192d6f72b9ecb030b4f8e280d5f9e96f9400b4db6720c8f4b573ec4f26
