# v3.1.5-4RIS — Mémoire des tensions, pas de 10 MHz, recalage périodique

1. Mémoire des tensions par fréquence (`at_vmap`) : la plus basse tension validée à chaque fréquence survit aux redémarrages. Une entrée devenue instable ou marginale est effacée.
2. Montée par pas de 10 MHz quand le plafond est à 20 MHz ou plus et que les erreurs restent ≤ 1,0 %, puis pas de 5 MHz près du plafond. Après un échec, retour au dernier point validé.
3. Recalage de la tension toutes les 6 h, au plafond de fréquence et à l'état stable.

Mesuré sur le .40 : 610 MHz / 1090 mV mémorisé dès la première fenêtre après la mise à jour.
