// Зараження: власні правила конфігурації, карти й оформлення вступу.
'use strict';
registerGameMode(5, {
  "config": {
    "name": "Zombies",
    "desc": "INFECTION, ELIMINATE OR INFECT ALL OPPONENTS",
    "limit": 0,
    "teams": 2
  },
  "labels": [
    "INFECTION",
    "ЗАРАЖЕННЯ"
  ],
  "maps": [
    15,
    23,
    30,
    35,
    37,
    49,
    50
  ],
  "waiting": ["WAITING FOR PLAYERS", "ОЧІКУВАННЯ ГРАВЦІВ"],
  "countdown": ["MATCH STARTS IN", "ПОЧАТОК ГРИ ЧЕРЕЗ"],
  "intro": [
    "ЗАРАЖЕННЯ",
    "Виживайте або заразіть усіх противників.",
    "INFECTION",
    "Survive or infect all opponents.",
    "5"
  ]
});
