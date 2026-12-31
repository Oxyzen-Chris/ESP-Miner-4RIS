# v3.1.25-4RIS - Coinbase décodée, preuve du meilleur share, briques déplaçables

- ExtraBoard rubrique 6 : transaction coinbase décodée (hauteur, signature du pool, sorties, adresse du portefeuille, scriptPubKey hex et décodé, transaction complète)
- ExtraBoard rubrique 7 : preuve du meilleur share de la session, recalcul des SHA-256 dans le navigateur (coinbase, chaîne merkle, en-tête 80 octets, hash, difficulté)
- Nouvel endpoint GET /api/system/proof (template de bloc courant et instantané du meilleur share)
- ExtraBoard : toutes les briques (cartes et graphiques) se déplacent à la souris au sein de leur groupe, disposition mémorisée, bouton de remise à zéro
- Limite : le meilleur share est perdu au redémarrage ; la coinbase du share peut être indisponible si le template a changé

SHA-256 esp-miner.bin : f520830a687188286808f2a879d8ff35c5a97dd50cea130cf70ef06b6fd753b2