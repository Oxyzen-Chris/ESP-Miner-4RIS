# v3.1.15-4RIS - Carte "Divers" (hashes et blocs) dans ExtraBoard

- Nouvelle carte "Divers" a droite de "9 - Export Prometheus" : hashes totaux (2^x), bloc en cours, blocs parcourus depuis le demarrage, hashes sur ce bloc, jobs envoyes, difficulte reseau, shares acceptes, blocs trouves.
- Entete du job en cours (equation SHA256(SHA256(entete)) <= cible) : version, bloc precedent, racine de Merkle, heure, nBits, job id / extranonce2 (Stratum V1).
- API : blockHashes, blocksWorked, blockJobs, jobPrevHash, jobMerkleRoot, jobVersion, jobNbits, jobNtime, jobId, jobExtranonce2.
- Mesure 0x08 sur ~53 min (.37, 690 MHz / 1080 mV, 213 echantillons) : erreurs moyennes 0,99 % (mediane 0,89 %, pic 2,55 %), 1406 GH/s. Test de 5 min precedent : 1,38 %.

SHA-256 esp-miner.bin : CEFB21EEF841E6EF178370A440DAB06B5DFA290282C9285AC11E37F9C833DC73
