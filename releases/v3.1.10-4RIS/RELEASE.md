# v3.1.10-4RIS — pistes 4, 6, 9

- Piste 4 : difficulté de share automatique (`autoShareDiff`, NVS `at_adiff`, désactivée par défaut). Cible 1 share / 4 s, puissance de 2 entre 256 et 16384, hystérésis, Stratum V1 uniquement. Gain attendu faible sur un pool déjà à ~1000.
- Piste 6 : `scripts\make_report.ps1` génère automatiquement le rapport de fin de suivi.
- Piste 9 : endpoint Prometheus `/metrics` (tous les champs numériques de `/api/system/info`).
- SHA-256 : `1FF6A276C4763F1071530130BE194E8703FD946DC9FD704BA700FA9449858A9C`
- Testé sur le .37 : `/metrics` OK (92 lignes).
