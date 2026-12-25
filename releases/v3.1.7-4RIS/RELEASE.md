# v3.1.7-4RIS

Version interface (aucun changement du réglage ASIC ni de l'autotune par rapport à la v3.1.6).

- SHA-256 : 5D7C53B3C37E6C980A2D12D01DAE69D05537F88BE917D32AACDC78C2D6E9F640
- Contenu : EnhancedDashBoard (/enhanced), sélecteur du tableau de bord par défaut, logo 4RiS, courbes et statistiques autotune/UART/latence, nouveaux champs API (voir CHANGELOG_4RIS.md).
- Testée sur : 192.168.1.37 (Gamma 602). Champs API vérifiés ; rendu visuel à valider.
- Retour arrière : OTA de releases\v3.1.6-4RIS\esp-miner.bin (réglages conservés).
- Installation : scripts\ota_update.ps1 -Ip <ip> -Bin releases\v3.1.7-4RIS\esp-miner.bin
