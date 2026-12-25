// Критичні діалоги працюють незалежно від рушія та мережевого завантаження мов.
'use strict';
(() => {
  const messages = {
  "en": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU COULD NOT START. UPDATE YOUR BROWSER AND GRAPHICS DRIVER.",
    "loading error": "LOADING ERROR",
    "match startup error": "MATCH STARTUP ERROR",
    "graphics context lost": "GRAPHICS CONTEXT LOST",
    "restart game": "RESTART GAME",
    "reload game": "RELOAD GAME",
    "material textures failed to load. reload the game.": "MATERIAL TEXTURES FAILED TO LOAD. RELOAD THE GAME.",
    "could not load this section. try reopening it or reloading the game.": "COULD NOT LOAD THIS SECTION. TRY REOPENING IT OR RELOADING THE GAME.",
    "close": "CLOSE",
    "notice": "NOTICE",
    "confirm action": "CONFIRM ACTION",
    "cancel": "CANCEL",
    "confirm": "CONFIRM",
    "try again": "TRY AGAIN",
    "main menu": "MAIN MENU",
    "retry is unavailable": "RETRY IS UNAVAILABLE",
    "training range loading error": "TRAINING RANGE LOADING ERROR",
    "could not start the battle. stage: ": "COULD NOT START THE BATTLE. STAGE: ",
    "could not prepare the range. stage: ": "COULD NOT PREPARE THE RANGE. STAGE: ",
    "connection error": "CONNECTION ERROR",
    "connection lost": "CONNECTION LOST",
    "connection closed": "CONNECTION CLOSED",
    "disconnected": "DISCONNECTED",
    "network unavailable": "NETWORK UNAVAILABLE",
    "the server is not available. try again.": "THE SERVER IS NOT AVAILABLE. TRY AGAIN.",
    "could not connect to the server. try again.": "COULD NOT CONNECT TO THE SERVER. TRY AGAIN.",
    "the connection to the server ended. try joining again.": "THE CONNECTION TO THE SERVER ENDED. TRY JOINING AGAIN.",
    "the server owner removed you from the match.": "THE SERVER OWNER REMOVED YOU FROM THE MATCH.",
    "the relay disconnected. try creating the server again.": "THE RELAY DISCONNECTED. TRY CREATING THE SERVER AGAIN.",
    "the internet connection is not ready. try again when connected.": "THE INTERNET CONNECTION IS NOT READY. TRY AGAIN WHEN CONNECTED.",
    "the server owner removed you from the server.": "THE SERVER OWNER REMOVED YOU FROM THE SERVER.",
    "fullscreen": "FULLSCREEN",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "COULD NOT CHANGE FULLSCREEN MODE. USE YOUR BROWSER CONTROLS. PRESS ESC TO EXIT.",
    "host is not responding. try joining again.": "HOST IS NOT RESPONDING. TRY JOINING AGAIN.",
    "no internet connection": "NO INTERNET CONNECTION",
    "download interrupted": "DOWNLOAD INTERRUPTED",
    "check your internet connection and try again.": "CHECK YOUR INTERNET CONNECTION AND TRY AGAIN.",
    "could not download map resources. check your connection and try again.": "COULD NOT DOWNLOAD MAP RESOURCES. CHECK YOUR CONNECTION AND TRY AGAIN.",
    "could not start the game. reload the game and try again.": "COULD NOT START THE GAME. RELOAD THE GAME AND TRY AGAIN.",
    "the game encountered an unexpected error. restart the game.": "THE GAME ENCOUNTERED AN UNEXPECTED ERROR. RESTART THE GAME."
  },
  "uk": {
    "webgpu could not start. update your browser and graphics driver.": "НЕ ВДАЛОСЯ ЗАПУСТИТИ WEBGPU. ОНОВІТЬ БРАУЗЕР І ДРАЙВЕР ВІДЕОКАРТИ.",
    "loading error": "ПОМИЛКА ЗАВАНТАЖЕННЯ",
    "match startup error": "ПОМИЛКА ЗАПУСКУ МАТЧУ",
    "graphics context lost": "ВТРАЧЕНО ГРАФІЧНИЙ КОНТЕКСТ",
    "restart game": "ПЕРЕЗАПУСТИТИ ГРУ",
    "reload game": "ПЕРЕЗАВАНТАЖИТИ ГРУ",
    "material textures failed to load. reload the game.": "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ ТЕКСТУРИ МАТЕРІАЛІВ. ПЕРЕЗАВАНТАЖТЕ ГРУ.",
    "could not load this section. try reopening it or reloading the game.": "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ РОЗДІЛ. ВІДКРИЙТЕ ЙОГО ПОВТОРНО АБО ПЕРЕЗАВАНТАЖТЕ ГРУ.",
    "close": "ЗАКРИТИ",
    "notice": "ПОВІДОМЛЕННЯ",
    "confirm action": "ПІДТВЕРДЖЕННЯ ДІЇ",
    "cancel": "СКАСУВАТИ",
    "confirm": "ПІДТВЕРДИТИ",
    "try again": "СПРОБУВАТИ ЩЕ РАЗ",
    "main menu": "ГОЛОВНЕ МЕНЮ",
    "retry is unavailable": "ПОВТОРНА СПРОБА НЕДОСТУПНА",
    "training range loading error": "ПОМИЛКА ЗАВАНТАЖЕННЯ ПОЛІГОНА",
    "could not start the battle. stage: ": "НЕ ВДАЛОСЯ ЗАПУСТИТИ БІЙ. КОД ЕТАПУ: ",
    "could not prepare the range. stage: ": "НЕ ВДАЛОСЯ ПІДГОТУВАТИ ПОЛІГОН. КОД ЕТАПУ: ",
    "connection error": "ПОМИЛКА З’ЄДНАННЯ",
    "connection lost": "З'ЄДНАННЯ ВТРАЧЕНО",
    "connection closed": "З’ЄДНАННЯ ЗАКРИТО",
    "disconnected": "ВІДКЛЮЧЕНО",
    "network unavailable": "МЕРЕЖА НЕДОСТУПНА",
    "the server is not available. try again.": "СЕРВЕР НЕДОСТУПНИЙ. СПРОБУЙТЕ ЩЕ РАЗ.",
    "could not connect to the server. try again.": "НЕ ВДАЛОСЯ ПІДКЛЮЧИТИСЯ ДО СЕРВЕРА. СПРОБУЙТЕ ЩЕ РАЗ.",
    "the connection to the server ended. try joining again.": "З’ЄДНАННЯ ІЗ СЕРВЕРОМ ЗАВЕРШЕНО. СПРОБУЙТЕ ПІДКЛЮЧИТИСЯ ПОВТОРНО.",
    "the server owner removed you from the match.": "ВЛАСНИК ВІДКЛЮЧИВ ВАС ВІД СЕРВЕРА.",
    "the relay disconnected. try creating the server again.": "СЕРВЕР НЕДОСТУПНИЙ. СПРОБУЙТЕ СТВОРИТИ ЙОГО ПОВТОРНО.",
    "the internet connection is not ready. try again when connected.": "ПІДКЛЮЧЕННЯ ДО МЕРЕЖЕВОГО СЕРВЕРА ЩЕ НЕ ВСТАНОВЛЕНО. СПРОБУЙТЕ ЩЕ РАЗ.",
    "the server owner removed you from the server.": "ВЛАСНИК ВІДКЛЮЧИВ ВАС ВІД СЕРВЕРА.",
    "fullscreen": "НА ВЕСЬ ЕКРАН",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "НЕ ВДАЛОСЯ ЗМІНИТИ ПОВНОЕКРАННИЙ РЕЖИМ. СКОРИСТАЙТЕСЯ НАЛАШТУВАННЯМИ БРАУЗЕРА. ДЛЯ ВИХОДУ НАТИСНІТЬ ESC.",
    "host is not responding. try joining again.": "ХОСТ НЕ ВІДПОВІДАЄ. СПРОБУЙТЕ ПРИЄДНАТИСЯ ЗНОВУ.",
    "no internet connection": "НЕМАЄ ІНТЕРНЕТ-З’ЄДНАННЯ",
    "download interrupted": "ЗАВАНТАЖЕННЯ ПЕРЕРВАНО",
    "check your internet connection and try again.": "ПЕРЕВІРТЕ ПІДКЛЮЧЕННЯ ДО ІНТЕРНЕТУ ТА СПРОБУЙТЕ ЩЕ РАЗ.",
    "could not download map resources. check your connection and try again.": "НЕ ВДАЛОСЯ ЗАВАНТАЖИТИ РЕСУРСИ КАРТИ. ПЕРЕВІРТЕ З’ЄДНАННЯ ТА СПРОБУЙТЕ ЩЕ РАЗ.",
    "could not start the game. reload the game and try again.": "НЕ ВДАЛОСЯ ЗАПУСТИТИ ГРУ. ПЕРЕЗАВАНТАЖТЕ ЇЇ ТА СПРОБУЙТЕ ЩЕ РАЗ.",
    "the game encountered an unexpected error. restart the game.": "ВИНИКЛА НЕПЕРЕДБАЧЕНА ПОМИЛКА ГРИ. ПЕРЕЗАПУСТІТЬ ГРУ."
  },
  "de": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU KONNTE NICHT GESTARTET WERDEN. AKTUALISIERE BROWSER UND GRAFIKTREIBER.",
    "loading error": "LADEFEHLER",
    "match startup error": "FEHLER BEIM START DER PARTIE",
    "graphics context lost": "GRAFIKKONTEXT VERLOREN",
    "restart game": "SPIEL NEU STARTEN",
    "reload game": "SPIEL NEU LADEN",
    "material textures failed to load. reload the game.": "MATERIALTEXTUREN KONNTEN NICHT GELADEN WERDEN. LADE DAS SPIEL NEU.",
    "could not load this section. try reopening it or reloading the game.": "ABSCHNITT KONNTE NICHT GELADEN WERDEN. ÖFFNE IHN ERNEUT ODER LADE DAS SPIEL NEU.",
    "close": "SCHLIESSEN",
    "notice": "HINWEIS",
    "confirm action": "AKTION BESTÄTIGEN",
    "cancel": "ABBRECHEN",
    "confirm": "BESTÄTIGEN",
    "try again": "ERNEUT VERSUCHEN",
    "main menu": "HAUPTMENÜ",
    "retry is unavailable": "ERNEUTER VERSUCH NICHT VERFÜGBAR",
    "training range loading error": "FEHLER BEIM LADEN DES TRAININGSGELÄNDES",
    "could not start the battle. stage: ": "KAMPF KONNTE NICHT GESTARTET WERDEN. PHASE: ",
    "could not prepare the range. stage: ": "TRAININGSGELÄNDE KONNTE NICHT VORBEREITET WERDEN. PHASE: ",
    "connection error": "VERBINDUNGSFEHLER",
    "connection lost": "VERBINDUNG VERLOREN",
    "connection closed": "VERBINDUNG GESCHLOSSEN",
    "disconnected": "GETRENNT",
    "network unavailable": "NETZWERK NICHT VERFÜGBAR",
    "the server is not available. try again.": "SERVER NICHT VERFÜGBAR. VERSUCHE ES ERNEUT.",
    "could not connect to the server. try again.": "VERBINDUNG ZUM SERVER FEHLGESCHLAGEN. VERSUCHE ES ERNEUT.",
    "the connection to the server ended. try joining again.": "VERBINDUNG ZUM SERVER BEENDET. VERSUCHE ERNEUT BEIZUTRETEN.",
    "the server owner removed you from the match.": "DER SERVERBESITZER HAT DICH AUS DER PARTIE ENTFERNT.",
    "the relay disconnected. try creating the server again.": "RELAY-VERBINDUNG GETRENNT. VERSUCHE, DEN SERVER ERNEUT ZU ERSTELLEN.",
    "the internet connection is not ready. try again when connected.": "INTERNETVERBINDUNG NOCH NICHT BEREIT. VERSUCHE ES ERNEUT, SOBALD SIE BESTEHT.",
    "the server owner removed you from the server.": "DER SERVERBESITZER HAT DICH VOM SERVER ENTFERNT.",
    "fullscreen": "VOLLBILD",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "VOLLBILDMODUS KONNTE NICHT GEÄNDERT WERDEN. NUTZE DIE BROWSERSTEUERUNG. DRÜCKE ESC ZUM BEENDEN",
    "host is not responding. try joining again.": "HOST ANTWORTET NICHT. VERSUCHE ERNEUT BEIZUTRETEN.",
    "no internet connection": "KEINE INTERNETVERBINDUNG",
    "download interrupted": "DOWNLOAD UNTERBROCHEN",
    "check your internet connection and try again.": "ÜBERPRÜFE DEINE INTERNETVERBINDUNG UND VERSUCHE ES ERNEUT.",
    "could not download map resources. check your connection and try again.": "KARTENRESSOURCEN KONNTEN NICHT GELADEN WERDEN. PRÜFE DIE VERBINDUNG UND VERSUCHE ES ERNEUT.",
    "could not start the game. reload the game and try again.": "DAS SPIEL KONNTE NICHT GESTARTET WERDEN. LADE ES NEU UND VERSUCHE ES ERNEUT.",
    "the game encountered an unexpected error. restart the game.": "EIN UNERWARTETER SPIELFEHLER IST AUFGETRETEN. STARTE DAS SPIEL NEU."
  },
  "pl": {
    "webgpu could not start. update your browser and graphics driver.": "NIE UDAŁO SIĘ URUCHOMIĆ WEBGPU. ZAKTUALIZUJ PRZEGLĄDARKĘ I STEROWNIK GRAFIKI.",
    "loading error": "BŁĄD ŁADOWANIA",
    "match startup error": "BŁĄD URUCHAMIANIA MECZU",
    "graphics context lost": "UTRACONO KONTEKST GRAFICZNY",
    "restart game": "URUCHOM GRĘ PONOWNIE",
    "reload game": "URUCHOM GRĘ PONOWNIE",
    "material textures failed to load. reload the game.": "NIE UDAŁO SIĘ WCZYTAĆ TEKSTUR MATERIAŁÓW. URUCHOM PONOWNIE GRĘ.",
    "could not load this section. try reopening it or reloading the game.": "NIE UDAŁO SIĘ WCZYTAĆ SEKCJI. OTWÓRZ JĄ PONOWNIE LUB URUCHOM GRĘ PONOWNIE.",
    "close": "ZAMKNIJ",
    "notice": "POWIADOMIENIE",
    "confirm action": "POTWIERDŹ DZIAŁANIE",
    "cancel": "ANULUJ",
    "confirm": "POTWIERDŹ",
    "try again": "SPRÓBUJ PONOWNIE",
    "main menu": "MENU GŁÓWNE",
    "retry is unavailable": "PONOWNA PRÓBA NIEDOSTĘPNA",
    "training range loading error": "BŁĄD WCZYTYWANIA POLIGONU",
    "could not start the battle. stage: ": "NIE UDAŁO SIĘ ROZPOCZĄĆ BITWY. ETAP: ",
    "could not prepare the range. stage: ": "NIE UDAŁO SIĘ PRZYGOTOWAĆ POLIGONU. ETAP: ",
    "connection error": "BŁĄD POŁĄCZENIA",
    "connection lost": "UTRACONO POŁĄCZENIE",
    "connection closed": "POŁĄCZENIE ZAMKNIĘTE",
    "disconnected": "ROZŁĄCZONO",
    "network unavailable": "SIEĆ NIEDOSTĘPNA",
    "the server is not available. try again.": "SERWER NIEDOSTĘPNY. SPRÓBUJ PONOWNIE.",
    "could not connect to the server. try again.": "NIE UDAŁO SIĘ POŁĄCZYĆ Z SERWEREM. SPRÓBUJ PONOWNIE.",
    "the connection to the server ended. try joining again.": "POŁĄCZENIE Z SERWEREM ZAKOŃCZONE. SPRÓBUJ DOŁĄCZYĆ PONOWNIE.",
    "the server owner removed you from the match.": "WŁAŚCICIEL SERWERA USUNĄŁ CIĘ Z MECZU.",
    "the relay disconnected. try creating the server again.": "SERWER POŚREDNICZĄCY ROZŁĄCZYŁ SIĘ. SPRÓBUJ UTWORZYĆ SERWER PONOWNIE.",
    "the internet connection is not ready. try again when connected.": "POŁĄCZENIE INTERNETOWE NIE JEST GOTOWE. SPRÓBUJ PONOWNIE PO POŁĄCZENIU.",
    "the server owner removed you from the server.": "WŁAŚCICIEL USUNĄŁ CIĘ Z SERWERA.",
    "fullscreen": "PEŁNY EKRAN",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "NIE UDAŁO SIĘ ZMIENIĆ TRYBU PEŁNOEKRANOWEGO. UŻYJ USTAWIEŃ PRZEGLĄDARKI. NACIŚNIJ ESC, ABY WYJŚĆ",
    "host is not responding. try joining again.": "HOST NIE ODPOWIADA. SPRÓBUJ DOŁĄCZYĆ PONOWNIE.",
    "no internet connection": "BRAK POŁĄCZENIA Z INTERNETEM",
    "download interrupted": "POBIERANIE PRZERWANE",
    "check your internet connection and try again.": "SPRAWDŹ POŁĄCZENIE Z INTERNETEM I SPRÓBUJ PONOWNIE.",
    "could not download map resources. check your connection and try again.": "NIE UDAŁO SIĘ POBRAĆ ZASOBÓW MAPY. SPRAWDŹ POŁĄCZENIE I SPRÓBUJ PONOWNIE.",
    "could not start the game. reload the game and try again.": "NIE UDAŁO SIĘ URUCHOMIĆ GRY. PRZEŁADUJ JĄ I SPRÓBUJ PONOWNIE.",
    "the game encountered an unexpected error. restart the game.": "WYSTĄPIŁ NIEOCZEKIWANY BŁĄD GRY. URUCHOM GRĘ PONOWNIE."
  },
  "es": {
    "webgpu could not start. update your browser and graphics driver.": "NO SE PUDO INICIAR WEBGPU. ACTUALIZA EL NAVEGADOR Y EL CONTROLADOR GRÁFICO.",
    "loading error": "ERROR DE CARGA",
    "match startup error": "ERROR AL INICIAR LA PARTIDA",
    "graphics context lost": "CONTEXTO GRÁFICO PERDIDO",
    "restart game": "REINICIAR JUEGO",
    "reload game": "RECARGAR JUEGO",
    "material textures failed to load. reload the game.": "NO SE PUDIERON CARGAR LAS TEXTURAS DE LOS MATERIALES. RECARGA EL JUEGO.",
    "could not load this section. try reopening it or reloading the game.": "NO SE PUDO CARGAR LA SECCIÓN. ÁBRELA DE NUEVO O RECARGA EL JUEGO.",
    "close": "CERRAR",
    "notice": "AVISO",
    "confirm action": "CONFIRMAR ACCIÓN",
    "cancel": "CANCELAR",
    "confirm": "CONFIRMAR",
    "try again": "INTENTAR DE NUEVO",
    "main menu": "MENÚ PRINCIPAL",
    "retry is unavailable": "REINTENTO NO DISPONIBLE",
    "training range loading error": "ERROR AL CARGAR EL CAMPO DE ENTRENAMIENTO",
    "could not start the battle. stage: ": "NO SE PUDO INICIAR LA BATALLA. ETAPA: ",
    "could not prepare the range. stage: ": "NO SE PUDO PREPARAR EL CAMPO DE TIRO. ETAPA: ",
    "connection error": "ERROR DE CONEXIÓN",
    "connection lost": "CONEXIÓN PERDIDA",
    "connection closed": "CONEXIÓN CERRADA",
    "disconnected": "DESCONECTADO",
    "network unavailable": "RED NO DISPONIBLE",
    "the server is not available. try again.": "SERVIDOR NO DISPONIBLE. INTÉNTALO DE NUEVO.",
    "could not connect to the server. try again.": "NO SE PUDO CONECTAR AL SERVIDOR. INTÉNTALO DE NUEVO.",
    "the connection to the server ended. try joining again.": "LA CONEXIÓN CON EL SERVIDOR FINALIZÓ. INTENTA UNIRTE DE NUEVO.",
    "the server owner removed you from the match.": "EL PROPIETARIO DEL SERVIDOR TE HA EXPULSADO DE LA PARTIDA.",
    "the relay disconnected. try creating the server again.": "EL REPETIDOR SE DESCONECTÓ. INTENTA CREAR EL SERVIDOR DE NUEVO.",
    "the internet connection is not ready. try again when connected.": "LA CONEXIÓN A INTERNET NO ESTÁ LISTA. INTÉNTALO AL CONECTARTE.",
    "the server owner removed you from the server.": "EL PROPIETARIO TE EXPULSÓ DEL SERVIDOR.",
    "fullscreen": "PANTALLA COMPLETA",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "NO SE PUDO CAMBIAR EL MODO DE PANTALLA COMPLETA. USA LOS CONTROLES DEL NAVEGADOR. PULSA ESC PARA SALIR",
    "host is not responding. try joining again.": "EL ANFITRIÓN NO RESPONDE. INTENTA UNIRTE DE NUEVO.",
    "no internet connection": "SIN CONEXIÓN A INTERNET",
    "download interrupted": "DESCARGA INTERRUMPIDA",
    "check your internet connection and try again.": "COMPRUEBA TU CONEXIÓN A INTERNET E INTÉNTALO DE NUEVO.",
    "could not download map resources. check your connection and try again.": "NO SE PUDIERON DESCARGAR LOS RECURSOS DEL MAPA. COMPRUEBA TU CONEXIÓN E INTÉNTALO DE NUEVO.",
    "could not start the game. reload the game and try again.": "NO SE PUDO INICIAR EL JUEGO. RECARGA EL JUEGO E INTÉNTALO DE NUEVO.",
    "the game encountered an unexpected error. restart the game.": "SE PRODUJO UN ERROR INESPERADO. REINICIA EL JUEGO."
  },
  "fr": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU N’A PAS PU DÉMARRER. METTEZ À JOUR LE NAVIGATEUR ET LE PILOTE GRAPHIQUE.",
    "loading error": "ERREUR DE CHARGEMENT",
    "match startup error": "ERREUR AU DÉMARRAGE DE LA PARTIE",
    "graphics context lost": "CONTEXTE GRAPHIQUE PERDU",
    "restart game": "REDÉMARRER LE JEU",
    "reload game": "RECHARGER LE JEU",
    "material textures failed to load. reload the game.": "IMPOSSIBLE DE CHARGER LES TEXTURES DES MATÉRIAUX. RECHARGEZ LE JEU.",
    "could not load this section. try reopening it or reloading the game.": "IMPOSSIBLE DE CHARGER LA SECTION. ROUVREZ-LA OU RECHARGEZ LE JEU.",
    "close": "FERMER",
    "notice": "AVIS",
    "confirm action": "CONFIRMER L’ACTION",
    "cancel": "ANNULER",
    "confirm": "CONFIRMER",
    "try again": "RÉESSAYER",
    "main menu": "MENU PRINCIPAL",
    "retry is unavailable": "NOUVELLE TENTATIVE INDISPONIBLE",
    "training range loading error": "ERREUR DE CHARGEMENT DU STAND D’ENTRAÎNEMENT",
    "could not start the battle. stage: ": "IMPOSSIBLE DE LANCER LA BATAILLE. ÉTAPE : ",
    "could not prepare the range. stage: ": "IMPOSSIBLE DE PRÉPARER LE STAND. ÉTAPE : ",
    "connection error": "ERREUR DE CONNEXION",
    "connection lost": "CONNEXION PERDUE",
    "connection closed": "CONNEXION FERMÉE",
    "disconnected": "DÉCONNECTÉ",
    "network unavailable": "RÉSEAU INDISPONIBLE",
    "the server is not available. try again.": "SERVEUR INDISPONIBLE. RÉESSAYEZ.",
    "could not connect to the server. try again.": "IMPOSSIBLE DE SE CONNECTER AU SERVEUR. RÉESSAYEZ.",
    "the connection to the server ended. try joining again.": "LA CONNEXION AU SERVEUR A PRIS FIN. ESSAYEZ DE REJOINDRE À NOUVEAU.",
    "the server owner removed you from the match.": "LE PROPRIÉTAIRE DU SERVEUR VOUS A EXPULSÉ DE LA PARTIE.",
    "the relay disconnected. try creating the server again.": "LE RELAIS S’EST DÉCONNECTÉ. ESSAYEZ DE CRÉER À NOUVEAU LE SERVEUR.",
    "the internet connection is not ready. try again when connected.": "LA CONNEXION INTERNET N’EST PAS PRÊTE. RÉESSAYEZ UNE FOIS CONNECTÉ.",
    "the server owner removed you from the server.": "LE PROPRIÉTAIRE VOUS A EXCLU DU SERVEUR.",
    "fullscreen": "PLEIN ÉCRAN",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "IMPOSSIBLE DE MODIFIER LE PLEIN ÉCRAN. UTILISEZ LES COMMANDES DU NAVIGATEUR. APPUYEZ SUR ÉCHAP POUR QUITTER",
    "host is not responding. try joining again.": "L’HÔTE NE RÉPOND PAS. ESSAYEZ DE REJOINDRE À NOUVEAU.",
    "no internet connection": "PAS DE CONNEXION INTERNET",
    "download interrupted": "TÉLÉCHARGEMENT INTERROMPU",
    "check your internet connection and try again.": "VÉRIFIEZ VOTRE CONNEXION INTERNET ET RÉESSAYEZ.",
    "could not download map resources. check your connection and try again.": "IMPOSSIBLE DE TÉLÉCHARGER LES RESSOURCES DE LA CARTE. VÉRIFIEZ VOTRE CONNEXION ET RÉESSAYEZ.",
    "could not start the game. reload the game and try again.": "IMPOSSIBLE DE DÉMARRER LE JEU. RECHARGEZ-LE ET RÉESSAYEZ.",
    "the game encountered an unexpected error. restart the game.": "UNE ERREUR INATTENDUE EST SURVENUE. REDÉMARREZ LE JEU."
  },
  "pt-BR": {
    "webgpu could not start. update your browser and graphics driver.": "NÃO FOI POSSÍVEL INICIAR O WEBGPU. ATUALIZE O NAVEGADOR E O DRIVER DE VÍDEO.",
    "loading error": "ERRO DE CARREGAMENTO",
    "match startup error": "ERRO AO INICIAR A PARTIDA",
    "graphics context lost": "CONTEXTO GRÁFICO PERDIDO",
    "restart game": "REINICIAR JOGO",
    "reload game": "RECARREGAR JOGO",
    "material textures failed to load. reload the game.": "FALHA AO CARREGAR TEXTURAS DOS MATERIAIS. RECARREGUE O JOGO.",
    "could not load this section. try reopening it or reloading the game.": "NÃO FOI POSSÍVEL CARREGAR A SEÇÃO. ABRA-A NOVAMENTE OU RECARREGUE O JOGO.",
    "close": "FECHAR",
    "notice": "AVISO",
    "confirm action": "CONFIRMAR AÇÃO",
    "cancel": "CANCELAR",
    "confirm": "CONFIRMAR",
    "try again": "TENTAR NOVAMENTE",
    "main menu": "MENU PRINCIPAL",
    "retry is unavailable": "NOVA TENTATIVA INDISPONÍVEL",
    "training range loading error": "ERRO AO CARREGAR O CAMPO DE TREINAMENTO",
    "could not start the battle. stage: ": "NÃO FOI POSSÍVEL INICIAR A BATALHA. ETAPA: ",
    "could not prepare the range. stage: ": "NÃO FOI POSSÍVEL PREPARAR O CAMPO DE TIRO. ETAPA: ",
    "connection error": "ERRO DE CONEXÃO",
    "connection lost": "CONEXÃO PERDIDA",
    "connection closed": "CONEXÃO ENCERRADA",
    "disconnected": "DESCONECTADO",
    "network unavailable": "REDE INDISPONÍVEL",
    "the server is not available. try again.": "SERVIDOR INDISPONÍVEL. TENTE NOVAMENTE.",
    "could not connect to the server. try again.": "NÃO FOI POSSÍVEL CONECTAR AO SERVIDOR. TENTE NOVAMENTE.",
    "the connection to the server ended. try joining again.": "A CONEXÃO COM O SERVIDOR FOI ENCERRADA. TENTE ENTRAR NOVAMENTE.",
    "the server owner removed you from the match.": "O DONO DO SERVIDOR REMOVEU VOCÊ DA PARTIDA.",
    "the relay disconnected. try creating the server again.": "O RELAY DESCONECTOU. TENTE CRIAR O SERVIDOR NOVAMENTE.",
    "the internet connection is not ready. try again when connected.": "A CONEXÃO COM A INTERNET NÃO ESTÁ PRONTA. TENTE NOVAMENTE QUANDO ESTIVER CONECTADO.",
    "the server owner removed you from the server.": "O PROPRIETÁRIO REMOVEU VOCÊ DO SERVIDOR.",
    "fullscreen": "TELA CHEIA",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "NÃO FOI POSSÍVEL ALTERAR A TELA CHEIA. USE OS CONTROLES DO NAVEGADOR. PRESSIONE ESC PARA SAIR",
    "host is not responding. try joining again.": "O ANFITRIÃO NÃO RESPONDE. TENTE ENTRAR NOVAMENTE.",
    "no internet connection": "SEM CONEXÃO COM A INTERNET",
    "download interrupted": "DOWNLOAD INTERROMPIDO",
    "check your internet connection and try again.": "VERIFIQUE SUA CONEXÃO COM A INTERNET E TENTE NOVAMENTE.",
    "could not download map resources. check your connection and try again.": "NÃO FOI POSSÍVEL BAIXAR OS RECURSOS DO MAPA. VERIFIQUE A CONEXÃO E TENTE NOVAMENTE.",
    "could not start the game. reload the game and try again.": "NÃO FOI POSSÍVEL INICIAR O JOGO. RECARREGUE-O E TENTE NOVAMENTE.",
    "the game encountered an unexpected error. restart the game.": "OCORREU UM ERRO INESPERADO. REINICIE O JOGO."
  },
  "tr": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU BAŞLATILAMADI. TARAYICIYI VE GRAFİK SÜRÜCÜSÜNÜ GÜNCELLE.",
    "loading error": "YÜKLEME HATASI",
    "match startup error": "MAÇ BAŞLATMA HATASI",
    "graphics context lost": "GRAFİK BAĞLAMI KAYBOLDU",
    "restart game": "OYUNU YENİDEN BAŞLAT",
    "reload game": "OYUNU YENİDEN YÜKLE",
    "material textures failed to load. reload the game.": "MALZEME DOKULARI YÜKLENEMEDİ. OYUNU YENİDEN YÜKLEYİN.",
    "could not load this section. try reopening it or reloading the game.": "BÖLÜM YÜKLENEMEDİ. YENİDEN AÇMAYI VEYA OYUNU YENİDEN YÜKLEMEYİ DENEYİN.",
    "close": "KAPAT",
    "notice": "BİLDİRİM",
    "confirm action": "İŞLEMİ ONAYLA",
    "cancel": "İPTAL",
    "confirm": "ONAYLA",
    "try again": "TEKRAR DENE",
    "main menu": "ANA MENÜ",
    "retry is unavailable": "YENİDEN DENEME KULLANILAMIYOR",
    "training range loading error": "EĞİTİM ALANI YÜKLEME HATASI",
    "could not start the battle. stage: ": "SAVAŞ BAŞLATILAMADI. AŞAMA: ",
    "could not prepare the range. stage: ": "EĞİTİM ALANI HAZIRLANAMADI. AŞAMA: ",
    "connection error": "BAĞLANTI HATASI",
    "connection lost": "BAĞLANTI KESİLDİ",
    "connection closed": "BAĞLANTI KAPATILDI",
    "disconnected": "BAĞLANTI KESİLDİ",
    "network unavailable": "AĞ KULLANILAMIYOR",
    "the server is not available. try again.": "SUNUCU KULLANILAMIYOR. TEKRAR DENEYİN.",
    "could not connect to the server. try again.": "SUNUCUYA BAĞLANILAMADI. TEKRAR DENEYİN.",
    "the connection to the server ended. try joining again.": "SUNUCU BAĞLANTISI SONA ERDİ. TEKRAR KATILMAYI DENEYİN.",
    "the server owner removed you from the match.": "SUNUCU SAHİBİ SİZİ MAÇTAN ÇIKARDI.",
    "the relay disconnected. try creating the server again.": "AKTARICI BAĞLANTISI KESİLDİ. SUNUCUYU YENİDEN OLUŞTURMAYI DENEYİN.",
    "the internet connection is not ready. try again when connected.": "İNTERNET BAĞLANTISI HAZIR DEĞİL. BAĞLANINCA TEKRAR DENEYİN.",
    "the server owner removed you from the server.": "SUNUCU SAHİBİ SİZİ SUNUCUDAN ÇIKARDI.",
    "fullscreen": "TAM EKRAN",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "TAM EKRAN MODU DEĞİŞTİRİLEMEDİ. TARAYICI KONTROLLERİNİ KULLANIN. ÇIKMAK İÇİN ESC TUŞUNA BASIN",
    "host is not responding. try joining again.": "ANA MAKİNE YANIT VERMİYOR. YENİDEN KATILMAYI DENEYİN.",
    "no internet connection": "İNTERNET BAĞLANTISI YOK",
    "download interrupted": "İNDİRME KESİNTİYE UĞRADI",
    "check your internet connection and try again.": "İNTERNET BAĞLANTINIZI KONTROL EDİP TEKRAR DENEYİN.",
    "could not download map resources. check your connection and try again.": "HARİTA KAYNAKLARI İNDİRİLEMEDİ. BAĞLANTINIZI KONTROL EDİP TEKRAR DENEYİN.",
    "could not start the game. reload the game and try again.": "OYUN BAŞLATILAMADI. OYUNU YENİDEN YÜKLEYİP TEKRAR DENEYİN.",
    "the game encountered an unexpected error. restart the game.": "BEKLENMEYEN BİR OYUN HATASI OLUŞTU. OYUNU YENİDEN BAŞLATIN."
  },
  "it": {
    "webgpu could not start. update your browser and graphics driver.": "IMPOSSIBILE AVVIARE WEBGPU. AGGIORNA IL BROWSER E IL DRIVER GRAFICO.",
    "loading error": "ERRORE DI CARICAMENTO",
    "match startup error": "ERRORE DI AVVIO DELLA PARTITA",
    "graphics context lost": "CONTESTO GRAFICO PERSO",
    "restart game": "RIAVVIA IL GIOCO",
    "reload game": "RICARICA IL GIOCO",
    "material textures failed to load. reload the game.": "IMPOSSIBILE CARICARE LE TEXTURE DEI MATERIALI. RICARICA IL GIOCO.",
    "could not load this section. try reopening it or reloading the game.": "IMPOSSIBILE CARICARE LA SEZIONE. RIAPRILA O RICARICA IL GIOCO.",
    "close": "CHIUDI",
    "notice": "AVVISO",
    "confirm action": "CONFERMA AZIONE",
    "cancel": "ANNULLA",
    "confirm": "CONFERMA",
    "try again": "RIPROVA",
    "main menu": "MENU PRINCIPALE",
    "retry is unavailable": "NUOVO TENTATIVO NON DISPONIBILE",
    "training range loading error": "ERRORE DI CARICAMENTO DEL POLIGONO",
    "could not start the battle. stage: ": "IMPOSSIBILE INIZIARE LA BATTAGLIA. FASE: ",
    "could not prepare the range. stage: ": "IMPOSSIBILE PREPARARE IL POLIGONO. FASE: ",
    "connection error": "ERRORE DI CONNESSIONE",
    "connection lost": "CONNESSIONE PERSA",
    "connection closed": "CONNESSIONE CHIUSA",
    "disconnected": "DISCONNESSO",
    "network unavailable": "RETE NON DISPONIBILE",
    "the server is not available. try again.": "SERVER NON DISPONIBILE. RIPROVA.",
    "could not connect to the server. try again.": "IMPOSSIBILE CONNETTERSI AL SERVER. RIPROVA.",
    "the connection to the server ended. try joining again.": "CONNESSIONE AL SERVER TERMINATA. RIPROVA A UNIRTI.",
    "the server owner removed you from the match.": "IL PROPRIETARIO DEL SERVER TI HA ESPULSO DALLA PARTITA.",
    "the relay disconnected. try creating the server again.": "IL RELAY SI È DISCONNESSO. PROVA A RICREARE IL SERVER.",
    "the internet connection is not ready. try again when connected.": "CONNESSIONE INTERNET NON PRONTA. RIPROVA QUANDO SEI CONNESSO.",
    "the server owner removed you from the server.": "IL PROPRIETARIO TI HA ESPULSO DAL SERVER.",
    "fullscreen": "SCHERMO INTERO",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "IMPOSSIBILE CAMBIARE LA MODALITÀ A SCHERMO INTERO. USA I CONTROLLI DEL BROWSER. PREMI ESC PER USCIRE",
    "host is not responding. try joining again.": "L'HOST NON RISPONDE. RIPROVA A UNIRTI.",
    "no internet connection": "NESSUNA CONNESSIONE INTERNET",
    "download interrupted": "DOWNLOAD INTERROTTO",
    "check your internet connection and try again.": "CONTROLLA LA CONNESSIONE INTERNET E RIPROVA.",
    "could not download map resources. check your connection and try again.": "IMPOSSIBILE SCARICARE LE RISORSE DELLA MAPPA. CONTROLLA LA CONNESSIONE E RIPROVA.",
    "could not start the game. reload the game and try again.": "IMPOSSIBILE AVVIARE IL GIOCO. RICARICALO E RIPROVA.",
    "the game encountered an unexpected error. restart the game.": "SI È VERIFICATO UN ERRORE IMPREVISTO. RIAVVIA IL GIOCO."
  },
  "id": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU TIDAK DAPAT DIMULAI. PERBARUI BROWSER DAN DRIVER GRAFIS.",
    "loading error": "KESALAHAN PEMUATAN",
    "match startup error": "KESALAHAN MEMULAI PERTANDINGAN",
    "graphics context lost": "KONTEKS GRAFIS HILANG",
    "restart game": "MULAI ULANG GAME",
    "reload game": "MUAT ULANG GAME",
    "material textures failed to load. reload the game.": "TEKSTUR MATERIAL GAGAL DIMUAT. MUAT ULANG GAME.",
    "could not load this section. try reopening it or reloading the game.": "BAGIAN GAGAL DIMUAT. BUKA KEMBALI ATAU MUAT ULANG GAME.",
    "close": "TUTUP",
    "notice": "PEMBERITAHUAN",
    "confirm action": "KONFIRMASI TINDAKAN",
    "cancel": "BATAL",
    "confirm": "KONFIRMASI",
    "try again": "COBA LAGI",
    "main menu": "MENU UTAMA",
    "retry is unavailable": "COBA LAGI TIDAK TERSEDIA",
    "training range loading error": "KESALAHAN MEMUAT ARENA LATIHAN",
    "could not start the battle. stage: ": "GAGAL MEMULAI PERTEMPURAN. TAHAP: ",
    "could not prepare the range. stage: ": "GAGAL MENYIAPKAN ARENA LATIHAN. TAHAP: ",
    "connection error": "KESALAHAN KONEKSI",
    "connection lost": "KONEKSI TERPUTUS",
    "connection closed": "KONEKSI DITUTUP",
    "disconnected": "TERPUTUS",
    "network unavailable": "JARINGAN TIDAK TERSEDIA",
    "the server is not available. try again.": "SERVER TIDAK TERSEDIA. COBA LAGI.",
    "could not connect to the server. try again.": "GAGAL TERHUBUNG KE SERVER. COBA LAGI.",
    "the connection to the server ended. try joining again.": "KONEKSI KE SERVER BERAKHIR. COBA BERGABUNG LAGI.",
    "the server owner removed you from the match.": "PEMILIK SERVER MENGELUARKAN ANDA DARI PERTANDINGAN.",
    "the relay disconnected. try creating the server again.": "RELAY TERPUTUS. COBA BUAT SERVER LAGI.",
    "the internet connection is not ready. try again when connected.": "KONEKSI INTERNET BELUM SIAP. COBA LAGI SAAT TERHUBUNG.",
    "the server owner removed you from the server.": "PEMILIK MENGELUARKAN ANDA DARI SERVER.",
    "fullscreen": "LAYAR PENUH",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "MODE LAYAR PENUH TIDAK DAPAT DIUBAH. GUNAKAN KONTROL PERAMBAN. TEKAN ESC UNTUK KELUAR",
    "host is not responding. try joining again.": "HOST TIDAK MERESPONS. COBA BERGABUNG LAGI.",
    "no internet connection": "TIDAK ADA KONEKSI INTERNET",
    "download interrupted": "UNDUHAN TERPUTUS",
    "check your internet connection and try again.": "PERIKSA KONEKSI INTERNET ANDA DAN COBA LAGI.",
    "could not download map resources. check your connection and try again.": "SUMBER DAYA PETA TIDAK DAPAT DIUNDUH. PERIKSA KONEKSI DAN COBA LAGI.",
    "could not start the game. reload the game and try again.": "GAME TIDAK DAPAT DIMULAI. MUAT ULANG GAME DAN COBA LAGI.",
    "the game encountered an unexpected error. restart the game.": "TERJADI KESALAHAN GAME YANG TIDAK TERDUGA. MULAI ULANG GAME."
  },
  "cs": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU SE NEPODAŘILO SPUSTIT. AKTUALIZUJTE PROHLÍŽEČ A GRAFICKÝ OVLADAČ.",
    "loading error": "CHYBA NAČÍTÁNÍ",
    "match startup error": "CHYBA PŘI ZAHÁJENÍ ZÁPASU",
    "graphics context lost": "GRAFICKÝ KONTEXT ZTRACEN",
    "restart game": "RESTARTOVAT HRU",
    "reload game": "ZNOVU NAČÍST HRU",
    "material textures failed to load. reload the game.": "TEXTURY MATERIÁLŮ SE NEPODAŘILO NAČÍST. NAČTĚTE HRU ZNOVU.",
    "could not load this section. try reopening it or reloading the game.": "SEKCI NELZE NAČÍST. OTEVŘETE JI ZNOVU NEBO NAČTĚTE HRU.",
    "close": "ZAVŘÍT",
    "notice": "OZNÁMENÍ",
    "confirm action": "POTVRDIT AKCI",
    "cancel": "ZRUŠIT",
    "confirm": "POTVRDIT",
    "try again": "ZKUSIT ZNOVU",
    "main menu": "HLAVNÍ NABÍDKA",
    "retry is unavailable": "OPAKOVÁNÍ NENÍ DOSTUPNÉ",
    "training range loading error": "CHYBA NAČÍTÁNÍ STŘELNICE",
    "could not start the battle. stage: ": "BITVU NELZE SPUSTIT. FÁZE: ",
    "could not prepare the range. stage: ": "STŘELNICI NELZE PŘIPRAVIT. FÁZE: ",
    "connection error": "CHYBA PŘIPOJENÍ",
    "connection lost": "PŘIPOJENÍ ZTRACENO",
    "connection closed": "PŘIPOJENÍ UZAVŘENO",
    "disconnected": "ODPOJENO",
    "network unavailable": "SÍŤ NEDOSTUPNÁ",
    "the server is not available. try again.": "SERVER NEDOSTUPNÝ. ZKUSTE TO ZNOVU.",
    "could not connect to the server. try again.": "PŘIPOJENÍ K SERVERU SELHALO. ZKUSTE TO ZNOVU.",
    "the connection to the server ended. try joining again.": "PŘIPOJENÍ K SERVERU SKONČILO. ZKUSTE SE ZNOVU PŘIPOJIT.",
    "the server owner removed you from the match.": "VLASTNÍK SERVERU VÁS ODEBRAL ZE ZÁPASU.",
    "the relay disconnected. try creating the server again.": "RELAY SE ODPOJIL. ZKUSTE SERVER ZNOVU VYTVOŘIT.",
    "the internet connection is not ready. try again when connected.": "PŘIPOJENÍ K INTERNETU NENÍ PŘIPRAVENO. ZKUSTE TO PO PŘIPOJENÍ.",
    "the server owner removed you from the server.": "VLASTNÍK VÁS ODPOJIL ZE SERVERU.",
    "fullscreen": "CELÁ OBRAZOVKA",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "REŽIM CELÉ OBRAZOVKY SE NEPODAŘILO ZMĚNIT. POUŽIJTE OVLÁDÁNÍ PROHLÍŽEČE. UKONČETE KLÁVESOU ESC",
    "host is not responding. try joining again.": "HOSTITEL NEODPOVÍDÁ. ZKUSTE SE ZNOVU PŘIPOJIT.",
    "no internet connection": "BEZ PŘIPOJENÍ K INTERNETU",
    "download interrupted": "STAHOVÁNÍ PŘERUŠENO",
    "check your internet connection and try again.": "ZKONTROLUJTE PŘIPOJENÍ K INTERNETU A ZKUSTE TO ZNOVU.",
    "could not download map resources. check your connection and try again.": "ZDROJE MAPY SE NEPODAŘILO STÁHNOUT. ZKONTROLUJTE PŘIPOJENÍ A ZKUSTE TO ZNOVU.",
    "could not start the game. reload the game and try again.": "HRU SE NEPODAŘILO SPUSTIT. NAČTĚTE JI ZNOVU A OPAKUJTE POKUS.",
    "the game encountered an unexpected error. restart the game.": "DOŠLO K NEOČEKÁVANÉ CHYBĚ HRY. RESTARTUJTE HRU."
  },
  "ro": {
    "webgpu could not start. update your browser and graphics driver.": "WEBGPU NU A PUTUT PORNI. ACTUALIZAȚI BROWSERUL ȘI DRIVERUL GRAFIC.",
    "loading error": "EROARE DE ÎNCĂRCARE",
    "match startup error": "EROARE LA PORNIREA MECIULUI",
    "graphics context lost": "CONTEXTUL GRAFIC A FOST PIERDUT",
    "restart game": "REPORNEȘTE JOCUL",
    "reload game": "REÎNCARCĂ JOCUL",
    "material textures failed to load. reload the game.": "TEXTURILE MATERIALELOR NU S-AU ÎNCĂRCAT. REÎNCĂRCAȚI JOCUL.",
    "could not load this section. try reopening it or reloading the game.": "SECȚIUNEA NU A PUTUT FI ÎNCĂRCATĂ. REDESCHIDEȚI-O SAU REÎNCĂRCAȚI JOCUL.",
    "close": "ÎNCHIDE",
    "notice": "NOTIFICARE",
    "confirm action": "CONFIRMĂ ACȚIUNEA",
    "cancel": "ANULEAZĂ",
    "confirm": "CONFIRMĂ",
    "try again": "ÎNCEARCĂ DIN NOU",
    "main menu": "MENIU PRINCIPAL",
    "retry is unavailable": "REÎNCERCARE INDISPONIBILĂ",
    "training range loading error": "EROARE LA ÎNCĂRCAREA POLIGONULUI",
    "could not start the battle. stage: ": "BĂTĂLIA NU A PUTUT FI PORNITĂ. ETAPĂ: ",
    "could not prepare the range. stage: ": "POLIGONUL NU A PUTUT FI PREGĂTIT. ETAPĂ: ",
    "connection error": "EROARE DE CONEXIUNE",
    "connection lost": "CONEXIUNE PIERDUTĂ",
    "connection closed": "CONEXIUNE ÎNCHISĂ",
    "disconnected": "DECONECTAT",
    "network unavailable": "REȚEA INDISPONIBILĂ",
    "the server is not available. try again.": "SERVER INDISPONIBIL. ÎNCEARCĂ DIN NOU.",
    "could not connect to the server. try again.": "CONECTAREA LA SERVER A EȘUAT. ÎNCEARCĂ DIN NOU.",
    "the connection to the server ended. try joining again.": "CONEXIUNEA LA SERVER S-A ÎNCHEIAT. ÎNCEARCĂ SĂ TE ALĂTURI DIN NOU.",
    "the server owner removed you from the match.": "PROPRIETARUL SERVERULUI V-A ELIMINAT DIN MECI.",
    "the relay disconnected. try creating the server again.": "RELAY-UL S-A DECONECTAT. ÎNCEARCĂ SĂ CREEZI SERVERUL DIN NOU.",
    "the internet connection is not ready. try again when connected.": "CONEXIUNEA LA INTERNET NU ESTE PREGĂTITĂ. ÎNCEARCĂ DIN NOU DUPĂ CONECTARE.",
    "the server owner removed you from the server.": "PROPRIETARUL TE-A ELIMINAT DE PE SERVER.",
    "fullscreen": "ECRAN COMPLET",
    "could not change fullscreen mode. use your browser controls. press esc to exit.": "MODUL ECRAN COMPLET NU A PUTUT FI SCHIMBAT. FOLOSIȚI COMENZILE BROWSERULUI. APĂSAȚI ESC PENTRU A IEȘI",
    "host is not responding. try joining again.": "GAZDA NU RĂSPUNDE. ÎNCEARCĂ SĂ TE CONECTEZI DIN NOU.",
    "no internet connection": "FĂRĂ CONEXIUNE LA INTERNET",
    "download interrupted": "DESCĂRCARE ÎNTRERUPTĂ",
    "check your internet connection and try again.": "VERIFICĂ CONEXIUNEA LA INTERNET ȘI ÎNCEARCĂ DIN NOU.",
    "could not download map resources. check your connection and try again.": "RESURSELE HĂRȚII NU AU PUTUT FI DESCĂRCATE. VERIFICĂ CONEXIUNEA ȘI ÎNCEARCĂ DIN NOU.",
    "could not start the game. reload the game and try again.": "JOCUL NU A PUTUT PORNI. REÎNCARCĂ-L ȘI ÎNCEARCĂ DIN NOU.",
    "the game encountered an unexpected error. restart the game.": "A APĂRUT O EROARE NEAȘTEPTATĂ. REPORNEȘTE JOCUL."
  }
};
  function locale() {
    // Критичні помилки використовують поточну мову гри; на старті — EN.
    const code = document.documentElement.lang || 'en';
    return Object.hasOwn(messages, code) ? code : Object.hasOwn(messages, code.split('-')[0]) ? code.split('-')[0] : 'en';
  }
  function text(source) {
    const key = String(source).toLowerCase(), dict = messages[locale()];
    if (Object.hasOwn(dict, key)) return dict[key];
    for (const prefix of ['could not start the battle. stage: ', 'could not prepare the range. stage: '])
      if (key.startsWith(prefix)) return dict[prefix] + source.slice(prefix.length);
    return source;
  }
  window.localizeErrorText = text;
  function show(title, body, actions) {
    let root = document.getElementById('fatal');
    if (!root) {
      if (!document.body) {
        document.addEventListener('DOMContentLoaded', () => show(title, body, actions), { once: true });
        return;
      }
      root = document.createElement('div');
      root.id = 'fatal';
      document.body.append(root);
    }
    root.replaceChildren();
    const panel = document.createElement('section');
    panel.className = 'systemErrorCard';
    // При відкритті озвучуємо діалог, а не виділяємо кнопку автоматично.
    panel.tabIndex = -1;
    panel.setAttribute('role', 'alertdialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'systemErrorTitle');
    panel.setAttribute('aria-describedby', 'systemErrorBody');
    panel.setAttribute('data-no-translate', '');
    const h = document.createElement('h2'), p = document.createElement('p'), buttons = document.createElement('div');
    h.id = 'systemErrorTitle'; p.id = 'systemErrorBody';
    h.textContent = text(title); p.textContent = text(body);
    buttons.className = 'systemErrorActions';
    for (const [label, action, primary] of actions) {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = text(label);
      if (primary) button.className = 'primary';
      button.onclick = action;
      buttons.append(button);
    }
    panel.append(h, p, buttons); root.append(panel);
    // Фокус залишається в діалозі; Tab і Shift+Tab доступні з першої миті.
    root.onkeydown = e => {
      if (e.key !== 'Tab') return;
      const list = [...buttons.querySelectorAll('button')];
      if (!list.length) return;
      if (!list.includes(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? list.at(-1) : list[0]).focus();
      }
      else if (e.shiftKey && document.activeElement === list[0]) { e.preventDefault(); list.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === list.at(-1)) { e.preventDefault(); list[0].focus(); }
    };
    (document.fullscreenElement || document.body).append(root);
    root.hidden = false;
    panel.focus({preventScroll:true});
  }
  window.showSystemErrorDialog = show;
  window.startupError = false;
  window.reportStartupFailure = function (diagnostic, code = '') {
    if (window.startupError) return;
    window.startupError = true;
    console.error('KUBUMIX startup failure:', diagnostic);
    const detail=String(diagnostic||'');
    const graphicsUnavailable=/WebGPU is unavailable in this browser|No compatible WebGPU graphics device/i.test(detail);
    const reference=code==='MATERIAL_TEXTURES'?'L04':graphicsUnavailable?'L02':
      /guest_|session|sign-in/i.test(detail)?'L05':
      /RENDERER|WebGPU/i.test(detail)?'L02':
      /MODEL_CATALOG|CLASS_GEAR|POSE_LIBRARY|MENU_CHARACTERS|MODEL|ASSETS/i.test(detail)?'L03':
      /MODULE|initialization|script/i.test(detail)?'L01':'L00';
    const present = () => {
      const status = document.getElementById('bootText');
      if (status) status.hidden = true;
      const boot = document.getElementById('bootScreen');
      if (boot) {
        boot.dataset.phase = 'loading'; boot.dataset.failed = 'true';
        boot.classList.remove('bootFading', 'bootPhaseExit'); boot.hidden = false;
      }
      const gate = document.getElementById('accountGate');
      if (gate) gate.hidden = true;
      show('LOADING ERROR', code === 'MATERIAL_TEXTURES'
        ? 'MATERIAL TEXTURES FAILED TO LOAD. RELOAD THE GAME.'
        : graphicsUnavailable ? 'WEBGPU COULD NOT START. UPDATE YOUR BROWSER AND GRAPHICS DRIVER.'
        : 'COULD NOT START THE GAME. RELOAD THE GAME AND TRY AGAIN.',
        [['RELOAD GAME', () => location.reload(), true]]);
      const body=document.getElementById('systemErrorBody');
      if(body)body.textContent+=' ('+reference+')';
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', present, {once:true});
    else present();
  };
  window.addEventListener('error', e => {
    const target = e.target;
    // Це нативне сповіщення браузера про відкладений перерахунок макета,
    // а не виняток JS чи збій завантаження ресурсів. Винятки не приховуємо.
    if (target === window && e.error == null && e.lineno === 0 &&
        (e.message === 'ResizeObserver loop completed with undelivered notifications.' ||
         e.message === 'ResizeObserver loop limit exceeded' ||
         e.message === 'ResizeObserver loop limit exceeded.')) {
      e.preventDefault();
      return;
    }
    const boot = document.getElementById('bootScreen');
    const initial = !boot || boot.hasAttribute('data-initial-load');
    if (target?.tagName === 'SCRIPT' && !target.dataset.managedGameModule &&
        target.getAttribute('src') && !/^https?:/i.test(target.getAttribute('src')) && initial) {
      window.reportStartupFailure(target.getAttribute('src'));
    } else if (e.message && initial && !boot?.hidden) {
      window.reportStartupFailure((window.startupStageName || 'MODULE') + ': ' + e.message);
    } else if (e.message && boot && !boot.hidden && boot.classList.contains('mapLoad') &&
        typeof window.showGameError === 'function' && !window.startupError) {
      console.error('Battle loading runtime failure:', e.message);
      window.showGameError('Loading error', 'Could not start the battle. Stage: RUNTIME');
    }
  }, true);
})();
